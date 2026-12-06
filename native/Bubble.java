package vn.zanh.phiendich;

import android.annotation.SuppressLint;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.ImageView;
import android.widget.Toast;

import com.getcapacitor.JSObject;
import com.google.mlkit.vision.common.InputImage;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;

/**
 * The floating penguin bubble and the translated screen, shared by both ways of seeing the screen: the screen
 * recording (ScreenService, MediaProjection) and the accessibility service (ScreenA11yService, which needs no
 * recording and is not hidden by Xiaomi's pop-up switches). A tap takes a picture of the screen without the bubble,
 * reads its text on the phone (ML Kit) and shows the screen again with each piece of text replaced by its translation
 * (painted by www/screen.html, the same code as the photo translation). Nothing is saved.
 */
class Bubble {
    static final String TAG = ScreenService.TAG;

    /** Where the pictures of the screen come from. */
    interface Source {
        /** The whole screen now (the bubble already taken off), given back on the main thread; null if none. */
        void shot(long after, Got got);
        /** How far the screen now differs from the picture at x,y, cheaply (0 same); -1 cannot tell now, -2 this source has no cheap way. */
        double differs(int x, int y, Bitmap look);
    }
    interface Got { void got(Bitmap b); }

    static volatile Bubble current;

    private final Context ctx;
    private final WindowManager wm;
    private final int type;
    private final Source src;
    private final String how;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final HandlerThread thread;
    private final Handler bg;
    private View bubble;
    private WindowManager.LayoutParams bp;
    private WebView web;
    private WindowManager.LayoutParams op;
    private boolean overlayOn = false, busy = false, on = false;
    private String tl;
    private int[] hole = {0, 0, 0};
    private int run = 0;
    // whether the bubble really shows (some phones take the window and keep it hidden): 1 shows, -1 hidden, 0 not known yet
    private int seen = 0, hidRuns = 0, checks = 0, shots = 0;
    private long touchedAt = 0;
    private boolean toldHidden = false;
    private Bitmap look;
    private final Runnable checker = new Runnable() {
        @Override public void run() {
            if (!on) return;
            try { checkBubble(); } catch (Throwable e) { Log.w(TAG, "check: " + e); }
            main.postDelayed(this, seen == 1 ? 3000 : 1200);
        }
    };

    Bubble(Context ctx, WindowManager wm, int type, Source src, String how, String tl) {
        this.ctx = ctx; this.wm = wm; this.type = type; this.src = src; this.how = how; this.tl = tl;
        thread = new HandlerThread("pd-bubble"); thread.start(); bg = new Handler(thread.getLooper());
    }

    private SharedPreferences prefs() { return ctx.getSharedPreferences("pd_screen", Context.MODE_PRIVATE); }
    private int dp(float v) { return Math.round(v * ctx.getResources().getDisplayMetrics().density); }
    boolean isOn() { return on; }
    void setLang(String code) { tl = code; prefs().edit().putString("tl", code).apply(); }

    /** Puts the bubble up; throws if the phone refuses the window. */
    void start() {
        showBubble();
        prepareWeb();
        on = true;
        current = this;
        prefs().edit().putBoolean("hidden", false).putBoolean("hiddenInApp", false).putBoolean("shown", false).putString("how", how).apply();
        ScreenService.trace(ctx, "đã đặt bong bóng lên màn hình (" + how + "), đang soi xem máy có cho hiện không");
        seen = 0; hidRuns = 0; checks = 0; shots = 0; toldHidden = false;
        main.removeCallbacks(checker);
        main.postDelayed(checker, 900);
    }

    void stop() {
        on = false;
        if (current == this) current = null;
        main.removeCallbacks(checker);
        try { if (overlayOn) wm.removeView(web); } catch (Exception ignored) {}
        overlayOn = false;
        try { if (bubble != null && bubble.getParent() != null) wm.removeView(bubble); } catch (Exception ignored) {}
        bubble = null;
        if (web != null) { try { web.destroy(); } catch (Exception ignored) {} web = null; }
        thread.quitSafely();
    }

