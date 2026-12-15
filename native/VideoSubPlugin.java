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
import android.provider.MediaStore;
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

    private void progress(String stage, JSObject o) { o.put("stage", stage); notifyListeners("progress", o); }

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
        bg.execute(() -> {
            try {
                File[] old = workDir().listFiles();
                if (old != null) for (File f : old) if (f.getName().startsWith("in-")) f.delete();
                File f = new File(workDir(), "in-" + System.currentTimeMillis() + ".mp4");
                try (InputStream in = getContext().getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(f)) {
                    if (in == null) throw new IOException("không mở được video");
                    byte[] b = new byte[1 << 16]; int n;
                    while ((n = in.read(b)) > 0) out.write(b, 0, n);
                }
                call.resolve(info(f));
            } catch (Exception e) { call.reject("Không đọc được video: " + e.getMessage()); }
        });
    }

    /** A video already on the phone (used by the tests). */
    @PluginMethod
    public void open(PluginCall call) {
        String p = call.getString("path", "");
        bg.execute(() -> { try { call.resolve(info(new File(p))); } catch (Exception e) { call.reject("Không đọc được video: " + e.getMessage()); } });
    }

    private JSObject info(File f) throws IOException {
        if (!f.exists()) throw new IOException("không thấy file");
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(f.getAbsolutePath());
            int w = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            int rot = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
            if (rot == 90 || rot == 270) { int t = w; w = h; h = t; }
            JSObject o = new JSObject();
            o.put("path", f.getAbsolutePath());
            o.put("duration", num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)));
            o.put("width", w); o.put("height", h);
            o.put("audio", "yes".equals(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)));
            o.put("bytes", f.length());
            o.put("sdk", Build.VERSION.SDK_INT);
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

    /** The audio track as 16 kHz mono 16-bit samples (first maxSec seconds). */
    static short[] decode(String path, int maxSec) throws IOException {
        MediaExtractor ex = new MediaExtractor();
        ex.setDataSource(path);
        int track = -1; MediaFormat fmt = null;
        for (int i = 0; i < ex.getTrackCount(); i++) {
            MediaFormat f = ex.getTrackFormat(i);
            String mime = f.getString(MediaFormat.KEY_MIME);
            if (mime != null && mime.startsWith("audio/")) { track = i; fmt = f; break; }
        }
        if (track < 0) { ex.release(); return new short[0]; }
        ex.selectTrack(track);
        MediaCodec dec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
        dec.configure(fmt, null, null, 0);
        dec.start();
        int rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE), ch = Math.max(1, fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
        boolean flt = false;
        int cap = 16000 * maxSec;
        short[] out = new short[Math.min(cap, 16000 * 60)];
        int n = 0;
        double step = rate / 16000.0, pos = 0, acc = 0; int cnt = 0; float prev = 0;
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        boolean inEnd = false, outEnd = false;
        try {
            while (!outEnd && n < cap) {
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
                            float s = 0;
                            for (int c = 0; c < ch; c++) s += flt ? fb.get(k * ch + c) * 32767f : sb.get(k * ch + c);
                            s /= ch;
                            if (step >= 1) {
                                // fewer samples: average each 1/16000 s window
                                acc += s; cnt++; pos += 1;
                                if (pos >= step) { if (n == out.length) out = Arrays.copyOf(out, Math.min(cap, out.length * 2)); out[n++] = clip(acc / cnt); acc = 0; cnt = 0; pos -= step; }
                            } else {
                                // more samples: straight lines between the original ones
                                while (pos <= 1 && n < cap) { if (n == out.length) out = Arrays.copyOf(out, Math.min(cap, out.length * 2)); out[n++] = clip(prev + (s - prev) * pos); pos += step; }
                                pos -= 1; prev = s;
                            }
                        }
                    }
                    dec.releaseOutputBuffer(oi, false);
                    if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outEnd = true;
                }
            }
        } finally {
            try { dec.stop(); } catch (Exception ignored) {}
            dec.release(); ex.release();
        }
        return Arrays.copyOf(out, n);
    }

    private static short clip(double v) { return (short) Math.max(-32768, Math.min(32767, Math.round(v))); }

    /** Spoken parts as [start, end) sample ranges: louder than the quiet floor, short gaps closed, long parts cut at a quiet point. */
    static List<int[]> parts(short[] pcm) {
        final int F = 320; // 20 ms
        int nf = pcm.length / F;
        List<int[]> out = new ArrayList<>();
        if (nf == 0) return out;
        double[] rms = new double[nf];
        for (int f = 0; f < nf; f++) { double s = 0; for (int i = f * F; i < f * F + F; i++) s += (double) pcm[i] * pcm[i]; rms[f] = Math.sqrt(s / F); }
        double[] sorted = rms.clone(); Arrays.sort(sorted);
        double floor = sorted[(int) (nf * 0.15)], thr = Math.max(floor * 2.2, 260);
        boolean[] on = new boolean[nf];
        int onCount = 0;
        for (int f = 0; f < nf; f++) { on[f] = rms[f] > thr; if (on[f]) onCount++; }
        if (onCount > nf * 0.85 || sorted[nf - 1] < 200) {
            // sound everywhere (music under the voice) or almost silent: plain 6 s pieces cut at the quietest point
            for (int f = 0; f < nf; f++) on[f] = sorted[nf - 1] >= 200;
        }
        for (int f = 0; f < nf; ) { // close gaps up to 0.4 s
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
        boolean plain = onCount > nf * 0.85;
        if (plain) { maxLen = 300; cutFrom = 200; }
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
        if (out.size() > 400) return out.subList(0, 400);
        return out;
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

    private void startListen(PluginCall call) {
        cancelled = false;
        String path = call.getString("path", ""), lang = call.getString("lang", "zh-CN");
        int maxSec = call.getInt("maxSec", 900);
        bg.execute(() -> {
            try {
                short[] pcm = decode(path, maxSec);
                if (pcm.length < 16000 / 2) { JSObject r = new JSObject(); r.put("segments", new JSArray()); r.put("note", "Video không có tiếng."); call.resolve(r); return; }
                List<int[]> ps = new ArrayList<>(parts(pcm));
                StringBuilder pl = new StringBuilder(); for (int[] r : ps) pl.append(r[0] / 16).append('-').append(r[1] / 16).append(' ');
                Log.i("VSUB", "sound " + pcm.length / 16 + " ms, parts " + pl);
                JSObject o = new JSObject(); o.put("i", 0); o.put("n", ps.size()); o.put("sec", pcm.length / 16000.0);
                progress("listen", o);
                main.post(() -> { listen = new Listen(call, pcm, ps, lang); listen.begin(); });
            } catch (Exception e) { call.reject("Không tách được tiếng: " + e.getMessage()); }
        });
    }

    private class Listen {
        final PluginCall call; final short[] pcm; final List<int[]> ps; final String lang;
        final JSArray segs = new JSArray();
        final List<String> notes = new ArrayList<>();
        int idx = 0, engine = 0, retries = 0; boolean over = false;
        SpeechRecognizer sr; Part cur;

        Listen(PluginCall call, short[] pcm, List<int[]> ps, String lang) { this.call = call; this.pcm = pcm; this.ps = ps; this.lang = lang; }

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

        void begin() {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext()) && !SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) { fail("Máy chưa có bộ nhận giọng nói (cần ứng dụng Google)."); return; }
            if (SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                SpeechRecognizer probe = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                probe.checkRecognitionSupport(baseIntent(), Runnable::run, new RecognitionSupportCallback() {
                    @Override public void onSupportResult(@NonNull RecognitionSupport s) {
                        main.post(() -> {
                            probe.destroy();
                            if (langMatch(s.getInstalledOnDeviceLanguages())) { useEngine(0); return; }
                            if (langMatch(s.getSupportedOnDeviceLanguages()) || langMatch(s.getPendingOnDeviceLanguages())) {
                                try { SpeechRecognizer d = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext()); d.triggerModelDownload(baseIntent()); main.postDelayed(d::destroy, 3000); } catch (Exception ignored) {}
                                notes.add("Máy đang tải gói nghe ngoại tuyến cho ngôn ngữ này; lần này dùng bộ nhận giọng có mạng.");
                            }
                            useEngine(1);
                        });
                    }
                    @Override public void onError(int error) { main.post(() -> { probe.destroy(); useEngine(1); }); }
                });
            } else useEngine(1);
        }

        void useEngine(int e) {
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} sr = null; }
            engine = e;
            Log.i("VSUB", "engine " + e);
            if (e == 0) sr = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            else if (SpeechRecognizer.isRecognitionAvailable(getContext())) sr = SpeechRecognizer.createSpeechRecognizer(getContext());
            if (sr == null) { fail("Máy chưa có bộ nhận giọng nói dùng được."); return; }
            next();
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
            JSObject s = new JSObject();
            s.put("s", r[0] / 16); s.put("e", end / 16); s.put("text", text == null ? "" : text.trim());
            if (err != null) s.put("err", err);
            segs.put(s);
            JSObject o = new JSObject(); o.put("i", idx + 1); o.put("n", ps.size()); o.put("text", text == null ? "" : text); o.put("engine", engine == 0 ? "ondevice" : "online");
            progress("listen", o);
            idx++; retries = 0;
            main.postDelayed(this::next, 120);
        }

        void retry(Part p, int delay) { if (over || p != cur || p.done) return; p.done = true; p.close(); retries++; main.postDelayed(this::next, delay); }

        void finish() {
            if (over) return; over = true;
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} }
            JSObject r = new JSObject(); r.put("segments", segs); r.put("engine", engine == 0 ? "ondevice" : "online"); r.put("note", String.join(" ", notes));
            listen = null;
            call.resolve(r);
        }

        void fail(String msg) {
            if (over) return; over = true;
            if (sr != null) { try { sr.destroy(); } catch (Exception ignored) {} }
            listen = null;
            call.reject(msg);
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
            Part(int[] r) { from = r[0]; to = r[1]; written = r[0]; }

            void start() {
                try { pipe = ParcelFileDescriptor.createPipe(); } catch (IOException e) { partDone(this, "", "pipe"); return; }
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
                    try (OutputStream os = new ParcelFileDescriptor.AutoCloseOutputStream(w)) {
                        for (int i = from; i < to; ) {
                            int k = 0;
                            for (; k < 1600 && i < to; k++, i++) { b[2 * k] = (byte) pcm[i]; b[2 * k + 1] = (byte) (pcm[i] >> 8); }
                            os.write(b, 0, 2 * k);
                            written = i;
                            if (done || cancelled) return;
                            // about as fast as speech (1.25x), so where the writer is says where the recognizer is
                            long due = t0 + (long) ((i - from) / 16000.0 / 1.25 * 1e9), now = System.nanoTime();
                            if (due > now) { try { Thread.sleep((due - now) / 1000000, (int) ((due - now) % 1000000)); } catch (InterruptedException e) { return; } }
                        }
                        Arrays.fill(b, (byte) 0);
                        for (int k = 0; k < 20 && !done; k++) { os.write(b); try { Thread.sleep(60); } catch (InterruptedException e) { return; } } // 2 s of quiet so the last sentence is finished
                    } catch (IOException ignored) { }
                });
                main.postDelayed(timeout, (to - from) / 16 * 2L + 18000);
            }

            void close() {
                main.removeCallbacks(timeout);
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
                if ((e == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || e == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) && engine == 0) { done = true; close(); useEngine(1); return; }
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
            sr = engine == 0 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext()) : SpeechRecognizer.createSpeechRecognizer(getContext());
        }
    }

    /* ---------------- read the text in frames ---------------- */

    @PluginMethod
    public void frames(PluginCall call) {
        cancelled = false;
        String path = call.getString("path", ""), script = call.getString("script", "zh");
        int every = Math.max(250, call.getInt("every", 1000)), maxSide = call.getInt("maxSide", 1280);
        bg.execute(() -> {
            MediaMetadataRetriever m = new MediaMetadataRetriever();
            TextRecognizer rec = OcrPlugin.recognizer(script);
            try {
                m.setDataSource(path);
                long dur = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
                int w = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
                int rot = num(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
                if (rot == 90 || rot == 270) { int t = w; w = h; h = t; }
                double sc = Math.min(1.0, maxSide / (double) Math.max(1, Math.max(w, h)));
                int sw = Math.max(2, (int) Math.round(w * sc)), sh = Math.max(2, (int) Math.round(h * sc));
                JSArray fr = new JSArray();
                int n = (int) (dur / every) + 1;
                for (int i = 0; i < n && !cancelled; i++) {
                    long t = Math.min(dur - 1, (long) i * every + every / 2);
                    Bitmap bm = m.getScaledFrameAtTime(t * 1000, MediaMetadataRetriever.OPTION_CLOSEST, sw, sh);
                    JSArray ls = new JSArray();
                    if (bm != null) {
                        try {
                            Text tx = Tasks.await(rec.process(InputImage.fromBitmap(bm, 0)), 30, TimeUnit.SECONDS);
                            float bw = bm.getWidth(), bh = bm.getHeight();
                            for (Text.TextBlock b : tx.getTextBlocks()) for (Text.Line l : b.getLines()) {
                                Rect bb = l.getBoundingBox();
                                String s = l.getText();
                                if (bb == null || s == null || s.trim().isEmpty()) continue;
                                JSArray x = new JSArray();
                                x.put(r4(bb.left / bw)); x.put(r4(bb.top / bh)); x.put(r4(bb.width() / bw)); x.put(r4(bb.height() / bh)); x.put(s.trim());
                                ls.put(x);
                            }
                        } catch (Exception ignored) { }
                        bm.recycle();
                    }
                    JSObject f = new JSObject(); f.put("t", t); f.put("l", ls); fr.put(f);
                    JSObject o = new JSObject(); o.put("i", i + 1); o.put("n", n); progress("frames", o);
                }
                JSObject r = new JSObject(); r.put("w", w); r.put("h", h); r.put("every", every); r.put("frames", fr);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Không đọc được khung hình: " + e.getMessage());
            } finally { try { m.release(); } catch (Exception ignored) {} try { rec.close(); } catch (Exception ignored) {} }
        });
    }

    private static double r4(double v) { return Math.round(v * 10000) / 10000.0; }

    /* ---------------- make the new video ---------------- */

    static class Sub { long s, e; String text; }
    static class Box { long s, e; float x, y, w, h, fs; String text; }

    /** Draws the subtitles and the covered text boxes for each frame; one bitmap kept until what is shown changes. */
    static class SubOverlay extends BitmapOverlay {
        final List<Sub> subs; final List<Box> boxes; final float size, pos, alpha;
        Bitmap a, b, shown; String key = null; int W = 0, H = 0;
        final TextPaint fill = new TextPaint(Paint.ANTI_ALIAS_FLAG), stroke = new TextPaint(Paint.ANTI_ALIAS_FLAG), boxFill = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        SubOverlay(List<Sub> subs, List<Box> boxes, float size, float pos, float alpha) {
            this.subs = subs; this.boxes = boxes; this.size = size; this.pos = pos; this.alpha = alpha;
            Typeface tf = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD);
            fill.setTypeface(tf); fill.setColor(Color.WHITE);
            stroke.setTypeface(tf); stroke.setColor(Color.BLACK); stroke.setStyle(Paint.Style.STROKE); stroke.setStrokeJoin(Paint.Join.ROUND);
            boxFill.setTypeface(tf); boxFill.setColor(Color.WHITE);
            bgPaint.setColor(Color.argb(Math.round(alpha * 255), 12, 14, 22));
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
            float ts = Math.min(W, H) * 0.052f * size;
            fill.setTextSize(ts); stroke.setTextSize(ts); stroke.setStrokeWidth(ts * 0.17f);
            int width = Math.round(W * 0.88f);
            StaticLayout lf = lay(t, fill, width), ls = lay(t, stroke, width);
            float x = (W - width) / 2f, y = H * pos - lf.getHeight() / 2f;
            y = Math.max(H * 0.04f, Math.min(H * 0.96f - lf.getHeight(), y));
            c.save(); c.translate(x, y); ls.draw(c); lf.draw(c); c.restore();
        }

        private void drawBox(Canvas c, Box x) {
            if (x.text == null || x.text.trim().isEmpty()) return;
            if (x.fs > 0) {
                RectF r = new RectF(x.x * W, x.y * H, (x.x + x.w) * W, (x.y + x.h) * H);
                float ts = x.fs * H, pad = ts * 0.3f;
                boxFill.setTextSize(ts);
                StaticLayout l = lay(x.text, boxFill, Math.round(r.width() - 2 * pad));
                if (l.getHeight() > r.height()) r.bottom = r.top + l.getHeight() + pad;
                c.drawRoundRect(r, ts * 0.18f, ts * 0.18f, bgPaint);
                c.save(); c.translate(r.left + pad, r.top + (r.height() - l.getHeight()) / 2f); l.draw(c); c.restore();
                return;
            }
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
        List<Sub> subs = new ArrayList<>(); List<Box> boxes = new ArrayList<>();
        try {
            JSONArray sa = call.getArray("subs", new JSArray());
            for (int i = 0; i < sa.length(); i++) { JSONObject o = sa.getJSONObject(i); Sub s = new Sub(); s.s = o.getLong("s"); s.e = o.getLong("e"); s.text = o.optString("text", ""); subs.add(s); }
            JSONArray ba = call.getArray("boxes", new JSArray());
            for (int i = 0; i < ba.length(); i++) { JSONObject o = ba.getJSONObject(i); Box b = new Box(); b.s = o.getLong("s"); b.e = o.getLong("e"); b.x = (float) o.getDouble("x"); b.y = (float) o.getDouble("y"); b.w = (float) o.getDouble("w"); b.h = (float) o.getDouble("h"); b.fs = (float) o.optDouble("fs", 0); b.text = o.optString("text", ""); boxes.add(b); }
        } catch (Exception e) { call.reject("Dữ liệu chữ không đúng: " + e.getMessage()); return; }
        File out = new File(workDir(), "out-" + System.currentTimeMillis() + ".mp4");
        main.post(() -> {
            try {
                SubOverlay ov = new SubOverlay(subs, boxes, size, pos, alpha);
                OverlayEffect fx = new OverlayEffect(ImmutableList.<TextureOverlay>of(ov));
                EditedMediaItem item = new EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(new File(path))))
                        .setEffects(new Effects(ImmutableList.of(), ImmutableList.of(fx))).build();
                final long t0 = System.currentTimeMillis();
                transformer = new Transformer.Builder(getContext())
                        .setVideoMimeType(MimeTypes.VIDEO_H264)
                        .addListener(new Transformer.Listener() {
                            @Override public void onCompleted(@NonNull Composition composition, @NonNull ExportResult result) {
                                transformer = null;
                                bg.execute(() -> {
                                    try {
                                        JSObject r = save(out);
                                        r.put("ms", System.currentTimeMillis() - t0);
                                        r.put("path", out.getAbsolutePath());
                                        call.resolve(r);
                                    } catch (Exception e) { call.reject("Đã làm xong video nhưng không lưu được vào máy: " + e.getMessage()); }
                                });
                            }
                            @Override public void onError(@NonNull Composition composition, @NonNull ExportResult result, @NonNull ExportException e) {
                                transformer = null;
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
            } catch (Exception e) { call.reject("Không làm được video: " + e.getMessage()); }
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

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        if (transformer != null) { try { transformer.cancel(); } catch (Exception ignored) {} }
        bg.shutdownNow(); io.shutdownNow();
    }
}
