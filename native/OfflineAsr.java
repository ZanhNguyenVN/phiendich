package vn.zanh.phiendich;

import android.content.Context;
import android.util.Log;

import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineParaformerModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.List;

/**
 * Listening on the phone itself, with no network and no microphone: the Paraformer model (Chinese and English, from
 * sherpa-onnx, about 80 MB, downloaded once into the app's own folder) reads each spoken part of the video's sound
 * straight from the file, several times faster than the video plays.
 */
final class OfflineAsr {
    static final String NAME = "Paraformer trên máy";
    private static final String BASE = "https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-small-2024-03-09/resolve/main/";
    private static final String[][] FILES = {{"model.int8.onnx", "50000000"}, {"tokens.txt", "20000"}};
    static final long SIZE = 82_000_000L;

    interface Progress { void at(long done, long total); }
    interface Parts { void at(int i, int n, String text); boolean stop(); }

    private OfflineAsr() { }

    static File dir(Context c) { File d = new File(c.getFilesDir(), "asr/paraformer-zh-small"); d.mkdirs(); return d; }

    static boolean libOk() {
        try { Class.forName("com.k2fsa.sherpa.onnx.OfflineRecognizer"); return true; } catch (Throwable e) { return false; }
    }

    static boolean ready(Context c) {
        for (String[] f : FILES) { File x = new File(dir(c), f[0]); if (!x.exists() || x.length() < Long.parseLong(f[1])) return false; }
        return true;
    }

    static long bytes(Context c) { long s = 0; for (String[] f : FILES) s += new File(dir(c), f[0]).length(); return s; }

    static void delete(Context c) { File[] fs = dir(c).listFiles(); if (fs != null) for (File f : fs) f.delete(); }

    /** downloads the model files (each to a .part file, renamed when complete) */
    static void download(Context c, Progress p, java.util.concurrent.atomic.AtomicBoolean stop) throws IOException {
        long done = 0;
        for (String[] f : FILES) {
            File out = new File(dir(c), f[0]);
            if (out.exists() && out.length() >= Long.parseLong(f[1])) { done += out.length(); continue; }
            File part = new File(dir(c), f[0] + ".part");
            HttpURLConnection h = open(BASE + f[0]);
            try (InputStream in = h.getInputStream(); OutputStream os = new FileOutputStream(part)) {
                byte[] b = new byte[1 << 16]; int n; long last = 0;
                while ((n = in.read(b)) > 0) {
                    if (stop != null && stop.get()) throw new IOException("Đã huỷ");
                    os.write(b, 0, n); done += n;
                    long now = System.currentTimeMillis();
                    if (now - last > 400) { last = now; p.at(done, SIZE); }
                }
            } finally { h.disconnect(); }
            if (part.length() < Long.parseLong(f[1])) { part.delete(); throw new IOException("tải không đủ tệp " + f[0]); }
            if (!part.renameTo(out)) throw new IOException("không lưu được " + f[0]);
        }
        p.at(SIZE, SIZE);
    }

    /** follows redirects across hosts (the model files are served from a content network) */
    private static HttpURLConnection open(String u) throws IOException {
        for (int i = 0; i < 6; i++) {
            HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection();
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(20000); h.setReadTimeout(60000);
            int code = h.getResponseCode();
            if (code >= 300 && code < 400) { String loc = h.getHeaderField("Location"); h.disconnect(); if (loc == null) break; u = new URL(new URL(u), loc).toString(); continue; }
            if (code != 200) { h.disconnect(); throw new IOException("máy chủ trả lời " + code); }
            return h;
        }
        throw new IOException("không tải được bộ nghe");
    }

    /** text of each part {from, to} (sample numbers at 16 kHz) of the 16-bit sound file */
    static String[] recognize(Context c, File pcm, int n, List<int[]> parts, Parts cb) throws IOException {
        File d = dir(c);
        OfflineParaformerModelConfig pc = new OfflineParaformerModelConfig();
        pc.setModel(new File(d, "model.int8.onnx").getAbsolutePath());
        OfflineModelConfig mc = new OfflineModelConfig();
        mc.setParaformer(pc);
        mc.setTokens(new File(d, "tokens.txt").getAbsolutePath());
        mc.setModelType("paraformer");
        mc.setNumThreads(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
        mc.setDebug(false);
        OfflineRecognizerConfig rc = new OfflineRecognizerConfig();
        rc.setModelConfig(mc);
        OfflineRecognizer rec = new OfflineRecognizer(null, rc);
        String[] out = new String[parts.size()];
        long t0 = System.currentTimeMillis();
        try (RandomAccessFile raf = new RandomAccessFile(pcm, "r")) {
            for (int i = 0; i < parts.size(); i++) {
                if (cb.stop()) break;
                int[] r = parts.get(i);
                int from = Math.max(0, r[0]), to = Math.min(n, r[1]);
                if (to - from < 1600) { out[i] = ""; cb.at(i + 1, parts.size(), ""); continue; }
                byte[] b = new byte[2 * (to - from)];
                raf.seek(2L * from); raf.readFully(b);
                ByteBuffer bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
                float[] s = new float[to - from];
                for (int k = 0; k < s.length; k++) s[k] = bb.getShort() / 32768f;
                OfflineStream st = rec.createStream();
                try { st.acceptWaveform(s, 16000); rec.decode(st); out[i] = rec.getResult(st).getText().trim(); }
                finally { st.release(); }
                cb.at(i + 1, parts.size(), out[i]);
            }
        } finally { rec.release(); }
        Log.i("VSUB", "offline listening: " + parts.size() + " parts in " + (System.currentTimeMillis() - t0) + " ms");
        return out;
    }
}