    // ---- the bubble ----
    @SuppressLint("ClickableViewAccessibility")
    private void showBubble() {
        if (bubble != null) return;
        DisplayMetrics m = realSize();
        final int W = m.widthPixels, H = m.heightPixels;
        final int size = dp(58), margin = dp(6);
        ImageView v = new ImageView(ctx);
        v.setImageResource(R.mipmap.ic_launcher_round);
        v.setContentDescription("Dịch màn hình");
        if (Build.VERSION.SDK_INT >= 21) v.setElevation(dp(6));
        bp = new WindowManager.LayoutParams(size, size, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        bp.gravity = Gravity.TOP | Gravity.START;
        bp.x = Math.min(prefs().getInt("bx", W - size - margin), W - size);
        bp.y = Math.min(prefs().getInt("by", Math.round(H * 0.32f)), H - size);
        final int slop = ViewConfiguration.get(ctx).getScaledTouchSlop();
        v.setOnTouchListener(new View.OnTouchListener() {
            float sx, sy; int ox, oy; boolean drag;
            @Override public boolean onTouch(View view, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: touchedAt = System.currentTimeMillis(); sx = e.getRawX(); sy = e.getRawY(); ox = bp.x; oy = bp.y; drag = false; view.setAlpha(0.8f); return true;
                    case MotionEvent.ACTION_MOVE:
                        if (!drag && Math.hypot(e.getRawX() - sx, e.getRawY() - sy) > slop) drag = true;
                        if (drag) { bp.x = ox + Math.round(e.getRawX() - sx); bp.y = oy + Math.round(e.getRawY() - sy); wm.updateViewLayout(bubble, bp); }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        touchedAt = System.currentTimeMillis();
                        view.setAlpha(1f);
                        if (!drag && e.getActionMasked() == MotionEvent.ACTION_UP) { translateScreen(); return true; }
                        // stick to the nearer side
                        DisplayMetrics now = realSize();
                        bp.x = bp.x + size / 2 < now.widthPixels / 2 ? margin : now.widthPixels - size - margin;
                        bp.y = Math.max(dp(24), Math.min(now.heightPixels - size - dp(24), bp.y));
                        wm.updateViewLayout(bubble, bp);
                        prefs().edit().putInt("bx", bp.x).putInt("by", bp.y).apply();
                        logBubble();
                        return true;
                }
                return false;
            }
        });
        bubble = v;
        wm.addView(bubble, bp);
        logBubble();
    }

