package vn.zanh.phiendich;

import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Rect;
import android.net.Uri;
import android.provider.ContactsContract;
import android.speech.RecognitionService;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/** Reads text in a photo on the phone itself (ML Kit models bundled in the app: Chinese, Japanese, Korean, Latin). */
@CapacitorPlugin(name = "Ocr")
public class OcrPlugin extends Plugin {

    private static TextRecognizer recognizer(String script) {
        switch (script) {
            case "zh": return TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
            case "ja": return TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build());
            case "ko": return TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
            default: return TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        }
    }

    private Uri toUri(String path) {
        if (path.startsWith("content://") || path.startsWith("file://")) return Uri.parse(path);
        if (path.startsWith("http://localhost/_capacitor_file_")) return Uri.fromFile(new File(path.substring("http://localhost/_capacitor_file_".length())));
        if (path.startsWith("http://localhost/_capacitor_content_")) return Uri.parse("content://" + path.substring("http://localhost/_capacitor_content_/".length()));
        if (path.startsWith("/")) return Uri.fromFile(new File(path));
        return Uri.fromFile(new File(getContext().getFilesDir(), path));
    }

    private static int count(String s, int from, int to) {
        int n = 0;
        for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (c >= from && c <= to) n++; }
        return n;
    }

    private static boolean hasCjk(String s) {
        return count(s, 0x3040, 0x30FF) + count(s, 0x3400, 0x9FFF) + count(s, 0xAC00, 0xD7AF) > 0;
    }

    /** How much readable text a model found: characters weighted by the model's confidence, plus a bonus for its own script. */
    private static double score(Text t, String script) {
        double sc = 0;
        for (Text.TextBlock b : t.getTextBlocks()) {
            for (Text.Line l : b.getLines()) {
                String x = l.getText().replaceAll("\\s", "");
                float c = l.getConfidence();
                if (!(c > 0)) c = 0.5f;
                sc += x.length() * c;
                if (script.equals("ja")) sc += count(x, 0x3040, 0x30FF) * 0.6;
                if (script.equals("ko")) sc += count(x, 0xAC00, 0xD7AF) * 0.6;
            }
        }
        return sc;
    }

    private static JSObject result(Text t, String script) {
        JSArray lines = new JSArray();
        StringBuilder all = new StringBuilder();
        for (Text.TextBlock b : t.getTextBlocks()) {
            for (Text.Line l : b.getLines()) {
                String x = l.getText().trim();
                if (x.isEmpty()) continue;
                JSObject o = new JSObject();
                o.put("text", x);
                Rect r = l.getBoundingBox();
                o.put("h", r != null ? r.height() : 0);
                o.put("top", r != null ? r.top : 0);
                o.put("left", r != null ? r.left : 0);
                lines.put(o);
                if (all.length() > 0) all.append('\n');
                all.append(x);
            }
        }
        JSObject res = new JSObject();
        res.put("text", all.toString());
        res.put("lines", lines);
        res.put("script", script);
        return res;
    }

    @PluginMethod
    public void recognize(PluginCall call) {
        String path = call.getString("path", "");
        String want = call.getString("script", "auto");
        if (path.isEmpty()) { call.reject("Chưa có ảnh"); return; }
        final InputImage img;
        try { img = InputImage.fromFilePath(getContext(), toUri(path)); }
        catch (Exception e) { call.reject("Không mở được ảnh: " + e.getMessage()); return; }
        final String[] scripts = "auto".equals(want) ? new String[]{"zh", "ja", "ko", "latin"} : new String[]{want};
        final List<TextRecognizer> recs = new ArrayList<>();
        final List<Task<Text>> tasks = new ArrayList<>();
        for (String s : scripts) { TextRecognizer r = recognizer(s); recs.add(r); tasks.add(r.process(img)); }
        Tasks.whenAllComplete(tasks).addOnCompleteListener(done -> {
            Text best = null, latin = null; String bestScript = scripts[0]; double bestScore = -1; Exception err = null;
            for (int i = 0; i < scripts.length; i++) {
                Task<Text> t = tasks.get(i);
                if (!t.isSuccessful()) { err = t.getException(); continue; }
                Text tx = t.getResult();
                if (scripts[i].equals("latin")) latin = tx;
                double sc = score(tx, scripts[i]);
                if (sc > bestScore) { bestScore = sc; best = tx; bestScript = scripts[i]; }
            }
            for (TextRecognizer r : recs) { try { r.close(); } catch (Exception ignored) {} }
            if (best == null) { call.reject("Không đọc được chữ: " + (err != null ? err.getMessage() : "lỗi không rõ")); return; }
            // no Chinese, Japanese or Korean in the best reading: the Latin model reads accents (tiếng Việt, français) better
            if (latin != null && !hasCjk(best.getText()) && latin.getText().trim().length() > 0) { best = latin; bestScript = "latin"; }
            call.resolve(result(best, bestScript));
        });
    }

    /** Whether Google's speech service is installed: the app listens with it when it is (see scripts/patch-plugins.js). */
    @PluginMethod
    public void googleSpeech(PluginCall call) {
        boolean ok = false;
        try {
            ComponentName g = ComponentName.unflattenFromString("com.google.android.googlequicksearchbox/com.google.android.voicesearch.serviceapi.GoogleRecognitionService");
            ok = !getContext().getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE).setComponent(g), 0).isEmpty();
        } catch (Exception ignored) {}
        JSObject o = new JSObject();
        o.put("google", ok);
        call.resolve(o);
    }

    /** Opens the phone's "new contact" screen filled in from a business card. Nothing is saved until the user taps save there. */
    @PluginMethod
    public void addContact(PluginCall call) {
        Intent i = new Intent(ContactsContract.Intents.Insert.ACTION);
        i.setType(ContactsContract.RawContacts.CONTENT_TYPE);
        String name = call.getString("name", ""), company = call.getString("company", ""), title = call.getString("title", "");
        String phone = call.getString("phone", ""), email = call.getString("email", ""), web = call.getString("web", "");
        if (!name.isEmpty()) i.putExtra(ContactsContract.Intents.Insert.NAME, name);
        if (!company.isEmpty()) i.putExtra(ContactsContract.Intents.Insert.COMPANY, company);
        if (!title.isEmpty()) i.putExtra(ContactsContract.Intents.Insert.JOB_TITLE, title);
        if (!phone.isEmpty()) i.putExtra(ContactsContract.Intents.Insert.PHONE, phone);
        if (!email.isEmpty()) i.putExtra(ContactsContract.Intents.Insert.EMAIL, email);
        if (!web.isEmpty()) {
            ArrayList<ContentValues> data = new ArrayList<>();
            ContentValues w = new ContentValues();
            w.put(ContactsContract.Data.MIMETYPE, ContactsContract.CommonDataKinds.Website.CONTENT_ITEM_TYPE);
            w.put(ContactsContract.CommonDataKinds.Website.URL, web);
            data.add(w);
            i.putParcelableArrayListExtra(ContactsContract.Intents.Insert.DATA, data);
        }
        i.putExtra("finishActivityOnSaveCompleted", true);
        try { getActivity().startActivity(i); call.resolve(); }
        catch (ActivityNotFoundException e) { call.reject("Máy không có ứng dụng Danh bạ"); }
    }
}
