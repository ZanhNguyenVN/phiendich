package vn.zanh.phiendich;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.os.StatFs;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.provider.MediaStore;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.speech.RecognitionService;
import android.system.Os;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.util.Log;

import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.Size;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.effect.BitmapOverlay;
import androidx.media3.effect.OverlayEffect;
import androidx.media3.effect.TextureOverlay;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.DefaultEncoderFactory;
import androidx.media3.transformer.VideoEncoderSettings;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.Effects;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.tasks.Tasks;
import com.google.common.collect.ImmutableList;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognizer;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.BufferedOutputStream;
import java.io.RandomAccessFile;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Video translation (Công việc → Dịch video): pick a video, listen to its sound with the phone's speech recognizer
 * (fed from the file, Android 13+), read the text in its frames (ML Kit, on the phone), and make a new video with the
 * Vietnamese text drawn in (Media3 Transformer), saved to Movies/PhienDich.
 * Events: "progress" {stage: listen|frames|render, i, n, p, text, engine, note}.
 */
@OptIn(markerClass = UnstableApi.class)
@CapacitorPlugin(name = "VideoSub", permissions = {@Permission(alias = "mic", strings = {Manifest.permission.RECORD_AUDIO})})
public class VideoSubPlugin extends Plugin {
    private final ExecutorService bg = Executors.newSingleThreadExecutor();
    private final ExecutorService io = Executors.newCachedThreadPool();
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean cancelled = false;
    private Transformer transformer;
    private Listen listen;

    private File workDir() { File d = new File(getContext().getCacheDir(), "vsub"); d.mkdirs(); return d; }

    /* listening and reading run at the same time: the notification shows both */
    private volatile String pL = "", pF = ""; private volatile int qL = -1, qF = -1;
    private void progress(String stage, JSObject o) {
        o.put("stage", stage); notifyListeners("progress", o);
        if (stage.equals("model")) return;
        int i = o.optInt("i", 0), n = o.optInt("n", 0), p = o.optInt("p", -1);
        if (stage.equals("listen")) { pL = "nghe " + i + "/" + n + " đoạn"; qL = n > 0 ? i * 100 / n : -1; }
        else if (stage.equals("frames")) { pF = "đọc chữ " + i + "/" + n + " khung"; qF = n > 0 ? i * 100 / n : -1; }
        if (stage.equals("render")) { VideoSubService.update("Đang làm video: " + Math.max(0, p) + "%", p); return; }
        String t = pL.isEmpty() ? pF : pF.isEmpty() ? pL : pL + " · " + pF;
        int q = qL < 0 ? qF : qF < 0 ? qL : (qL + qF) / 2;
        VideoSubService.update("Đang " + t, q);
    }

    /* a video is a file path (tests) or a content:// address from the picker, read in place without a copy */
    private Uri uriOf(String p) { return p.startsWith("content://") || p.startsWith("file://") ? Uri.parse(p) : Uri.fromFile(new File(p)); }
    private void src(MediaMetadataRetriever m, String p) { if (p.startsWith("content://")) m.setDataSource(getContext(), Uri.parse(p)); else m.setDataSource(p); }
    private void src(MediaExtractor x, String p) throws IOException { if (p.startsWith("content://")) x.setDataSource(getContext(), Uri.parse(p), null); else x.setDataSource(p); }

    /* ---------------- pick a video ---------------- */

    @PluginMethod
    public void pick(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("video/*");
        startActivityForResult(call, i, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) { call.reject("Chưa chọn video", "CANCEL"); return; }
        Uri u = r.getData().getData();
        try { getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) { }
        bg.execute(() -> {
            try {
                File[] old = workDir().listFiles();   // copies made by older versions
                if (old != null) for (File f : old) if (f.getName().startsWith("in-")) f.delete();
                call.resolve(info(u.toString()));
            } catch (Exception e) { call.reject("Không đọc được video: " + e.getMessage()); }
        });
    }

    /** A video already on the phone (used by the tests). */
    @PluginMethod
    public void open(PluginCall call) {
        String p = call.getString("path", "");
        bg.execute(() -> { try { call.resolve(info(p)); } catch (Exception e) { call.reject("Không đọc được video: " + e.getMessage()); } });
    }

