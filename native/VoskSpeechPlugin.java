package vn.zanh.phiendich;

import android.Manifest;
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
