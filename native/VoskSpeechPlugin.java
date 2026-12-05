package vn.zanh.phiendich;

import android.Manifest;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.nio.charset.StandardCharsets;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

/**
 * Offline speech recognition with Vosk. Works on phones without Google services.
 * Vietnamese ships inside the app (assets/model-vi); other languages are downloaded on demand.
 * Events: "partial" {text}, "result" {text}, "final" {text}, "error" {message}, "download" {lang, received, total}.
 */
@CapacitorPlugin(name = "VoskSpeech", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") })
public class VoskSpeechPlugin extends Plugin implements RecognitionListener {

    private final Map<String, Model> models = new HashMap<>();
    private SpeechService speech;
    private Recognizer recognizer;

    private interface ModelReady { void ready(Model m); void failed(String msg); }

    private File langDir(String lang) { return new File(getContext().getFilesDir(), "vosk/" + lang); }

    private boolean bundled(String lang) {
        try { String[] f = getContext().getAssets().list("model-" + lang); return f != null && f.length > 0; } catch (Exception e) { return false; }
    }

    private boolean downloaded(String lang) { return new File(langDir(lang), "conf").exists(); }

    private void loadModel(String lang, ModelReady cb) {
        synchronized (models) { if (models.containsKey(lang)) { cb.ready(models.get(lang)); return; } }
        if (downloaded(lang)) {
            new Thread(() -> {
                try { Model m = new Model(langDir(lang).getAbsolutePath()); synchronized (models) { models.put(lang, m); } cb.ready(m); }
                catch (Exception e) { cb.failed("Không mở được gói ngôn ngữ: " + e.getMessage()); }
            }).start();
        } else if (bundled(lang)) {
            StorageService.unpack(getContext(), "model-" + lang, "model-" + lang,
                m -> { synchronized (models) { models.put(lang, m); } cb.ready(m); },
                e -> cb.failed("Không giải nén được gói ngôn ngữ: " + e.getMessage()));
        } else {
            cb.failed("not_installed");
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject langs = new JSObject();
        for (String l : new String[] { "vi", "en", "zh", "ja", "ko", "fr", "de", "es", "ru", "pt", "it", "tr", "hi", "nl" }) {
            langs.put(l, bundled(l) || downloaded(l));
        }
        JSObject r = new JSObject();
        r.put("installed", langs);
        r.put("listening", speech != null);
        call.resolve(r);
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        String lang = call.getString("lang", "vi");
        loadModel(lang, new ModelReady() {
            public void ready(Model m) { call.resolve(); }
            public void failed(String msg) { call.reject(msg); }
        });
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermission");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void micPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.reject("permission_denied");
    }

    private void begin(PluginCall call) {
        String lang = call.getString("lang", "vi");
        cleanup(true);
        loadModel(lang, new ModelReady() {
            public void ready(Model m) {
                try {
                    recognizer = new Recognizer(m, 16000.0f);
                    speech = new SpeechService(recognizer, 16000.0f);
                    speech.startListening(VoskSpeechPlugin.this);
                    call.resolve();
                } catch (Exception e) {
                    cleanup(true);
                    call.reject("Không bật được micro: " + e.getMessage());
                }
            }
            public void failed(String msg) { call.reject(msg); }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (speech != null) speech.stop();   // delivers onFinalResult
        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cleanup(true);
        call.resolve();
    }

    private void cleanup(boolean cancel) {
        try { if (speech != null) { if (cancel) speech.cancel(); speech.shutdown(); } } catch (Exception ignored) {}
        speech = null;
        try { if (recognizer != null) recognizer.close(); } catch (Exception ignored) {}
        recognizer = null;
    }

    private static String field(String json, String key) {
        try { return new JSONObject(json).optString(key, ""); } catch (Exception e) { return ""; }
    }

    private void emit(String type, String text) {
        JSObject o = new JSObject();
        o.put("text", text);
        notifyListeners(type, o);
    }

    @Override public void onPartialResult(String hypothesis) { emit("partial", field(hypothesis, "partial")); }
    @Override public void onResult(String hypothesis) { emit("result", field(hypothesis, "text")); }
    @Override public void onFinalResult(String hypothesis) { emit("final", field(hypothesis, "text")); cleanup(false); }
    @Override public void onError(Exception exception) {
        JSObject o = new JSObject();
        o.put("message", exception == null ? "error" : String.valueOf(exception.getMessage()));
        notifyListeners("error", o);
        cleanup(true);
    }
    @Override public void onTimeout() { emit("final", ""); cleanup(true); }

    /* ---------- plain recording + Whisper (Groq) transcription ---------- */
    private volatile AudioRecord rec;
    private Thread recThread;
    private volatile boolean recording = false;
    private final ByteArrayOutputStream pcm = new ByteArrayOutputStream();

    @PluginMethod
    public void hasGoogle(PluginCall call) {
        boolean ok = false;
        try {
            android.content.ComponentName google = android.content.ComponentName.unflattenFromString(
                "com.google.android.googlequicksearchbox/com.google.android.voicesearch.serviceapi.GoogleRecognitionService");
            android.content.Intent probe = new android.content.Intent(android.speech.RecognitionService.SERVICE_INTERFACE).setComponent(google);
            ok = !getContext().getPackageManager().queryIntentServices(probe, 0).isEmpty();
        } catch (Exception ignored) {}
        JSObject r = new JSObject();
        r.put("google", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void recordStart(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "recPermission");
            return;
        }
        beginRecord(call);
    }

    @PermissionCallback
    private void recPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) beginRecord(call);
        else call.reject("permission_denied");
    }

    private volatile String recSrc = "";
    private volatile double recPeakRms = 0;

    private AudioRecord openRecorder(int source, int rate) {
        int min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord a = new AudioRecord(source, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, rate * 2));
        if (a.getState() != AudioRecord.STATE_INITIALIZED) { a.release(); return null; }
        return a;
    }

    private void beginRecord(PluginCall call) {
        stopRecordInternal();
        cleanup(true);
        final int rate = 16000;
        final String simFile = call.getString("file", "");   // test only: play a 16 kHz WAV from the app's files instead of the mic
        recPeakRms = 0;
        synchronized (pcm) { pcm.reset(); }
        if (simFile.isEmpty()) {
            try {
                rec = openRecorder(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate);
                recSrc = "VOICE_RECOGNITION";
                if (rec == null) { rec = openRecorder(MediaRecorder.AudioSource.MIC, rate); recSrc = "MIC"; }
                if (rec == null) throw new Exception("micro chưa sẵn sàng (có thể app khác đang dùng)");
                rec.startRecording();
            } catch (Exception e) {
                stopRecordInternal();
                call.reject("Không bật được micro: " + e.getMessage());
                return;
            }
        } else recSrc = "FILE";
        recording = true;
        recThread = new Thread(() -> {
            short[] buf = new short[1600];   // 100 ms
            byte[] bytes = new byte[3200];
            int zeroChunks = 0;
            boolean triedMic = false;
            InputStream sim = null;
            try {
                if (!simFile.isEmpty()) { File f = simFile.startsWith("/") ? new File(simFile) : new File(getContext().getFilesDir(), simFile); sim = new BufferedInputStream(new FileInputStream(f)); sim.skip(44); }
            } catch (Exception ignored) {}
            while (recording) {
                int n;
                if (sim != null || !simFile.isEmpty()) {
                    n = buf.length;
                    try { Thread.sleep(100); } catch (Exception ignored) {}
                    int got = 0;
                    try { if (sim != null) got = sim.read(bytes, 0, bytes.length); } catch (Exception ignored) {}
                    if (got <= 0) { java.util.Arrays.fill(bytes, (byte) 0); }
                    else if (got < bytes.length) java.util.Arrays.fill(bytes, got, bytes.length, (byte) 0);
                    for (int i = 0; i < n; i++) buf[i] = (short) ((bytes[2 * i] & 0xff) | (bytes[2 * i + 1] << 8));
                } else {
                    AudioRecord r = rec;
                    if (r == null) break;
                    n = r.read(buf, 0, buf.length);
                    if (n <= 0) { try { Thread.sleep(20); } catch (Exception ignored) {} continue; }
                }
                double sum = 0;
                int maxAbs = 0;
                for (int i = 0; i < n; i++) {
                    int x = buf[i];
                    sum += (double) x * x;
                    if (Math.abs(x) > maxAbs) maxAbs = Math.abs(x);
                    bytes[2 * i] = (byte) (x & 0xff);
                    bytes[2 * i + 1] = (byte) ((x >> 8) & 0xff);
                }
                synchronized (pcm) { pcm.write(bytes, 0, n * 2); }
                double rms = Math.sqrt(sum / n);
                if (rms > recPeakRms) recPeakRms = rms;
                JSObject o = new JSObject();
                o.put("rms", rms);
                // some phones hand the "voice recognition" mic to their own assistant and give apps pure zeros: switch to the plain mic once
                if (simFile.isEmpty() && !triedMic) {
                    if (maxAbs == 0) zeroChunks++; else { zeroChunks = 0; triedMic = true; }
                    if (zeroChunks >= 8) {
                        triedMic = true;
                        try {
                            AudioRecord old = rec;
                            AudioRecord m = openRecorder(MediaRecorder.AudioSource.MIC, rate);
                            if (m != null) {
                                try { old.stop(); old.release(); } catch (Exception ignored) {}
                                m.startRecording();
                                rec = m; recSrc = "MIC";
                                synchronized (pcm) { pcm.reset(); }
                                o.put("src", "MIC");
                            }
                        } catch (Exception ignored) {}
                    }
                }
                notifyListeners("level", o);
            }
            try { if (sim != null) sim.close(); } catch (Exception ignored) {}
        });
        recThread.start();
        JSObject res = new JSObject();
        res.put("src", recSrc);
        call.resolve(res);
    }

    private void stopRecordInternal() {
        recording = false;
        try { if (recThread != null) recThread.join(600); } catch (Exception ignored) {}
        recThread = null;
        try { if (rec != null) { rec.stop(); rec.release(); } } catch (Exception ignored) {}
        rec = null;
    }

    @PluginMethod
    public void recordStop(PluginCall call) {
        stopRecordInternal();
        byte[] data;
        synchronized (pcm) { data = pcm.toByteArray(); }
        // quiet recordings: raise the volume so the loudest part is near full scale (Whisper hears soft voices better)
        int peak = 0;
        for (int i = 0; i + 1 < data.length; i += 2) { int x = Math.abs((short) ((data[i] & 0xff) | (data[i + 1] << 8))); if (x > peak) peak = x; }
        double gain = peak > 0 ? Math.min(12.0, 28000.0 / peak) : 1.0;
        if (gain > 1.5) {
            for (int i = 0; i + 1 < data.length; i += 2) {
                int x = (int) Math.round((short) ((data[i] & 0xff) | (data[i + 1] << 8)) * gain);
                if (x > 32767) x = 32767; if (x < -32768) x = -32768;
                data[i] = (byte) (x & 0xff); data[i + 1] = (byte) ((x >> 8) & 0xff);
            }
        } else gain = 1.0;
        File wav = new File(getContext().getCacheDir(), "rec.wav");
        try {
            writeWav(wav, data, 16000);
            JSObject o = new JSObject();
            o.put("path", wav.getAbsolutePath());
            o.put("seconds", data.length / 32000.0);
            o.put("peak", recPeakRms);
            o.put("gain", Math.round(gain * 10) / 10.0);
            o.put("src", recSrc);
            call.resolve(o);
        } catch (Exception e) { call.reject("Không lưu được bản ghi: " + e.getMessage()); }
    }

    private static void writeWav(File f, byte[] data, int rate) throws Exception {
        try (DataOutputStream o = new DataOutputStream(new FileOutputStream(f))) {
            o.writeBytes("RIFF"); o.writeInt(Integer.reverseBytes(36 + data.length)); o.writeBytes("WAVE");
            o.writeBytes("fmt "); o.writeInt(Integer.reverseBytes(16));
            o.writeShort(Short.reverseBytes((short) 1)); o.writeShort(Short.reverseBytes((short) 1));
            o.writeInt(Integer.reverseBytes(rate)); o.writeInt(Integer.reverseBytes(rate * 2));
            o.writeShort(Short.reverseBytes((short) 2)); o.writeShort(Short.reverseBytes((short) 16));
            o.writeBytes("data"); o.writeInt(Integer.reverseBytes(data.length));
            o.write(data);
        }
    }

    private static void formField(OutputStream out, String b, String name, String value) throws Exception {
        out.write(("--" + b + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n").getBytes(StandardCharsets.UTF_8));
    }

    /** Sends a WAV file to Groq's Whisper endpoint (free tier) and returns the text. */
    @PluginMethod
    public void transcribe(PluginCall call) {
        String key = call.getString("key", "");
        String lang = call.getString("lang", "");
        String prompt = call.getString("prompt", "");
        String model = call.getString("model", "whisper-large-v3");
        String path = call.getString("path", new File(getContext().getCacheDir(), "rec.wav").getAbsolutePath());
        new Thread(() -> {
            try {
                String b = "----pd" + System.currentTimeMillis();
                HttpURLConnection c = (HttpURLConnection) new URL("https://api.groq.com/openai/v1/audio/transcriptions").openConnection();
                c.setDoOutput(true);
                c.setRequestMethod("POST");
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                c.setRequestProperty("Authorization", "Bearer " + key);
                c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + b);
                try (OutputStream out = c.getOutputStream()) {
                    formField(out, b, "model", model);
                    if (!lang.isEmpty()) formField(out, b, "language", lang);
                    if (!prompt.isEmpty()) formField(out, b, "prompt", prompt);
                    formField(out, b, "response_format", "json");
                    formField(out, b, "temperature", "0");
                    out.write(("--" + b + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"speech.wav\"\r\nContent-Type: audio/wav\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                    try (InputStream in = new FileInputStream(path)) { byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); }
                    out.write(("\r\n--" + b + "--\r\n").getBytes(StandardCharsets.UTF_8));
                }
                int code = c.getResponseCode();
                InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                if (is != null) { byte[] buf = new byte[8192]; int n; while ((n = is.read(buf)) > 0) body.write(buf, 0, n); is.close(); }
                String txt = body.toString("UTF-8");
                if (code != 200) { call.reject("HTTP " + code + ": " + (txt.length() > 200 ? txt.substring(0, 200) : txt)); return; }
                JSObject o = new JSObject();
                o.put("text", new JSONObject(txt).optString("text", "").trim());
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Không gửi được bản ghi: " + e.getMessage());
            }
        }).start();
    }

    /** Downloads and unpacks a Vosk model zip for a language. */
    @PluginMethod
    public void download(PluginCall call) {
        String lang = call.getString("lang");
        String url = call.getString("url");
        if (lang == null || url == null) { call.reject("missing lang or url"); return; }
        new Thread(() -> {
            File zip = new File(getContext().getCacheDir(), "vosk-" + lang + ".zip");
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                long total = c.getContentLengthLong();
                try (InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new FileOutputStream(zip)) {
                    byte[] buf = new byte[65536];
                    long got = 0, lastSent = 0;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        got += n;
                        if (got - lastSent > 512 * 1024) {
                            lastSent = got;
                            JSObject p = new JSObject();
                            p.put("lang", lang); p.put("received", got); p.put("total", total);
                            notifyListeners("download", p);
                        }
                    }
                }
                File dest = langDir(lang);
                File tmp = new File(dest.getParentFile(), lang + ".tmp");
                deleteTree(tmp);
                tmp.mkdirs();
                try (ZipInputStream zin = new ZipInputStream(new FileInputStream(zip))) {
                    ZipEntry e;
                    byte[] buf = new byte[65536];
                    while ((e = zin.getNextEntry()) != null) {
                        String name = e.getName();
                        int slash = name.indexOf('/');
                        String rel = slash >= 0 ? name.substring(slash + 1) : name;   // drop the zip's top folder
                        if (rel.isEmpty() || rel.contains("..")) continue;
                        File f = new File(tmp, rel);
                        if (e.isDirectory()) { f.mkdirs(); continue; }
                        f.getParentFile().mkdirs();
                        try (OutputStream out = new FileOutputStream(f)) { int n; while ((n = zin.read(buf)) > 0) out.write(buf, 0, n); }
                    }
                }
                deleteTree(dest);
                if (!tmp.renameTo(dest)) throw new Exception("rename failed");
                zip.delete();
                synchronized (models) { models.remove(lang); }
                call.resolve();
            } catch (Exception ex) {
                zip.delete();
                call.reject("Tải gói ngôn ngữ thất bại: " + ex.getMessage());
            }
        }).start();
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    /** Recognizes a 16 kHz mono 16-bit WAV file in the app's files folder (used by the automatic test). */
    @PluginMethod
    public void recognizeFile(PluginCall call) {
        String lang = call.getString("lang", "vi");
        File wav = new File(getContext().getFilesDir(), call.getString("path", "test.wav"));
        loadModel(lang, new ModelReady() {
            public void ready(Model m) {
                new Thread(() -> {
                    try (Recognizer r = new Recognizer(m, 16000.0f); InputStream in = new FileInputStream(wav)) {
                        in.skip(44);
                        byte[] buf = new byte[4096];
                        int n;
                        StringBuilder sb = new StringBuilder();
                        while ((n = in.read(buf)) > 0) {
                            if (r.acceptWaveForm(buf, n)) { String t = field(r.getResult(), "text"); if (!t.isEmpty()) sb.append(t).append(' '); }
                        }
                        sb.append(field(r.getFinalResult(), "text"));
                        JSObject o = new JSObject();
                        o.put("text", sb.toString().trim());
                        call.resolve(o);
                    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
                }).start();
            }
            public void failed(String msg) { call.reject(msg); }
        });
    }
}