    private long sizeOf(String p) {
        if (!p.startsWith("content://")) return new File(p).length();
        try (Cursor c = getContext().getContentResolver().query(Uri.parse(p), new String[]{OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) return c.getLong(0);
        } catch (Exception ignored) { }
        return 0;
    }

    private JSObject info(String p) throws IOException {
        if (!p.startsWith("content://") && !new File(p).exists()) throw new IOException("không thấy file");
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            src(m, p);
            int w = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            int rot = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
            if (rot == 90 || rot == 270) { int t = w; w = h; h = t; }
            JSObject o = new JSObject();
            o.put("path", p);
            o.put("duration", num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)));
            o.put("width", w); o.put("height", h);
            o.put("audio", "yes".equals(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)));
            o.put("bytes", sizeOf(p));
            o.put("bitrate", num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_BITRATE)));
            o.put("sdk", Build.VERSION.SDK_INT);
            try { o.put("free", new StatFs(getContext().getCacheDir().getAbsolutePath()).getAvailableBytes()); } catch (Exception ignored) { }
            return o;
        } finally { try { m.release(); } catch (Exception ignored) {} }
    }

    private static int num(String s) { try { return s == null ? 0 : Integer.parseInt(s.trim()); } catch (Exception e) { return 0; } }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        main.post(() -> {
            if (transformer != null) { try { transformer.cancel(); } catch (Exception ignored) {} }
            if (listen != null) listen.stop("Đã huỷ");
        });
        call.resolve();
    }

    /* ---------------- sound: decode, split into spoken parts ---------------- */

    /** The audio track as 16 kHz mono 16-bit samples written to a file, with the loudness of each 20 ms. */
    static class Pcm { File file; int n; float[] rms; }

    Pcm decode(String path, int maxSec, File outFile) throws IOException {
        MediaExtractor ex = new MediaExtractor();
        src(ex, path);
        int track = -1; MediaFormat fmt = null;
        for (int i = 0; i < ex.getTrackCount(); i++) {
            MediaFormat f = ex.getTrackFormat(i);
            String mime = f.getString(MediaFormat.KEY_MIME);
            if (mime != null && mime.startsWith("audio/")) { track = i; fmt = f; break; }
        }
        Pcm pcm = new Pcm(); pcm.file = outFile; pcm.rms = new float[0];
        if (track < 0) { ex.release(); return pcm; }
        ex.selectTrack(track);
        MediaCodec dec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
        dec.configure(fmt, null, null, 0);
        dec.start();
        int rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE), ch = Math.max(1, fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
        boolean flt = false;
        long cap = 16000L * maxSec;
        int n = 0;
        float[] rms = new float[4096]; int nf = 0; double e2 = 0; int ek = 0;
        double step = rate / 16000.0, pos = 0, acc = 0; int cnt = 0; float prev = 0;
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        boolean inEnd = false, outEnd = false;
        byte[] wb = new byte[8192]; int wn = 0;
        try (BufferedOutputStream os = new BufferedOutputStream(new FileOutputStream(outFile), 1 << 16)) {
            while (!outEnd && n < cap && !cancelled) {
                if (!inEnd) {
                    int ii = dec.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        ByteBuffer b = dec.getInputBuffer(ii);
                        int sz = b == null ? -1 : ex.readSampleData(b, 0);
                        if (sz < 0) { dec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); inEnd = true; }
                        else { dec.queueInputBuffer(ii, 0, sz, ex.getSampleTime(), 0); ex.advance(); }
                    }
                }
                int oi = dec.dequeueOutputBuffer(bi, 10000);
                if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat of = dec.getOutputFormat();
                    if (of.containsKey(MediaFormat.KEY_SAMPLE_RATE)) { rate = of.getInteger(MediaFormat.KEY_SAMPLE_RATE); step = rate / 16000.0; }
                    if (of.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) ch = Math.max(1, of.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
                    flt = of.containsKey(MediaFormat.KEY_PCM_ENCODING) && of.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT;
                } else if (oi >= 0) {
                    ByteBuffer ob = dec.getOutputBuffer(oi);
                    if (ob != null && bi.size > 0) {
                        ob.position(bi.offset); ob.limit(bi.offset + bi.size);
                        ByteBuffer le = ob.slice().order(ByteOrder.LITTLE_ENDIAN);
                        int frames; ShortBuffer sb = null; FloatBuffer fb = null;
                        if (flt) { fb = le.asFloatBuffer(); frames = fb.remaining() / ch; } else { sb = le.asShortBuffer(); frames = sb.remaining() / ch; }
                        for (int k = 0; k < frames && n < cap; k++) {
                            float sv = 0;
                            for (int c = 0; c < ch; c++) sv += flt ? fb.get(k * ch + c) * 32767f : sb.get(k * ch + c);
                            sv /= ch;
                            int outs = 0; short o1 = 0, o2 = 0;
                            if (step >= 1) {
                                acc += sv; cnt++; pos += 1;
                                if (pos >= step) { o1 = clip(acc / cnt); outs = 1; acc = 0; cnt = 0; pos -= step; }
                            } else {
                                while (pos <= 1) { short v = clip(prev + (sv - prev) * pos); if (outs == 0) o1 = v; else o2 = v; outs = Math.min(2, outs + 1); pos += step; }
                                pos -= 1; prev = sv;
                            }
                            for (int q = 0; q < outs; q++) {
                                short v = q == 0 ? o1 : o2;
                                wb[wn++] = (byte) v; wb[wn++] = (byte) (v >> 8);
                                if (wn == wb.length) { os.write(wb, 0, wn); wn = 0; }
                                n++;
                                e2 += (double) v * v; ek++;
                                if (ek == 320) { if (nf == rms.length) rms = Arrays.copyOf(rms, rms.length * 2); rms[nf++] = (float) Math.sqrt(e2 / 320); e2 = 0; ek = 0; }
                            }
                        }
                    }
                    dec.releaseOutputBuffer(oi, false);
                    if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outEnd = true;
                }
            }
            if (wn > 0) os.write(wb, 0, wn);
        } finally {
            try { dec.stop(); } catch (Exception ignored) {}
            dec.release(); ex.release();
        }
        pcm.n = n; pcm.rms = Arrays.copyOf(rms, nf);
        return pcm;
    }

    private static short clip(double v) { return (short) Math.max(-32768, Math.min(32767, Math.round(v))); }

    /** Spoken parts as [start, end) sample ranges: louder than the quiet floor, short gaps closed, long parts cut at a quiet point. */
    static List<int[]> parts(float[] rms) {
        final int F = 320; // 20 ms
        int nf = rms.length;
        List<int[]> out = new ArrayList<>();
        if (nf == 0) return out;
        float[] sorted = rms.clone(); Arrays.sort(sorted);
        double floor = sorted[(int) (nf * 0.15)], thr = Math.max(floor * 2.2, 260);
        boolean[] on = new boolean[nf];
        int onCount = 0;
        for (int f = 0; f < nf; f++) { on[f] = rms[f] > thr; if (on[f]) onCount++; }
        if (onCount > nf * 0.85 || sorted[nf - 1] < 200) {
            // sound everywhere (music under the voice) or almost silent: plain pieces cut at the quietest point
            for (int f = 0; f < nf; f++) on[f] = sorted[nf - 1] >= 200;
        }
        for (int f = 0; f < nf; ) { // close gaps up to 0.24 s
            if (on[f]) { f++; continue; }
            int g = f; while (g < nf && !on[g]) g++;
            if (f > 0 && g < nf && g - f <= 12) for (int k = f; k < g; k++) on[k] = true;
            f = g;
        }
        List<int[]> runs = new ArrayList<>();
        for (int f = 0; f < nf; ) {
            if (!on[f]) { f++; continue; }
            int g = f; while (g < nf && on[g]) g++;
            if (g - f >= 12) runs.add(new int[]{Math.max(0, f - 8), Math.min(nf, g + 8)});
            f = g;
        }
        int maxLen = 500, cutFrom = 250; // 10 s, cut after 5 s
        if (onCount > nf * 0.85) { maxLen = 300; cutFrom = 200; }
        for (int[] r : runs) {
            int a = r[0];
            while (r[1] - a > maxLen) {
                int best = a + cutFrom; double bv = Double.MAX_VALUE;
                for (int k = a + cutFrom; k < a + maxLen; k++) if (rms[k] < bv) { bv = rms[k]; best = k; }
                out.add(new int[]{a * F, best * F});
                a = best;
            }
            if (r[1] - a >= 12) out.add(new int[]{a * F, r[1] * F});
        }
        return out.size() > 4000 ? new ArrayList<>(out.subList(0, 4000)) : out;
    }

    /* ---------------- listen: the phone's recognizer reads each part from a pipe ---------------- */

    @PluginMethod
    public void listen(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33) { call.reject("Nghe tiếng trong video cần Android 13 trở lên.", "OLD_ANDROID"); return; }
        if (getPermissionState("mic") != PermissionState.GRANTED) { requestPermissionForAlias("mic", call, "micDone"); return; }
        startListen(call);
    }

    @PermissionCallback
    private void micDone(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) startListen(call);
        else call.reject("Cần quyền micro thì bộ nhận giọng của máy mới chịu nghe (app không ghi âm micro ở bước này).", "NO_MIC");
    }

    interface Done { void ok(JSObject r); void fail(String msg); }

    private void startListen(PluginCall call) {
        cancelled = false;
        startListen(call.getString("path", ""), call.getString("lang", "zh-CN"), call.getInt("maxSec", 3 * 3600), new Done() {
            @Override public void ok(JSObject r) { call.resolve(r); }
            @Override public void fail(String msg) { call.reject(msg); }
        });
    }

    private void startListen(String path, String lang, int maxSec, Done done) {
        bg.execute(() -> {
            try {
                File f = new File(workDir(), "sound.pcm");
                Pcm pcm = decode(path, maxSec, f);
                if (cancelled) { done.fail("Đã huỷ"); return; }
                if (pcm.n < 16000 / 2) { JSObject r = new JSObject(); r.put("segments", new JSArray()); r.put("note", "Video không có tiếng."); done.ok(r); return; }
                List<int[]> ps = new ArrayList<>(parts(pcm.rms));
                Log.i("VSUB", "sound " + pcm.n / 16 + " ms, " + ps.size() + " parts" + (ps.size() <= 30 ? ": " + partsText(ps) : ""));
                JSObject o = new JSObject(); o.put("i", 0); o.put("n", ps.size()); o.put("sec", pcm.n / 16000.0);
                progress("listen", o);
                main.post(() -> { listen = new Listen(done, pcm, ps, lang); listen.begin(); });
            } catch (Exception e) { done.fail("Không tách được tiếng: " + e.getMessage()); }
        });
    }

    /** listening with the model on the phone: no network, no microphone, several parts a second */
    private void startOffline(String path, int maxSec, Done done, String note) {
        bg.execute(() -> {
            try {
                File f = new File(workDir(), "sound.pcm");
                Pcm pcm = decode(path, maxSec, f);
                if (cancelled) { done.fail("Đã huỷ"); return; }
                JSObject r = new JSObject(); r.put("engine", OfflineAsr.NAME); r.put("note", note);
                if (pcm.n < 16000 / 2) { r.put("segments", new JSArray()); r.put("note", "Video không có tiếng."); done.ok(r); return; }
                List<int[]> ps = parts(pcm.rms);
                Log.i("VSUB", "offline: sound " + pcm.n / 16 + " ms, " + ps.size() + " parts");
                String[] tx = OfflineAsr.recognize(getContext(), pcm.file, pcm.n, ps, new OfflineAsr.Parts() {
                    @Override public void at(int i, int n, String text) { JSObject o = new JSObject(); o.put("i", i); o.put("n", n); o.put("text", text); o.put("engine", OfflineAsr.NAME); progress("listen", o); }
                    @Override public boolean stop() { return cancelled; }
                });
                if (cancelled) { done.fail("Đã huỷ"); return; }
                JSArray sg = new JSArray();
                for (int i = 0; i < ps.size(); i++) { JSObject s = new JSObject(); s.put("s", ps.get(i)[0] / 16); s.put("e", ps.get(i)[1] / 16); s.put("text", tx[i] == null ? "" : tx[i]); sg.put(s); }
                r.put("segments", sg);
                done.ok(r);
            } catch (Throwable e) { Log.i("VSUB", "offline listening failed: " + e); done.fail("Bộ nghe trên máy lỗi: " + e.getMessage()); }
        });
    }

    /* ---------------- the model for listening on the phone ---------------- */

    private final java.util.concurrent.atomic.AtomicBoolean modelStop = new java.util.concurrent.atomic.AtomicBoolean(false);

    @PluginMethod
    public void asrInfo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("lib", OfflineAsr.libOk()); r.put("ready", OfflineAsr.ready(getContext())); r.put("bytes", OfflineAsr.bytes(getContext())); r.put("size", OfflineAsr.SIZE);
        call.resolve(r);
    }

    @PluginMethod
    public void asrGet(PluginCall call) {
        if (!OfflineAsr.libOk()) { call.reject("Bản app này chưa có bộ nghe trên máy."); return; }
        modelStop.set(false);
        io.execute(() -> {
            try {
                OfflineAsr.download(getContext(), (d, t) -> { JSObject o = new JSObject(); o.put("p", (int) Math.min(100, d * 100 / Math.max(1, t))); o.put("done", d); progress("model", o); }, modelStop);
                JSObject r = new JSObject(); r.put("ready", OfflineAsr.ready(getContext())); r.put("bytes", OfflineAsr.bytes(getContext())); call.resolve(r);
            } catch (Exception e) { call.reject("Không tải được bộ nghe: " + e.getMessage()); }
        });
    }

    @PluginMethod
    public void asrStop(PluginCall call) { modelStop.set(true); call.resolve(); }

    @PluginMethod
    public void asrDelete(PluginCall call) { OfflineAsr.delete(getContext()); call.resolve(); }

    private static String partsText(List<int[]> ps) { StringBuilder b = new StringBuilder(); for (int[] r : ps) b.append(r[0] / 16).append('-').append(r[1] / 16).append(' '); return b.toString(); }

    /* ---------------- listen, then read the frames, in one go that keeps running in the background ---------------- */

    @PluginMethod
    public void analyze(PluginCall call) {
        boolean speech = call.getBoolean("speech", true), offline = offline(call);
        if (speech && !offline && Build.VERSION.SDK_INT >= 33 && getPermissionState("mic") != PermissionState.GRANTED) { requestPermissionForAlias("mic", call, "micForAnalyze"); return; }
        runAnalyze(call);
    }

    /** listening with the model on the phone: asked for, and the model is there */
    private boolean offline(PluginCall call) { return "offline".equals(call.getString("engine", "")) && OfflineAsr.libOk() && OfflineAsr.ready(getContext()); }

    @PermissionCallback
    private void micForAnalyze(PluginCall call) { runAnalyze(call); }

    /* listening (waits on the recognizer) and reading the frames (busy on the phone's processor) go side by side, so
       the whole job takes about as long as the longer of the two, not both added up */
    private final ExecutorService ocrEx = Executors.newSingleThreadExecutor();
    private void runAnalyze(PluginCall call) {
        cancelled = false; pL = ""; pF = ""; qL = -1; qF = -1;
        final String path = call.getString("path", ""), lang = call.getString("lang", "zh-CN"), script = call.getString("script", "zh");
        final boolean offline = offline(call);
        final boolean speech = call.getBoolean("speech", true) && (offline || (Build.VERSION.SDK_INT >= 33 && getPermissionState("mic") == PermissionState.GRANTED));
        final boolean text = call.getBoolean("text", true);
        final int every = Math.max(250, call.getInt("every", 1000)), maxSide = call.getInt("maxSide", 1024);
        final JSObject res = new JSObject();
        res.put("path", path);
        if (call.getBoolean("speech", true) && !speech) res.put("listenError", Build.VERSION.SDK_INT < 33 ? "Nghe tiếng trong video cần Android 13 trở lên." : "Cần quyền micro thì bộ nhận giọng của máy mới chịu nghe.");
        VideoSubService.start(getContext(), speech ? "Đang tách tiếng…" : "Đang đọc chữ trên màn hình…", speech && !offline);
        final long t0 = System.currentTimeMillis();
        final java.util.concurrent.atomic.AtomicInteger left = new java.util.concurrent.atomic.AtomicInteger((speech ? 1 : 0) + (text ? 1 : 0));
        final Runnable finish = () -> {
            synchronized (res) { res.put("ms", System.currentTimeMillis() - t0); }
            try (OutputStream os = new FileOutputStream(new File(workDir(), "last.json"))) { os.write(res.toString().getBytes("UTF-8")); } catch (Exception ignored) { }
            VideoSubService.stop(getContext(), cancelled ? null : "Đã nghe và đọc xong video. Mở app để dịch và xem lại.", null);
            if (cancelled) call.reject("Đã huỷ", "CANCEL"); else call.resolve(res);
        };
        final Runnable one = () -> { if (left.decrementAndGet() == 0) finish.run(); };
        if (left.get() == 0) { finish.run(); return; }
        if (text) ocrEx.execute(() -> {
            try {
                JSObject fr = readFrames(path, script, every, maxSide);
                synchronized (res) { for (String k : new String[]{"w", "h", "every", "frames", "ocr", "same", "framesMs"}) res.put(k, fr.opt(k)); }
            } catch (Exception e) { synchronized (res) { res.put("framesError", "Không đọc được khung hình: " + e.getMessage()); } }
            one.run();
        });
        final int maxSec = call.getInt("maxSec", 3 * 3600);
        final Done keep = new Done() {
            @Override public void ok(JSObject r) { synchronized (res) { res.put("segments", r.opt("segments")); res.put("engine", r.optString("engine", "")); res.put("note", r.optString("note", "")); res.put("listenMs", System.currentTimeMillis() - t0); } one.run(); }
            @Override public void fail(String msg) { synchronized (res) { res.put("listenError", msg); } one.run(); }
        };
        if (speech && offline) startOffline(path, maxSec, keep, "");
        else if (speech) startListen(path, lang, maxSec, new Done() {
            // the phone's recognizer made out nothing at all: the model on the phone listens again, when it is there
            @Override public void ok(JSObject r) {
                JSONArray sg = r.optJSONArray("segments"); int heard = 0;
                if (sg != null) for (int i = 0; i < sg.length(); i++) if (!sg.optJSONObject(i).optString("text", "").trim().isEmpty()) heard++;
                if (heard == 0 && sg != null && sg.length() > 0 && !cancelled && OfflineAsr.libOk() && OfflineAsr.ready(getContext())) {
                    startOffline(path, maxSec, keep, r.optString("engine", "Bộ nhận giọng") + " không nghe ra chữ nào nên đã nghe lại bằng bộ nghe trên máy.");
                    return;
                }
                keep.ok(r);
            }
            @Override public void fail(String msg) {
                if (!cancelled && OfflineAsr.libOk() && OfflineAsr.ready(getContext())) { startOffline(path, maxSec, keep, msg + " Đã nghe bằng bộ nghe trên máy."); return; }
                keep.fail(msg);
            }
        });
    }

    /** What the last listening and reading found, so a job cut short (app closed) does not start over. */
    @PluginMethod
    public void last(PluginCall call) {
        String p = call.getString("path", "");
        bg.execute(() -> {
            try {
                File f = new File(workDir(), "last.json");
                if (!f.exists()) { call.resolve(new JSObject()); return; }
                byte[] b = new byte[(int) f.length()];
                try (InputStream in = new FileInputStream(f)) { int k = 0, n; while (k < b.length && (n = in.read(b, k, b.length - k)) > 0) k += n; }
                JSObject o = new JSObject(new String(b, "UTF-8"));
                call.resolve(p.equals(o.optString("path")) ? o : new JSObject());
            } catch (Exception e) { call.resolve(new JSObject()); }
        });
    }

    private class Listen {
        final Done call; final Pcm pcm; final List<int[]> ps; final String lang;
        JSArray segs = new JSArray();
        final List<String> notes = new ArrayList<>();
        int idx = 0, engine = 0, retries = 0, tried = 0, heard = 0; boolean over = false;
        List<int[]> orig;
        SpeechRecognizer sr; Part cur;

        Listen(Done call, Pcm pcm, List<int[]> ps, String lang) { this.call = call; this.pcm = pcm; this.ps = ps; this.lang = lang; }

        Intent baseIntent() {
            Intent it = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            it.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            it.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            it.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            it.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            return it;
        }

        boolean langMatch(List<String> l) {
            String p = lang.substring(0, 2).toLowerCase(Locale.ROOT);
            for (String s : l) { String x = s.toLowerCase(Locale.ROOT); if (x.startsWith(p) || (p.equals("zh") && x.startsWith("cmn"))) return true; }
            return false;
        }

        /* the recognizers to try, in order: Google's own services first (they read the sound handed to them), then the
           phone's on-device one and the default. A recognizer that opens the microphone instead of reading the sound is
           noticed after a few seconds and the next one is tried. */
        final List<String[]> engines = new ArrayList<>();   // {label, package, class} ; class "ondevice" or "" (default)
        int ei = -1; String label = "";

        void begin() {
            PackageManager pm = getContext().getPackageManager();
            List<String[]> found = new ArrayList<>();
            try {
                for (ResolveInfo ri : pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0)) {
                    if (ri.serviceInfo == null) continue;
                    String pk = ri.serviceInfo.packageName, cl = ri.serviceInfo.name, lb;
                    try { lb = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pk, 0))); } catch (Exception e) { lb = pk; }
                    found.add(new String[]{lb, pk, cl});
                }
            } catch (Exception ignored) { }
            for (String pk : new String[]{"com.google.android.googlequicksearchbox", "com.google.android.tts"})
                for (String[] f : found) if (f[1].equals(pk)) engines.add(f);
            if (SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) engines.add(new String[]{"nhận giọng trên máy", "", "ondevice"});
            for (String[] f : found) if (!f[1].startsWith("com.google.android.googlequicksearchbox") && !f[1].equals("com.google.android.tts")) engines.add(f);
            if (engines.isEmpty() && SpeechRecognizer.isRecognitionAvailable(getContext())) engines.add(new String[]{"mặc định", "", ""});
            StringBuilder l = new StringBuilder(); for (String[] e : engines) l.append(e[0]).append(" (").append(e[1]).append('/').append(e[2]).append(") ");
            Log.i("VSUB", "recognizers: " + l);
            if (engines.isEmpty()) { fail("Máy chưa có bộ nhận giọng nói. Cài ứng dụng Google rồi thử lại."); return; }
            orig = new ArrayList<>(); for (int[] r : ps) orig.add(r.clone());
            useEngine(0);
        }

        void useEngine(int i) {
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} sr = null; }
            if (i >= engines.size()) {
                fail("Bộ nhận giọng trên máy này chỉ nghe micro, không đọc được tiếng trong file video. Cài hoặc cập nhật ứng dụng Google rồi thử lại; phần chữ trên màn hình vẫn làm được.");
                return;
            }
            ei = i; engine = i; tried = 0; heard = 0;
            String[] e = engines.get(i); label = e[0];
            Log.i("VSUB", "engine " + i + ": " + e[0] + " " + e[1] + "/" + e[2]);
            try { sr = makeSr(e); } catch (Exception ex) { sr = null; }
            if (sr == null) { useEngine(i + 1); return; }
            next();
        }

        SpeechRecognizer makeSr(String[] e) {
            if (e[2].equals("ondevice")) return SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            if (e[1].isEmpty()) return SpeechRecognizer.createSpeechRecognizer(getContext());
            return SpeechRecognizer.createSpeechRecognizer(getContext(), new ComponentName(e[1], e[2]));
        }

        void next() {
            if (over) return;
            if (cancelled) { stop("Đã huỷ"); return; }
            if (idx >= ps.size()) { finish(); return; }
            cur = new Part(ps.get(idx));
            cur.start();
        }

        void partDone(Part p, String text, String err) {
            if (over || p != cur || p.done) return;
            p.done = true; p.close();
            int[] r = ps.get(idx);
            int end = r[1];
            // the recognizer stopped early (at a pause): the rest of the part is listened to as a new part
            int gen = r.length > 2 ? r[2] : 0, w = p.written;
            if (err == null && !cancelled && gen < 6 && w < r[1] - 12800 && w > r[0] + 8000) {
                int from = Math.max(r[0], w - 4800);
                ps.add(idx + 1, new int[]{from, r[1], gen + 1});
                end = w;
            }
            // a recognizer that reads the sound but never makes out a word (it may not know the language this way):
            // after 4 parts of real length with nothing, the next recognizer starts again from the beginning
            if (r[1] - r[0] >= 24000) { tried++; if (text != null && !text.trim().isEmpty()) heard++; }
            if (heard == 0 && tried >= 4 && ei + 1 < engines.size() && !cancelled) {
                Log.i("VSUB", "recognizer " + label + " heard nothing in " + tried + " parts, trying the next one");
                notes.add(label + " không nghe ra chữ nào nên đã đổi bộ khác.");
                segs = new JSArray(); ps.clear(); for (int[] q : orig) ps.add(q.clone()); idx = 0; retries = 0;
                final int nx = ei + 1;
                main.postDelayed(() -> useEngine(nx), 150);
                return;
            }
            JSObject s = new JSObject();
            s.put("s", r[0] / 16); s.put("e", end / 16); s.put("text", text == null ? "" : text.trim());
            if (err != null) s.put("err", err);
            segs.put(s);
            JSObject o = new JSObject(); o.put("i", idx + 1); o.put("n", ps.size()); o.put("text", text == null ? "" : text); o.put("engine", label);
            progress("listen", o);
            idx++; retries = 0;
            main.postDelayed(this::next, 120);
        }

        void retry(Part p, int delay) { if (over || p != cur || p.done) return; p.done = true; p.close(); retries++; main.postDelayed(this::next, delay); }

        void finish() {
            if (over) return; over = true;
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} }
            JSObject r = new JSObject(); r.put("segments", segs); r.put("engine", label); r.put("note", String.join(" ", notes));
            listen = null;
            call.ok(r);
        }

        void fail(String msg) {
            if (over) return; over = true;
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} }
            listen = null;
            call.fail(msg);
        }

        void stop(String why) {
            if (cur != null) cur.close();
            if (sr != null) { try { sr.cancel(); } catch (Exception ignored) {} }
            fail(why);
        }

        /** One spoken part: a pipe carries its samples to the recognizer. */
        private class Part implements RecognitionListener {
            final int from, to; ParcelFileDescriptor[] pipe; final StringBuilder text = new StringBuilder(); volatile boolean done = false; volatile int written;
            String partial = "";   // words heard but not yet given as a final result: kept if the session ends first
            final Runnable timeout = () -> { if (!done) { try { sr.cancel(); } catch (Exception ignored) {} partDone(this, all(), "hết giờ"); } };
            // 6 s in, a recognizer that reads the sound has taken at least 3 s of it; one that took almost none is
            // listening to the microphone instead: the next recognizer gets this part
            final Runnable stall = this::stallCheck;
            void stallCheck() {
                if (done) return;
                int need = Math.min(to - from, 16000 * 3) - 3200;
                if (written - from < need) {
                    Log.i("VSUB", "recognizer " + label + " does not read the sound (" + (written - from) / 16 + " ms taken), trying the next one");
                    done = true; close(); try { sr.cancel(); } catch (Exception ignored) {}
                    useEngine(ei + 1);
                }
            }
            Part(int[] r) { from = r[0]; to = r[1]; written = r[0]; }

            void start() {
                try { pipe = ParcelFileDescriptor.createPipe(); } catch (IOException e) { partDone(this, "", "pipe"); return; }
                try { Os.fcntlInt(pipe[1].getFileDescriptor(), 1031 /* F_SETPIPE_SZ */, 4096); } catch (Throwable ignored) { }   // a small pipe: what is written is what was read
                Intent it = baseIntent();
                it.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, pipe[0]);
                it.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1);
                it.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT);
                it.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, 16000);
                it.putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_AUDIO_SOURCE);
                sr.setRecognitionListener(this);
                sr.startListening(it);
                final ParcelFileDescriptor w = pipe[1];
                io.execute(() -> {
                    byte[] b = new byte[3200];
                    long t0 = System.nanoTime();
                    try (OutputStream os = new ParcelFileDescriptor.AutoCloseOutputStream(w); RandomAccessFile raf = new RandomAccessFile(pcm.file, "r")) {
                        int end = Math.min(to, pcm.n);
                        raf.seek(2L * from);
                        for (int i = from; i < end; ) {
                            int k = Math.min(1600, end - i);
                            raf.readFully(b, 0, 2 * k);
                            i += k;
                            os.write(b, 0, 2 * k);
                            written = i;
                            if (done || cancelled) return;
                            // at most 3x as fast as speech; the small pipe holds the writer back to what the recognizer has read
                            long due = t0 + (long) ((i - from) / 16000.0 / 3.0 * 1e9), now = System.nanoTime();
                            if (due > now) { try { Thread.sleep((due - now) / 1000000, (int) ((due - now) % 1000000)); } catch (InterruptedException e) { return; } }
                        }
                        Arrays.fill(b, (byte) 0);
                        for (int k = 0; k < 20 && !done; k++) { os.write(b); try { Thread.sleep(60); } catch (InterruptedException e) { return; } } // 2 s of quiet so the last sentence is finished
                    } catch (IOException ignored) { }
                });
                main.postDelayed(timeout, (to - from) / 16 * 2L + 18000);
                main.postDelayed(stall, 6000);
            }

            void close() {
                main.removeCallbacks(timeout); main.removeCallbacks(stall);
                if (pipe != null) for (ParcelFileDescriptor p : pipe) { try { p.close(); } catch (Exception ignored) {} }
            }

            private void add(Bundle b) {
                partial = "";
                if (b == null) return;
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).trim().isEmpty()) append(r.get(0).trim());
            }
            private void append(String t) { if (text.length() > 0 && !lang.startsWith("zh")) text.append(' '); else if (text.length() > 0) text.append('，'); text.append(t); }
            /** at the end of a session, words still waiting for their final result are kept */
            private String all() { if (!partial.trim().isEmpty()) { append(partial.trim()); partial = ""; } return text.toString(); }

            private void log(String what) { Log.i("VSUB", what + " part " + from / 16 + "-" + to / 16 + " ms, written " + written / 16 + " ms, engine " + engine + ", text " + text); }
            @Override public void onSegmentResults(@NonNull Bundle b) { add(b); log("segment"); }
            @Override public void onEndOfSegmentedSession() { log("end of session, waiting: " + partial); partDone(this, all(), null); }
            @Override public void onResults(Bundle b) { add(b); log("results"); partDone(this, all(), null); }
            @Override public void onError(int e) {
                log("error " + e);
                if (done) return;
                if (e == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || e == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) { done = true; close(); useEngine(ei + 1); return; }
                if (e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) { close(); fail("Bộ nhận giọng cần quyền micro."); return; }
                if ((e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || e == SpeechRecognizer.ERROR_SERVER_DISCONNECTED || e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_TOO_MANY_REQUESTS || e == SpeechRecognizer.ERROR_SERVER) && retries < 2) {
                    if (e == SpeechRecognizer.ERROR_SERVER_DISCONNECTED || e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) { try { useEngineQuiet(); } catch (Exception ignored) {} }
                    retry(this, 900); return;
                }
                if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { partDone(this, all(), null); return; }
                partDone(this, all(), "lỗi " + e);
            }
            @Override public void onReadyForSpeech(Bundle b) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { log("end of speech"); }
            @Override public void onPartialResults(Bundle b) {
                ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && r.get(0) != null) partial = r.get(0);
            }
            @Override public void onEvent(int t, Bundle b) { }
        }

        void useEngineQuiet() {
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} }
            try { sr = makeSr(engines.get(ei)); } catch (Exception e) { sr = null; }
        }
    }

    /* ---------------- read the text in frames ---------------- */

    @PluginMethod
    public void frames(PluginCall call) {
        cancelled = false;
        String path = call.getString("path", ""), script = call.getString("script", "zh");
        int every = Math.max(250, call.getInt("every", 1000)), maxSide = call.getInt("maxSide", 1280);
        bg.execute(() -> {
            try { call.resolve(readFrames(path, script, every, maxSide)); }
            catch (Exception e) { call.reject("Không đọc được khung hình: " + e.getMessage()); }
        });
    }

    /* A frame that looks like the last one read (a guide slide held on screen, a paused shot) is not read again: its
       lines are the same ("same": 1). For each line the colour around it and the colour of its letters are kept, so the
       Vietnamese can be laid over it in the same colours, as if the card itself were in Vietnamese; "flat" says the
       background is one colour (a card, a label) rather than a busy game scene. */
    private JSObject readFrames(String path, String script, int every, int maxSide) throws Exception {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        TextRecognizer rec = OcrPlugin.recognizer(script);
        long t0 = System.currentTimeMillis();
        try {
            src(m, path);
            long dur = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
            int w = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            int rot = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
            if (rot == 90 || rot == 270) { int t = w; w = h; h = t; }
            double sc = Math.min(1.0, maxSide / (double) Math.max(1, Math.max(w, h)));
            int sw = Math.max(2, (int) Math.round(w * sc)), sh = Math.max(2, (int) Math.round(h * sc));
            JSArray fr = new JSArray();
            int n = (int) (dur / every) + 1, read = 0, same = 0, since = 0;
            int[] last = null;
            for (int i = 0; i < n && !cancelled; i++) {
                long t = Math.min(dur - 1, (long) i * every + every / 2);
                Bitmap bm = m.getScaledFrameAtTime(t * 1000, MediaMetadataRetriever.OPTION_CLOSEST, sw, sh);
                JSObject f = new JSObject(); f.put("t", t);
                if (bm != null) {
                    int[] th = thumb(bm);
                    if (last != null && since < 10 && unchanged(th, last)) { f.put("same", 1); same++; since++; }
                    else {
                        JSArray ls = new JSArray();
                        try {
                            Text tx = Tasks.await(rec.process(InputImage.fromBitmap(bm, 0)), 30, TimeUnit.SECONDS);
                            float bw = bm.getWidth(), bh = bm.getHeight();
                            for (Text.TextBlock b : tx.getTextBlocks()) for (Text.Line l : b.getLines()) {
                                Rect lb = l.getBoundingBox();
                                String ltx = l.getText();
                                if (lb == null || ltx == null || ltx.trim().isEmpty()) continue;
                                double cf = Math.round(conf(l) * 100) / 100.0;
                                for (Object[] pc : pieces(l, lb, ltx)) {
                                    Rect bb = (Rect) pc[0]; String s = ((String) pc[1]).trim();
                                    if (s.isEmpty() || bb.width() <= 0 || bb.height() <= 0) continue;
                                    int[] c = colors(bm, bb);
                                    JSArray x = new JSArray();
                                    x.put(r4(bb.left / bw)); x.put(r4(bb.top / bh)); x.put(r4(bb.width() / bw)); x.put(r4(bb.height() / bh)); x.put(s);
                                    x.put(c[0]); x.put(c[1]); x.put(c[2]); x.put(cf); x.put(r4(c[3] / bw)); x.put(r4(c[4] / bw));
                                    ls.put(x);
                                }
                            }
                        } catch (Exception ignored) { }
                        f.put("l", ls); read++; last = th; since = 0;
                    }
                    bm.recycle();
                } else f.put("l", new JSArray());
                fr.put(f);
                JSObject o = new JSObject(); o.put("i", i + 1); o.put("n", n); progress("frames", o);
            }
            Log.i("VSUB", "frames " + n + ", read " + read + ", same as before " + same + ", " + (System.currentTimeMillis() - t0) + " ms");
            JSObject r = new JSObject(); r.put("w", w); r.put("h", h); r.put("every", every); r.put("frames", fr);
            r.put("ocr", read); r.put("same", same); r.put("framesMs", System.currentTimeMillis() - t0);
            return r;
        } finally { try { m.release(); } catch (Exception ignored) {} try { rec.close(); } catch (Exception ignored) {} }
    }

    /** small grey picture of a frame (64 across), to tell a frame that did not change */
    private static int[] thumb(Bitmap bm) {
        int tw = 64, th = Math.max(8, Math.min(128, Math.round(64f * bm.getHeight() / Math.max(1, bm.getWidth()))));
        Bitmap t = Bitmap.createScaledBitmap(bm, tw, th, true);
        int[] p = new int[tw * th]; t.getPixels(p, 0, tw, 0, 0, tw, th);
        if (t != bm) t.recycle();
        for (int i = 0; i < p.length; i++) { int c = p[i]; p[i] = (((c >> 16) & 255) * 3 + ((c >> 8) & 255) * 6 + (c & 255)) / 10; }
        return p;
    }
    /** the same picture: hardly any change overall, and no spot that changed clearly (new words in a subtitle line
        change a few spots a lot while the rest stays) */
    private static boolean unchanged(int[] a, int[] b) {
        if (a.length != b.length) return false;
        long s = 0; int spots = 0;
        for (int i = 0; i < a.length; i++) { int d = Math.abs(a[i] - b[i]); s += d; if (d > 22) spots++; }
        return s / (double) a.length < 3.0 && spots <= 2;
    }

    /** a line the reader joined across a wide gap (labels side by side such as hero tags, a title next to a logo) is
        cut there into pieces, each with its own box; a line with no such gap stays whole */
    private static java.util.List<Object[]> pieces(Text.Line l, Rect bb, String s) {
        java.util.List<Object[]> out = new java.util.ArrayList<>();
        java.util.List<Text.Element> el = new java.util.ArrayList<>();
        try { for (Text.Element e : l.getElements()) if (e.getBoundingBox() != null && e.getText() != null && !e.getText().trim().isEmpty()) el.add(e); } catch (Throwable ignored) { }
        if (el.size() < 2 || bb.width() < bb.height() * 1.5f) { out.add(new Object[]{bb, s}); return out; }
        java.util.Collections.sort(el, new java.util.Comparator<Text.Element>() {
            @Override public int compare(Text.Element a, Text.Element c) { return a.getBoundingBox().left - c.getBoundingBox().left; }
        });
        float gapMax = bb.height() * 0.9f;
        Rect cur = new Rect(el.get(0).getBoundingBox());
        StringBuilder t = new StringBuilder(el.get(0).getText().trim());
        for (int i = 1; i < el.size(); i++) {
            Rect r = el.get(i).getBoundingBox(); String et = el.get(i).getText().trim();
            if (r.left - cur.right > gapMax) { out.add(new Object[]{cur, t.toString()}); cur = new Rect(r); t = new StringBuilder(et); }
            else {
                cur.union(r);
                char a = t.length() > 0 ? t.charAt(t.length() - 1) : ' ', c = et.charAt(0);
                if (Character.isLetterOrDigit(a) && a < 0x2E80 && Character.isLetterOrDigit(c) && c < 0x2E80) t.append(' ');
                t.append(et);
            }
        }
        out.add(new Object[]{cur, t.toString()});
        if (out.size() == 1) { out.clear(); out.add(new Object[]{bb, s}); }
        return out;
    }

    private static java.lang.reflect.Method confM; private static boolean confTried;
    /** how sure the reader is of a line (0..1); 1 on versions of the reader that do not say */
    private static float conf(Text.Line l) {
        try {
            if (!confTried) { confTried = true; confM = l.getClass().getMethod("getConfidence"); }
            if (confM != null) { Object v = confM.invoke(l); if (v instanceof Float) return (Float) v; }
        } catch (Throwable ignored) { }
        return 1f;
    }

    /** {background RGB, letters RGB, 1 if the background is one colour, left and right end of the free room}: the
        colour right beside the letters (the strips left and right of a line, above and below a column, plus a thin
        frame), taken as the median of the pixels close to the most common colour so the letters' soft edges do not
        tint it; the letters are the pixels inside that differ most from it; the room is how far that colour goes on
        either side (a pill, a card's name band), so the Vietnamese can use the whole label */
    private static int[] colors(Bitmap bm, Rect bb) {
        int W = bm.getWidth(), H = bm.getHeight();
        boolean vert = bb.height() > bb.width() * 1.8f;
        int sz = Math.max(1, vert ? bb.width() : bb.height());
        int mx = vert ? 0 : Math.max(3, Math.round(sz * 0.6f));   // a column: only above and below it (its box is often wider than its label)
        int my = vert ? Math.max(3, Math.round(sz * 0.25f)) : Math.max(2, Math.round(sz * 0.15f));
        int l = Math.max(0, bb.left - mx), t = Math.max(0, bb.top - my), r = Math.min(W, bb.right + mx), b = Math.min(H, bb.bottom + my);
        int ow = r - l, oh = b - t;
        if (ow < 3 || oh < 3) return new int[]{0x0c0e16, 0xffffff, 0, bb.left, bb.right};
        int[] px = new int[ow * oh];
        bm.getPixels(px, 0, ow, l, t, ow, oh);
        int il = Math.max(0, bb.left) - l, it = Math.max(0, bb.top) - t, ir = Math.min(W, bb.right) - l, ib = Math.min(H, bb.bottom) - t;
        int[] hist = new int[4096]; int ring = 0;
        for (int y = 0; y < oh; y++) for (int x = 0; x < ow; x++) {
            if (x >= il && x < ir && y >= it && y < ib) continue;
            int c = px[y * ow + x]; hist[((c >> 20) & 15) << 8 | ((c >> 12) & 15) << 4 | ((c >> 4) & 15)]++; ring++;
        }
        int best = 0; for (int i = 1; i < 4096; i++) if (hist[i] > hist[best]) best = i;
        int br0 = (best >> 8) * 16 + 8, bg0 = ((best >> 4) & 15) * 16 + 8, bb0 = (best & 15) * 16 + 8;
        int[] hr = new int[256], hg = new int[256], hb = new int[256]; int near = 0, close = 0;
        for (int y = 0; y < oh; y++) for (int x = 0; x < ow; x++) {
            if (x >= il && x < ir && y >= it && y < ib) continue;
            int c = px[y * ow + x], cr = (c >> 16) & 255, cg = (c >> 8) & 255, cb = c & 255;
            int d = Math.abs(cr - br0) + Math.abs(cg - bg0) + Math.abs(cb - bb0);
            if (d < 60) near++;
            if (d < 36) { hr[cr]++; hg[cg]++; hb[cb]++; close++; }
        }
        int bgc;
        if (close > 0) bgc = med(hr, close) << 16 | med(hg, close) << 8 | med(hb, close);
        else bgc = br0 << 16 | bg0 << 8 | bb0;
        int bgr = (bgc >> 16) & 255, bgg = (bgc >> 8) & 255, bgb = bgc & 255;
        boolean flat = ring > 0 && near >= ring * 0.62;
        // letters: inside the line, the quarter of pixels farthest from the background
        int[] dist = new int[256]; int inside = 0;
        for (int y = it; y < ib; y++) for (int x = il; x < ir; x++) {
            int c = px[y * ow + x], d = Math.min(255, (Math.abs(((c >> 16) & 255) - bgr) + Math.abs(((c >> 8) & 255) - bgg) + Math.abs((c & 255) - bgb)) / 3);
            dist[d]++; inside++;
        }
        int cut = 255, acc = 0; while (cut > 0 && acc < inside / 4) acc += dist[cut--];
        long sr = 0, sg = 0, sb = 0; int k = 0;
        for (int y = it; y < ib; y++) for (int x = il; x < ir; x++) {
            int c = px[y * ow + x], cr = (c >> 16) & 255, cg = (c >> 8) & 255, cb = c & 255;
            int d = (Math.abs(cr - bgr) + Math.abs(cg - bgg) + Math.abs(cb - bgb)) / 3;
            if (d > cut && d > 40) { sr += cr; sg += cg; sb += cb; k++; }
        }
        int fg = k > 0 ? (int) (sr / k) << 16 | (int) (sg / k) << 8 | (int) (sb / k) : (lum(bgc) > 140 ? 0x202020 : 0xffffff);
        // the room: along three rows through the line, as far as the background colour goes (a gap of 2 pixels ends it)
        int roomL = bb.left, roomR = bb.right;
        if (flat && !vert) {
            int lim = Math.max(Math.round(bb.width() * 1.2f), bb.height() * 2), x0 = Math.max(0, bb.left - lim), x1 = Math.min(W, bb.right + lim), rw = x1 - x0;
            if (rw > 0) {
                int[] ys = {bb.top + bb.height() / 4, (bb.top + bb.bottom) / 2, bb.bottom - bb.height() / 4};
                int[][] rows = new int[3][rw];
                for (int q = 0; q < 3; q++) bm.getPixels(rows[q], 0, rw, x0, Math.min(H - 1, Math.max(0, ys[q])), rw, 1);
                int miss = 0;
                for (int x = bb.left - 1; x >= x0; x--) { if (allBg(rows, x - x0, bgr, bgg, bgb)) { roomL = x; miss = 0; } else if (++miss >= 2) break; }
                miss = 0;
                for (int x = bb.right; x < x1; x++) { if (allBg(rows, x - x0, bgr, bgg, bgb)) { roomR = x + 1; miss = 0; } else if (++miss >= 2) break; }
            }
        }
        return new int[]{bgc, fg, flat ? 1 : 0, roomL, roomR};
    }
    private static boolean allBg(int[][] rows, int i, int r, int g, int b) {
        for (int[] row : rows) { int c = row[i]; if (Math.abs(((c >> 16) & 255) - r) + Math.abs(((c >> 8) & 255) - g) + Math.abs((c & 255) - b) > 30) return false; }
        return true;
    }
    private static int med(int[] h, int n) { int acc = 0; for (int i = 0; i < 256; i++) { acc += h[i]; if (acc * 2 >= n) return i; } return 255; }
    private static int lum(int c) { return (((c >> 16) & 255) * 3 + ((c >> 8) & 255) * 6 + (c & 255)) / 10; }

    private static double r4(double v) { return Math.round(v * 10000) / 10000.0; }

    /* ---------------- make the new video ---------------- */

    static class Sub { long s, e; String text; }
    static class Box { long s, e; float x, y, w, h, fs; String text; String[] lines; int bg = 0x0c0e16, fg = 0xffffff; boolean cover, sub; }

    /** Draws the subtitles and the covered text boxes for each frame; one bitmap kept until what is shown changes.
        Subtitle looks: "yellow" yellow letters on a dark box (like the guide videos people post), "white" white with a
        black outline, "box" white on a dark box. A box over text on a card ("cover") takes the card's own colours. */
    static class SubOverlay extends BitmapOverlay {
        final List<Sub> subs; final List<Box> boxes; final float size, pos, alpha; final String look;
        Bitmap a, b, shown; String key = null; int W = 0, H = 0;
        final TextPaint fill = new TextPaint(Paint.ANTI_ALIAS_FLAG), stroke = new TextPaint(Paint.ANTI_ALIAS_FLAG), boxFill = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG), subBg = new Paint(Paint.ANTI_ALIAS_FLAG);

        SubOverlay(List<Sub> subs, List<Box> boxes, float size, float pos, float alpha, String look, Typeface face) {
            this.subs = subs; this.boxes = boxes; this.size = size; this.pos = pos; this.alpha = alpha; this.look = look == null ? "yellow" : look;
            Typeface tf = face != null ? face : Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD);
            fill.setTypeface(tf); fill.setColor(this.look.equals("yellow") ? Color.rgb(255, 214, 56) : Color.WHITE);
            stroke.setTypeface(tf); stroke.setColor(Color.BLACK); stroke.setStyle(Paint.Style.STROKE); stroke.setStrokeJoin(Paint.Join.ROUND);
            boxFill.setTypeface(tf); boxFill.setColor(Color.WHITE);
            bgPaint.setColor(Color.argb(Math.round(alpha * 255), 12, 14, 22));
            subBg.setColor(Color.argb(230, 24, 15, 18));
        }

        @Override
        public void configure(Size videoSize) {
            super.configure(videoSize);
            W = videoSize.getWidth(); H = videoSize.getHeight();
            a = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            shown = a; key = null;
        }

        @Override
        public Bitmap getBitmap(long presentationTimeUs) {
            if (shown == null) { W = Math.max(W, 2); H = Math.max(H, 2); a = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); b = a; shown = a; }
            long ms = presentationTimeUs / 1000;
            StringBuilder k = new StringBuilder();
            for (int i = 0; i < boxes.size(); i++) { Box x = boxes.get(i); if (ms >= x.s && ms < x.e) k.append('b').append(i); }
            for (int i = 0; i < subs.size(); i++) { Sub x = subs.get(i); if (ms >= x.s && ms < x.e) k.append('s').append(i); }
            String nk = k.toString();
            if (nk.equals(key)) return shown;
            key = nk;
            Bitmap next = shown == a ? b : a;
            next.eraseColor(Color.TRANSPARENT);
            Canvas c = new Canvas(next);
            for (Box x : boxes) if (ms >= x.s && ms < x.e) drawBox(c, x);
            for (Sub x : subs) if (ms >= x.s && ms < x.e) drawSub(c, x.text);
            shown = next;
            return shown;
        }

        private StaticLayout lay(String t, TextPaint p, int width) {
            return StaticLayout.Builder.obtain(t, 0, t.length(), p, Math.max(10, width)).setAlignment(Layout.Alignment.ALIGN_CENTER).setLineSpacing(0, 1.05f).setIncludePad(false).build();
        }

        private void drawSub(Canvas c, String t) {
            if (t == null || t.trim().isEmpty()) return;
            float ts = Math.min(W, H) * 0.046f * size;
            fill.setTextSize(ts); stroke.setTextSize(ts); stroke.setStrokeWidth(ts * 0.17f);
            int width = Math.round(W * 0.88f);
            StaticLayout lf = lay(t, fill, width);
            float x = (W - width) / 2f, y = H * pos - lf.getHeight() / 2f;
            y = Math.max(H * 0.04f, Math.min(H * 0.96f - lf.getHeight(), y));
            if (!look.equals("white")) {
                // one dark box around all the lines, a little wider than the longest
                float l = width, r = 0;
                for (int i = 0; i < lf.getLineCount(); i++) { l = Math.min(l, lf.getLineLeft(i)); r = Math.max(r, lf.getLineRight(i)); }
                float px = ts * 0.45f, py = ts * 0.2f;
                RectF bx = new RectF(x + l - px, y - py, x + r + px, y + lf.getHeight() + py);
                c.drawRoundRect(bx, ts * 0.16f, ts * 0.16f, subBg);
                c.save(); c.translate(x, y); lf.draw(c); c.restore();
                return;
            }
            StaticLayout ls = lay(t, stroke, width);
            c.save(); c.translate(x, y); ls.draw(c); lf.draw(c); c.restore();
        }

        private void drawBox(Canvas c, Box x) {
            if (x.text == null || x.text.trim().isEmpty()) return;
            if (x.fs > 0 && x.lines != null && x.lines.length > 0) {
                // the lines as the app laid them out (the preview showed the same), each centred in the box
                RectF r = new RectF(x.x * W, x.y * H, (x.x + x.w) * W, (x.y + x.h) * H);
                float ts = x.fs * H, pad = ts * 0.22f;
                boxFill.setTextSize(ts);
                float widest = 0; for (String l : x.lines) widest = Math.max(widest, boxFill.measureText(l));
                if (widest > r.width() - 2 * pad && widest > 0) { ts *= (r.width() - 2 * pad) / widest; boxFill.setTextSize(ts); }
                Paint bp = bgPaint;
                if (x.cover) { bp = new Paint(Paint.ANTI_ALIAS_FLAG); bp.setColor(0xff000000 | x.bg); boxFill.setColor(0xff000000 | x.fg); }
                else boxFill.setColor(Color.WHITE);
                if (x.cover && !x.sub) {
                    // the label's own colour, its edge faded in two steps: a slightly different shade draws no frame
                    float e = Math.max(1f, ts * 0.06f);
                    Paint soft = new Paint(bp);
                    RectF o = new RectF(r); o.inset(-2 * e, -1.2f * e); soft.setAlpha(90); c.drawRoundRect(o, ts * 0.2f, ts * 0.2f, soft);
                    RectF m = new RectF(r); m.inset(-e, -0.6f * e); soft.setAlpha(160); c.drawRoundRect(m, ts * 0.17f, ts * 0.17f, soft);
                    c.drawRoundRect(r, ts * 0.14f, ts * 0.14f, bp);
                } else c.drawRoundRect(r, ts * 0.14f, ts * 0.14f, bp);
                Paint.FontMetrics fm = boxFill.getFontMetrics();
                float lh = ts * 1.15f, top = r.top + (r.height() - lh * x.lines.length) / 2f;
                boxFill.setTextAlign(Paint.Align.CENTER);
                for (int i = 0; i < x.lines.length; i++) c.drawText(x.lines[i], r.centerX(), top + i * lh + lh / 2f - (fm.ascent + fm.descent) / 2f, boxFill);
                boxFill.setTextAlign(Paint.Align.LEFT);
                return;
            }
            boxFill.setColor(Color.WHITE);
            RectF r = new RectF(x.x * W, x.y * H, (x.x + x.w) * W, (x.y + x.h) * H);
            float pad = r.height() * 0.12f;
            r.inset(-pad, -pad);
            int width = Math.max(10, Math.round(r.width()));
            float ts = r.height() * 0.62f, min = H * 0.016f;
            boxFill.setTextSize(ts);
            StaticLayout l = lay(x.text, boxFill, width);
            while (l.getHeight() > r.height() && ts > min) { ts *= 0.92f; boxFill.setTextSize(ts); l = lay(x.text, boxFill, width); }
            if (l.getHeight() > r.height()) r.bottom = r.top + l.getHeight() + pad;
            c.drawRoundRect(r, r.height() * 0.14f, r.height() * 0.14f, bgPaint);
            c.save(); c.translate(r.left, r.top + (r.height() - l.getHeight()) / 2f); l.draw(c); c.restore();
        }
    }

    @PluginMethod
    public void render(PluginCall call) {
        cancelled = false;
        String path = call.getString("path", "");
        JSObject st = call.getObject("style", new JSObject());
        float size = (float) st.optDouble("size", 1.0), pos = (float) st.optDouble("pos", 0.72), alpha = (float) st.optDouble("alpha", 0.94);
        final String look = st.optString("look", "yellow");
        // the letters: DejaVu Sans Bold (heavy and wide, every Vietnamese mark drawn well; it ships with the app) or the phone's own
        Typeface face = null;
        if (!"system".equals(st.optString("font", "dejavu"))) { try { face = Typeface.createFromAsset(getContext().getAssets(), "public/fonts/DejaVuSans-Bold.ttf"); } catch (Exception ignored) { } }
        final Typeface tface = face;
        List<Sub> subs = new ArrayList<>(); List<Box> boxes = new ArrayList<>();
        try {
            JSONArray sa = call.getArray("subs", new JSArray());
            for (int i = 0; i < sa.length(); i++) { JSONObject o = sa.getJSONObject(i); Sub s = new Sub(); s.s = o.getLong("s"); s.e = o.getLong("e"); s.text = o.optString("text", ""); subs.add(s); }
            JSONArray ba = call.getArray("boxes", new JSArray());
            for (int i = 0; i < ba.length(); i++) { JSONObject o = ba.getJSONObject(i); Box b = new Box(); b.s = o.getLong("s"); b.e = o.getLong("e"); b.x = (float) o.getDouble("x"); b.y = (float) o.getDouble("y"); b.w = (float) o.getDouble("w"); b.h = (float) o.getDouble("h"); b.fs = (float) o.optDouble("fs", 0); b.text = o.optString("text", "");
                JSONArray ln = o.optJSONArray("lines"); if (ln != null) { b.lines = new String[ln.length()]; for (int j = 0; j < ln.length(); j++) b.lines[j] = ln.optString(j, ""); }
                b.cover = o.optBoolean("cover", false); b.sub = o.optBoolean("sub", false); b.bg = o.optInt("bg", 0x0c0e16); b.fg = o.optInt("fg", 0xffffff); boxes.add(b); }
        } catch (Exception e) { call.reject("Dữ liệu chữ không đúng: " + e.getMessage()); return; }
        File[] olds = workDir().listFiles();   // videos left by earlier exports are already in the gallery
        if (olds != null) for (File f : olds) if (f.getName().startsWith("out-")) f.delete();
        File out = new File(workDir(), "out-" + System.currentTimeMillis() + ".mp4");
        // "high": about the original's bit rate (sharper, bigger file); "normal": the phone's own choice
        boolean high = !"normal".equals(st.optString("quality", "high"));
        int bitrate = 0;
        if (high) {
            MediaMetadataRetriever m = new MediaMetadataRetriever();
            try {
                src(m, path);
                int w = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
                int orig = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_BITRATE));
                float fps = 30;
                try { String f = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_CAPTURE_FRAMERATE); if (f != null) fps = Math.max(15, Math.min(60, Float.parseFloat(f))); } catch (Exception ignored) { }
                int guess = (int) Math.min(40_000_000L, (long) (w * (long) h * fps * 0.12));
                bitrate = Math.max(2_000_000, Math.min(40_000_000, Math.max(orig > 0 ? (int) (orig * 0.95) : 0, guess)));
            } catch (Exception ignored) { } finally { try { m.release(); } catch (Exception ignored) { } }
        }
        final int br = bitrate;
        VideoSubService.start(getContext(), "Đang làm video…", false);
        main.post(() -> {
            try {
                SubOverlay ov = new SubOverlay(subs, boxes, size, pos, alpha, look, tface);
                OverlayEffect fx = new OverlayEffect(ImmutableList.<TextureOverlay>of(ov));
                EditedMediaItem item = new EditedMediaItem.Builder(MediaItem.fromUri(uriOf(path)))
                        .setEffects(new Effects(ImmutableList.of(), ImmutableList.of(fx))).build();
                final long t0 = System.currentTimeMillis();
                Transformer.Builder tb = new Transformer.Builder(getContext()).setVideoMimeType(MimeTypes.VIDEO_H264);
                if (br > 0) tb.setEncoderFactory(new DefaultEncoderFactory.Builder(getContext()).setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setBitrate(br).build()).setEnableFallback(true).build());
                transformer = tb
                        .addListener(new Transformer.Listener() {
                            @Override public void onCompleted(@NonNull Composition composition, @NonNull ExportResult result) {
                                transformer = null;
                                bg.execute(() -> {
                                    try {
                                        JSObject r = save(out);
                                        r.put("ms", System.currentTimeMillis() - t0);
                                        r.put("bitrate", br);
                                        out.delete();   // the copy in the gallery is the one kept
                                        VideoSubService.stop(getContext(), "Đã lưu video mới vào " + r.optString("where") + ". Chạm để xem.", r.optString("uri"));
                                        call.resolve(r);
                                    } catch (Exception e) { VideoSubService.stop(getContext(), "Không lưu được video vào máy.", null); call.reject("Đã làm xong video nhưng không lưu được vào máy: " + e.getMessage()); }
                                });
                            }
                            @Override public void onError(@NonNull Composition composition, @NonNull ExportResult result, @NonNull ExportException e) {
                                transformer = null;
                                VideoSubService.stop(getContext(), cancelled ? null : "Không làm được video.", null);
                                call.reject(cancelled ? "Đã huỷ" : "Không làm được video: " + e.getMessage() + " (" + e.getErrorCodeName() + ")");
                            }
                        }).build();
                transformer.start(item, out.getAbsolutePath());
                final ProgressHolder ph = new ProgressHolder();
                Runnable tick = new Runnable() {
                    @Override public void run() {
                        if (transformer == null) return;
                        int s = transformer.getProgress(ph);
                        if (s == Transformer.PROGRESS_STATE_AVAILABLE) { JSObject o = new JSObject(); o.put("p", ph.progress); progress("render", o); }
                        main.postDelayed(this, 500);
                    }
                };
                main.postDelayed(tick, 500);
            } catch (Exception e) { VideoSubService.stop(getContext(), null, null); call.reject("Không làm được video: " + e.getMessage()); }
        });
    }

    /** Copies the new video into Movies/PhienDich so the gallery and TikTok see it. */
    private JSObject save(File f) throws IOException {
        String name = "PhienDich_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".mp4";
        JSObject r = new JSObject(); r.put("name", name); r.put("bytes", f.length());
        if (Build.VERSION.SDK_INT >= 29) {
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Video.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
            v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/PhienDich");
            v.put(MediaStore.Video.Media.IS_PENDING, 1);
            Uri u = cr.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (u == null) throw new IOException("không tạo được file trong thư viện");
            try (OutputStream os = cr.openOutputStream(u); InputStream in = new FileInputStream(f)) {
                if (os == null) throw new IOException("không ghi được");
                byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) os.write(b, 0, n);
            }
            v.clear(); v.put(MediaStore.Video.Media.IS_PENDING, 0); cr.update(u, v, null, null);
            r.put("uri", u.toString()); r.put("where", "Movies/PhienDich");
        } else {
            File d = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_MOVIES), "PhienDich"); d.mkdirs();
            File g = new File(d, name);
            try (InputStream in = new FileInputStream(f); OutputStream os = new FileOutputStream(g)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) os.write(b, 0, n); }
            r.put("uri", Uri.fromFile(g).toString()); r.put("where", g.getAbsolutePath());
        }
        return r;
    }

    @PluginMethod
    public void share(PluginCall call) {
        String u = call.getString("uri", "");
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("video/mp4");
            i.putExtra(Intent.EXTRA_STREAM, Uri.parse(u));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent ch = Intent.createChooser(i, "Chia sẻ video");
            ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(ch);
            call.resolve();
        } catch (Exception e) { call.reject("Không mở được chia sẻ: " + e.getMessage()); }
    }

    @PluginMethod
    public void view(PluginCall call) {
        String u = call.getString("uri", "");
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse(u), "video/mp4");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject("Không mở được video: " + e.getMessage()); }
    }

    /* ---------------- "Dịch bằng Claude": copy the request, open Claude, paste the answer back ---------------- */

    @PluginMethod
    public void copy(PluginCall call) {
        String t = call.getString("text", "");
        main.post(() -> {
            try {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(android.content.ClipData.newPlainText("Phiên Dịch", t));
                call.resolve();
            } catch (Exception e) { call.reject("Không chép được: " + e.getMessage()); }
        });
    }

    @PluginMethod
    public void paste(PluginCall call) {
        main.post(() -> {
            try {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                android.content.ClipData d = cm.getPrimaryClip();
                StringBuilder b = new StringBuilder();
                if (d != null) for (int i = 0; i < d.getItemCount(); i++) { CharSequence s = d.getItemAt(i).coerceToText(getContext()); if (s != null) b.append(s); }
                JSObject r = new JSObject(); r.put("text", b.toString()); call.resolve(r);
            } catch (Exception e) { call.reject("Không đọc được bộ nhớ tạm: " + e.getMessage()); }
        });
    }

    /** Opens the Claude app when it is installed, else claude.ai in the browser. */
    @PluginMethod
    public void openClaude(PluginCall call) {
        try {
            Intent it = getContext().getPackageManager().getLaunchIntentForPackage("com.anthropic.claude");
            if (it == null) it = new Intent(Intent.ACTION_VIEW, Uri.parse("https://claude.ai/new"));
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(it);
            JSObject r = new JSObject(); r.put("app", it.getPackage() != null || it.getComponent() != null); call.resolve(r);
        } catch (Exception e) { call.reject("Không mở được Claude: " + e.getMessage()); }
    }

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        if (transformer != null) { try { transformer.cancel(); } catch (Exception ignored) {} }
        bg.shutdownNow(); io.shutdownNow(); ocrEx.shutdownNow();
    }
}