    private DisplayMetrics realSize() {
        DisplayMetrics m = new DisplayMetrics();
        ((DisplayManager) ctx.getSystemService(Context.DISPLAY_SERVICE)).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m);
        return m;
    }

    /** Where the bubble really is on the screen (the test taps it there). */
    private void logBubble() {
        final View v = bubble;
        if (v != null) v.postDelayed(() -> { int[] l = new int[2]; v.getLocationOnScreen(l); Log.i(TAG, "bubble " + (l[0] + v.getWidth() / 2) + " " + (l[1] + v.getHeight() / 2)); }, 300);
    }

    /**
     * Whether the bubble really shows. Some phones accept the window and still keep it hidden (Xiaomi with its own
     * pop-up switches off, any phone whose overlay permission is set to "ignore"), so a picture of the screen is
     * asked: the spot under the bubble is compared with the bubble's own picture.
     */
    private void checkBubble() {
        View v = bubble;
        if (v == null || v.getParent() == null || overlayOn || busy || v.getWidth() == 0) return;
        if (System.currentTimeMillis() - touchedAt < 1500) return;
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) return;   // screen off or locked: nothing shows, that is fine
        KeyguardManager km = (KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
        if (km != null && km.isKeyguardLocked()) return;
        if (look == null || look.getWidth() != v.getWidth() || look.getHeight() != v.getHeight()) {
            look = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
            v.draw(new Canvas(look));
        }
        final int[] l = new int[2]; v.getLocationOnScreen(l);
        double d = src.differs(l[0], l[1], look);
        if (d == -2) {
            // no cheap way (accessibility): one picture now and then, until the answer is known
            if (seen == 1 || shots >= 8) return;
            shots++;
            busy = true;
            src.shot(0, b -> {
                busy = false;
                if (b == null) return;
                double dd = differs(b, l[0], l[1], look);
                b.recycle();
                if (dd >= 0) verdict(dd);
            });
            return;
        }
        if (d < 0) return;
        verdict(d);
    }

    private void verdict(double d) {
        boolean shows = d < 25;   // a shown bubble matches almost exactly (0 on the test phone); a hidden one was 60 and more
        int was = seen;
        if (shows) {
            hidRuns = 0;
            if (seen != 1) {
                seen = 1;
                ScreenService.trace(ctx, was == -1 ? "bong bóng hiện lại" : "bong bóng hiện thật trên màn hình (đã soi ảnh màn hình)");
                SharedPreferences.Editor e = prefs().edit().putBoolean("hidden", false).putBoolean("shown", true);
                if (!MainActivity.visible) e.putBoolean("hiddenOutside", false);
                e.apply();
            }
        } else {
            hidRuns++;
            if (hidRuns >= 4 && seen != -1) {
                seen = -1;
                boolean inApp = MainActivity.visible;
                ScreenService.trace(ctx, "máy đang ẩn bong bóng " + (inApp ? "ngay cả khi mở Phiên Dịch" : "khi ở ngoài Phiên Dịch") + " (lệch " + Math.round(d) + ")");
                SharedPreferences.Editor e = prefs().edit().putBoolean("hidden", true).putBoolean("hiddenInApp", inApp);
                if (!inApp) e.putBoolean("hiddenOutside", true);
                e.apply();
            }
            if (hidRuns >= 6 && !toldHidden) {
                toldHidden = true;
                try { Toast.makeText(ctx, "Máy đang ẩn bong bóng dịch. Mở Phiên Dịch → Công việc để xem cách bật.", Toast.LENGTH_LONG).show(); } catch (Exception ignored) {}
            }
        }
        if (++checks <= 6 || seen != was) Log.i(TAG, "check " + Math.round(d) + (shows ? " shows" : " hidden"));
    }

    /** How far a picture of the screen at the bubble's spot is from the bubble's picture (0 same, -1 cannot tell). */
    static double differs(Bitmap screen, int x0, int y0, Bitmap look) {
        int w = screen.getWidth(), h = screen.getHeight(), size = look.getWidth();
        double sum = 0; int n = 0;
        for (int i = 0; i < 9; i++) for (int j = 0; j < 9; j++) {
            float fx = (i + .5f) / 9f, fy = (j + .5f) / 9f;
            if ((fx - .5f) * (fx - .5f) + (fy - .5f) * (fy - .5f) > .13f) continue;   // inside the round picture only
            int bx = (int) (fx * size), by = (int) (fy * size), sx = x0 + bx, sy = y0 + by;
            if (sx < 0 || sy < 0 || sx >= w || sy >= h || by >= look.getHeight()) continue;
            int c = look.getPixel(bx, by);
            if (Color.alpha(c) < 250) continue;
            int s = screen.getPixel(sx, sy);
            sum += Math.abs(Color.red(s) - Color.red(c)) + Math.abs(Color.green(s) - Color.green(c)) + Math.abs(Color.blue(s) - Color.blue(c));
            n++;
        }
        return n < 8 ? -1 : sum / n / 3;
    }

    // ---- the translated screen: a full-screen web page over everything ----
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void prepareWeb() {
        if (web != null) return;
        web = new WebView(ctx);
        web.setBackgroundColor(Color.TRANSPARENT);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i(TAG, m.message()); return true; }
        });
        web.addJavascriptInterface(new Bridge(), "PDNative");
        web.loadUrl("file:///android_asset/public/screen.html");
        op = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT);
        op.gravity = Gravity.TOP | Gravity.START;
        if (Build.VERSION.SDK_INT >= 28) op.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        if (Build.VERSION.SDK_INT >= 30) op.setFitInsetsTypes(0);
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    private void translateScreen() {
        // the bubble is also the way back: a tap while the translated screen is up puts it away
        if (overlayOn) { hideOverlay(); return; }
        if (busy) return;
        Log.i(TAG, "tap: reading the screen (" + how + ")");
        busy = true;
        final int myRun = ++run;
        // where the bubble was: if a picture still shows it, that spot is left see-through on the translated screen
        int[] l = new int[2]; bubble.getLocationOnScreen(l);
        hole = new int[]{l[0], l[1], bubble.getWidth()};
        // take the bubble off the screen; the pictures after that show the screen without it
        try { wm.removeView(bubble); } catch (Exception ignored) {}
        final long at = System.currentTimeMillis();
        src.shot(at, shot -> {
            if (myRun != run || !on) { if (shot != null) shot.recycle(); return; }
            if (shot == null) { done(); Toast.makeText(ctx, "Chưa chụp được màn hình, thử lại nhé", Toast.LENGTH_SHORT).show(); return; }
            showOverlay();
            // the bubble comes back on top of the translated screen: tap it to put the translation away
            if (bubble.getParent() == null) { try { wm.addView(bubble, bp); } catch (Exception ignored) {} }
            js("PDScreen.reading()");
            final long t0 = System.currentTimeMillis();
            OcrPlugin.readImage(InputImage.fromBitmap(shot, 0), "auto", new OcrPlugin.Done() {
                public void ok(JSObject r) {
                    Log.i(TAG, "read " + r.optJSONArray("lines").length() + " lines (" + r.optString("script") + ") in " + (System.currentTimeMillis() - t0) + " ms");
                    send(shot, r.toString(), myRun);
                }
                public void fail(String m) { Log.w(TAG, "read failed: " + m); send(shot, "{\"lines\":[],\"text\":\"\",\"error\":" + JSONObject.quote(m) + "}", myRun); }
            });
        });
    }

    private void send(final Bitmap shot, final String scan, final int myRun) {
        if (myRun != run || !overlayOn) { shot.recycle(); return; }   // put away before the text was read
        bg.post(() -> {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            shot.compress(Bitmap.CompressFormat.JPEG, 86, out);
            final String img = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            main.post(() -> {
                if (myRun != run || !overlayOn) { shot.recycle(); return; }
                int[] loc = new int[2];
                web.getLocationOnScreen(loc);
                float d = ctx.getResources().getDisplayMetrics().density;
                Log.i(TAG, "show: picture " + img.length() + " chars, window at " + loc[0] + "," + loc[1]);
                web.evaluateJavascript("PDScreen.show(" + JSONObject.quote(img) + "," + scan + "," + JSONObject.quote(tl) + "," + loc[0] + "," + loc[1] + "," + d + ",[" + hole[0] + "," + hole[1] + "," + hole[2] + "]); 'ok'",
                    v -> Log.i(TAG, "show returned " + v));
                shot.recycle();
            });
        });
    }

    private void showOverlay() {
        if (overlayOn) return;
        overlayOn = true;
        js("PDScreen.reset()");
        wm.addView(web, op);
    }

    private void hideOverlay() {
        if (!overlayOn) return;
        overlayOn = false;
        run++;
        Log.i(TAG, "overlay closed");
        js("PDScreen.reset()");
        try { wm.removeView(web); } catch (Exception ignored) {}
        done();
    }

    private void done() {
        busy = false;
        if (bubble != null && bubble.getParent() == null) { try { wm.addView(bubble, bp); logBubble(); } catch (Exception ignored) {} }
    }

    /** Calls from www/screen.html. */
    class Bridge {
        @JavascriptInterface public void close() { main.post(Bubble.this::hideOverlay); }
        @JavascriptInterface public void setLang(String code) { Bubble.this.setLang(code); }
        @JavascriptInterface public void tr(final String id, final String text, final String to) {
            new Thread(() -> {
                String res = null;
                try { res = translate(text, to); } catch (Exception e) { Log.w(TAG, "translate: " + e.getMessage()); }
                final String r = res;
                main.post(() -> js("__trDone(" + JSONObject.quote(id) + "," + (r != null) + "," + JSONObject.quote(r == null ? "" : r) + ")"));
            }).start();
        }
    }

    /** Google Translate (free endpoint, the same the app uses), a second endpoint if the first fails. */
    static String translate(String text, String tl) throws Exception {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=" + URLEncoder.encode(tl, "UTF-8")).openConnection();
            c.setConnectTimeout(10000); c.setReadTimeout(15000);
            c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8");
            try (OutputStream o = c.getOutputStream()) { o.write(("q=" + URLEncoder.encode(text, "UTF-8")).getBytes("UTF-8")); }
            JSONArray a = new JSONArray(read(c)), segs = a.getJSONArray(0);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < segs.length(); i++) { Object t = segs.getJSONArray(i).opt(0); if (t instanceof String) sb.append((String) t); }
            if (sb.length() > 0) return sb.toString();
        } catch (Exception e) { Log.w(TAG, "gtx: " + e.getMessage()); }
        HttpURLConnection c = (HttpURLConnection) new URL("https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=" + URLEncoder.encode(tl, "UTF-8") + "&q=" + URLEncoder.encode(text, "UTF-8")).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(15000);
        String body = read(c);
        Object d = new JSONArray(body).get(0);
        if (d instanceof JSONArray) d = ((JSONArray) d).get(0);
        return (String) d;
    }

    private static String read(HttpURLConnection c) throws Exception {
        if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toString("UTF-8");
        }
    }
}
