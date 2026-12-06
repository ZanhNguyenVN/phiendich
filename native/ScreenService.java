package vn.zanh.phiendich;

import android.annotation.SuppressLint;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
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
import java.nio.ByteBuffer;

/**
 * Screen translation bubble. Runs in the background as a foreground service: a round penguin bubble floats over other
 * apps; a tap captures the screen (MediaProjection, which the person allowed when turning the bubble on), reads its
 * text on the phone (ML Kit) and shows the screen again full size with each piece of text replaced by its translation
 * (painted by www/screen.html with the same code as the photo translation). Nothing is saved.
 */
public class ScreenService extends Service {
    static final String TAG = "PD-SCREEN";
    static final String ACTION_STOP = "vn.zanh.phiendich.SCREEN_STOP";
    static final String ACTION_LANG = "vn.zanh.phiendich.SCREEN_LANG";
    static final String CHANNEL = "pd_screen";
    static volatile boolean running = false;

    private final Handler main = new Handler(Looper.getMainLooper());
    private HandlerThread thread;
    private Handler bg;
    private WindowManager wm;
    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private final Object lock = new Object();
    private Image last;
    private long lastAt = 0;
    private int W, H, dpi;
    private View bubble;
    private WindowManager.LayoutParams bp;
    private WebView web;
    private WindowManager.LayoutParams op;
    private boolean overlayOn = false, busy = false;
    private String tl = "vi";
    private int[] hole = {0, 0, 0};
    private int run = 0;
    // whether the bubble really shows (some phones take the window and keep it hidden): 1 shows, -1 hidden, 0 not known yet
    private int seen = 0, hidRuns = 0, checks = 0;
    private long touchedAt = 0;
    private boolean toldHidden = false;
    private Bitmap look;
    private final Runnable checker = new Runnable() {
        @Override public void run() {
            if (!running) return;
            try { checkBubble(); } catch (Throwable e) { Log.w(TAG, "check: " + e); }
            main.postDelayed(this, seen == 1 ? 3000 : 1200);
        }
    };

    @Override public IBinder onBind(Intent i) { return null; }

    /** Notes one step (or a failure) of the bubble, for the line the app shows under the button. */
    static void trace(Context c, String step) {
        Log.i(TAG, "step: " + step);
        SharedPreferences p = c.getSharedPreferences("pd_screen", Context.MODE_PRIVATE);
        String t = p.getString("trace", "");
        String line = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(new java.util.Date()) + " " + step;
        String all = t.isEmpty() ? line : t + "\n" + line;
        String[] ls = all.split("\n");
        if (ls.length > 8) all = android.text.TextUtils.join("\n", java.util.Arrays.copyOfRange(ls, ls.length - 8, ls.length));
        p.edit().putString("trace", all).apply();
    }

    private void fail(String what, Throwable e) {
        String m = what + ": " + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
        Log.e(TAG, m, e);
        trace(this, "LỖI " + m);
        prefs().edit().putString("err", m).apply();
        try { Toast.makeText(this, "Bong bóng dịch: " + m, Toast.LENGTH_LONG).show(); } catch (Exception ignored) {}
        stopAll(); stopSelf();
    }

    private SharedPreferences prefs() { return getSharedPreferences("pd_screen", Context.MODE_PRIVATE); }
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private static int overlayType() { return Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) { stopAll(); stopSelf(); return START_NOT_STICKY; }
        if (intent != null && intent.hasExtra("tl")) { tl = intent.getStringExtra("tl"); prefs().edit().putString("tl", tl).apply(); }
        else tl = prefs().getString("tl", "vi");
        if (ACTION_LANG.equals(action)) return START_NOT_STICKY;
        trace(this, "dịch vụ bắt đầu");
        prefs().edit().putString("err", "").apply();
        try { startInForeground(); }
        catch (Throwable e) { fail("không chạy nền được", e); return START_NOT_STICKY; }
        if (projection == null && intent != null && intent.hasExtra("data")) {
            try {
                MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
                Intent data = intent.getParcelableExtra("data");
                projection = mpm.getMediaProjection(intent.getIntExtra("code", 0), data);
                if (projection == null) throw new IllegalStateException("máy không cho chụp màn hình");
                projection.registerCallback(new MediaProjection.Callback() {
                    @Override public void onStop() { main.post(() -> { trace(ScreenService.this, "máy đã dừng chụp màn hình"); stopAll(); stopSelf(); }); }
                }, main);
                setupCapture();
                trace(this, "đã có quyền chụp màn hình " + W + "x" + H);
            } catch (Throwable e) { fail("không chụp được màn hình", e); return START_NOT_STICKY; }
        }
        if (projection == null) { fail("thiếu quyền chụp màn hình", new IllegalStateException("chưa bấm Bắt đầu")); return START_NOT_STICKY; }
        try { showBubble(); }
        catch (Throwable e) { fail("máy chặn cửa sổ nổi (bật quyền Cửa sổ nổi / Hiển thị trên ứng dụng khác)", e); return START_NOT_STICKY; }
        try { prepareWeb(); }
        catch (Throwable e) { fail("không tạo được màn hình dịch", e); return START_NOT_STICKY; }
        running = true;
        prefs().edit().putBoolean("hidden", false).putBoolean("hiddenInApp", false).putBoolean("shown", false).apply();
        trace(this, "đã đặt bong bóng lên màn hình, đang soi xem máy có cho hiện không");
        seen = 0; hidRuns = 0; checks = 0; toldHidden = false;
        main.removeCallbacks(checker);
        main.postDelayed(checker, 900);
        return START_NOT_STICKY;
    }

    private void startInForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Bong bóng dịch màn hình đang bật");
            nm.createNotificationChannel(ch);
        }
        int pf = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent stop = new Intent(this, ScreenService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, pf | PendingIntent.FLAG_UPDATE_CURRENT);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent openPi = PendingIntent.getActivity(this, 2, open, pf | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_pd_bubble)
            .setContentTitle("Bong bóng dịch màn hình đang bật")
            .setContentText("Chạm chú chim cánh cụt để dịch cả màn hình")
            .setOngoing(true)
            .setContentIntent(openPi)
            .addAction(new Notification.Action.Builder(null, "Tắt", stopPi).build());
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(7, n);
    }

    // ---- capture: a mirror of the screen into an image reader, paused while nobody asks for a frame ----
    @SuppressWarnings("deprecation")
    private void screenSize() {
        // the whole display in real pixels, the current way round (a service has no window of its own to measure)
        DisplayMetrics m = new DisplayMetrics();
        ((DisplayManager) getSystemService(Context.DISPLAY_SERVICE)).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m);
        W = m.widthPixels; H = m.heightPixels;
        dpi = m.densityDpi;
    }

    private ImageReader newReader() {
        ImageReader r = ImageReader.newInstance(W, H, PixelFormat.RGBA_8888, 3);
        r.setOnImageAvailableListener(rd -> {
            Image i = null;
            try { i = rd.acquireLatestImage(); } catch (Exception ignored) {}
            if (i == null) return;
            synchronized (lock) { if (last != null) last.close(); last = i; lastAt = System.currentTimeMillis(); }
        }, bg);
        return r;
    }

    private void setupCapture() {
        wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        thread = new HandlerThread("pd-screen"); thread.start(); bg = new Handler(thread.getLooper());
        screenSize();
        reader = newReader();
        // the mirror runs the whole time the bubble is on: a still screen sends no new frames, so the last one is the screen now
        display = projection.createVirtualDisplay("pd-screen", W, H, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, bg);
    }

    /** Keeps the mirror at the screen's current size, in case it turned. Runs on the background thread. */
    private void resume() {
        int oldW = W, oldH = H;
        screenSize();
        if (W != oldW || H != oldH) {
            ImageReader old = reader;
            reader = newReader();
            display.resize(W, H, dpi);
            display.setSurface(reader.getSurface());
            synchronized (lock) { if (last != null) { last.close(); last = null; } }
            old.close();
        }
    }

    /** The newest frame after the bubble was taken off the screen (removing it changes the screen, so frames come). */
    private Bitmap grab(long after) {
        long end = System.currentTimeMillis() + 1200;
        boolean fresh = false;
        try {
            while (System.currentTimeMillis() < end) {
                synchronized (lock) { if (last != null && lastAt > after + 20) { fresh = true; break; } }
                Thread.sleep(25);
            }
            Thread.sleep(150);   // the first frame may still be mid-change: take the newest one a moment later
        } catch (InterruptedException ignored) {}
        Bitmap out = null;
        synchronized (lock) {
            if (last != null) {
                Image.Plane p = last.getPlanes()[0];
                ByteBuffer buf = p.getBuffer();
                int ps = p.getPixelStride(), rs = p.getRowStride(), w = last.getWidth(), h = last.getHeight();
                Bitmap full = Bitmap.createBitmap(rs / ps, h, Bitmap.Config.ARGB_8888);
                buf.rewind();
                full.copyPixelsFromBuffer(buf);
                out = Bitmap.createBitmap(full, 0, 0, w, h);
                if (out != full) full.recycle();
            }
        }
        Log.i(TAG, "frame " + (out == null ? "none" : out.getWidth() + "x" + out.getHeight() + (fresh ? "" : " (older)")));
        return out;
    }

    // ---- the bubble ----
    @SuppressLint("ClickableViewAccessibility")
    private void showBubble() {
        if (bubble != null) return;
        int size = dp(58), margin = dp(6);
        ImageView v = new ImageView(this);
        v.setImageResource(R.mipmap.ic_launcher_round);
        v.setContentDescription("Dịch màn hình");
        if (Build.VERSION.SDK_INT >= 21) v.setElevation(dp(6));
        bp = new WindowManager.LayoutParams(size, size, overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        bp.gravity = Gravity.TOP | Gravity.START;
        bp.x = prefs().getInt("bx", W - size - margin);
        bp.y = prefs().getInt("by", Math.round(H * 0.32f));
        final int slop = ViewConfiguration.get(this).getScaledTouchSlop();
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
                        bp.x = bp.x + size / 2 < W / 2 ? margin : W - size - margin;
                        bp.y = Math.max(dp(24), Math.min(H - size - dp(24), bp.y));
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

    /**
     * Whether the bubble really shows. Some phones accept the window and still keep it hidden (Xiaomi with its own
     * pop-up switches off, any phone whose overlay permission is set to "ignore"), so the screen mirror is asked: the
     * spot under the bubble is compared with the bubble's own picture.
     */
    private void checkBubble() {
        View v = bubble;
        if (v == null || v.getParent() == null || overlayOn || busy || v.getWidth() == 0) return;
        if (System.currentTimeMillis() - touchedAt < 1500) return;
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) return;   // screen off or locked: nothing shows, that is fine
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km != null && km.isKeyguardLocked()) return;
        if (look == null || look.getWidth() != v.getWidth() || look.getHeight() != v.getHeight()) {
            look = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
            v.draw(new Canvas(look));
        }
        int[] l = new int[2]; v.getLocationOnScreen(l);
        double d = differs(l[0], l[1]);
        if (d < 0) return;
        boolean shows = d < 25;   // a shown bubble matches almost exactly (0 on the test phone); a hidden one was 60 and more
        int was = seen;
        if (shows) {
            hidRuns = 0;
            if (seen != 1) {
                seen = 1;
                trace(this, was == -1 ? "bong bóng hiện lại" : "bong bóng hiện thật trên màn hình (đã soi ảnh màn hình)");
                SharedPreferences.Editor e = prefs().edit().putBoolean("hidden", false).putBoolean("shown", true);
                if (!MainActivity.visible) e.putBoolean("hiddenOutside", false);
                e.apply();
            }
        } else {
            hidRuns++;
            if (hidRuns >= 4 && seen != -1) {
                seen = -1;
                boolean inApp = MainActivity.visible;
                trace(this, "máy đang ẩn bong bóng " + (inApp ? "ngay cả khi mở Phiên Dịch" : "khi ở ngoài Phiên Dịch") + " (lệch " + Math.round(d) + ")");
                SharedPreferences.Editor e = prefs().edit().putBoolean("hidden", true).putBoolean("hiddenInApp", inApp);
                if (!inApp) e.putBoolean("hiddenOutside", true);
                e.apply();
            }
            if (hidRuns >= 6 && !toldHidden) {
                toldHidden = true;
                try { Toast.makeText(this, "Máy đang ẩn bong bóng dịch. Mở Phiên Dịch → Công việc để xem cách bật.", Toast.LENGTH_LONG).show(); } catch (Exception ignored) {}
            }
        }
        if (++checks <= 6 || seen != was) Log.i(TAG, "check " + Math.round(d) + (shows ? " shows" : " hidden"));
    }

    /** How far the newest frame at the bubble's spot is from the bubble's picture (0 same, -1 cannot tell). */
    private double differs(int x0, int y0) {
        DisplayMetrics m = new DisplayMetrics();
        ((DisplayManager) getSystemService(Context.DISPLAY_SERVICE)).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m);
        int size = look.getWidth();
        synchronized (lock) {
            if (last == null) return -1;
            int w = last.getWidth(), h = last.getHeight();
            if (w != m.widthPixels || h != m.heightPixels) return -1;   // the screen turned: the mirror catches up at the next tap
            Image.Plane p = last.getPlanes()[0];
            ByteBuffer buf = p.getBuffer();
            int ps = p.getPixelStride(), rs = p.getRowStride();
            double sum = 0; int n = 0;
            for (int i = 0; i < 9; i++) for (int j = 0; j < 9; j++) {
                float fx = (i + .5f) / 9f, fy = (j + .5f) / 9f;
                if ((fx - .5f) * (fx - .5f) + (fy - .5f) * (fy - .5f) > .13f) continue;   // inside the round picture only
                int bx = (int) (fx * size), by = (int) (fy * size), sx = x0 + bx, sy = y0 + by;
                if (sx < 0 || sy < 0 || sx >= w || sy >= h || by >= look.getHeight()) continue;
                int c = look.getPixel(bx, by);
                if (Color.alpha(c) < 250) continue;
                int o = sy * rs + sx * ps;
                sum += Math.abs((buf.get(o) & 255) - Color.red(c)) + Math.abs((buf.get(o + 1) & 255) - Color.green(c)) + Math.abs((buf.get(o + 2) & 255) - Color.blue(c));
                n++;
            }
            return n < 8 ? -1 : sum / n / 3;
        }
    }

    /** Where the bubble really is on the screen (the test taps it there). */
    private void logBubble() {
        final View v = bubble;
        if (v != null) v.postDelayed(() -> { int[] l = new int[2]; v.getLocationOnScreen(l); Log.i(TAG, "bubble " + (l[0] + v.getWidth() / 2) + " " + (l[1] + v.getHeight() / 2)); }, 300);
    }

    // ---- the translated screen: a full-screen web page over everything ----
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void prepareWeb() {
        if (web != null) return;
        web = new WebView(this);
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
        op = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, overlayType(),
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
        Log.i(TAG, "tap: reading the screen");
        busy = true;
        final int myRun = ++run;
        // where the bubble was: if a frame still shows it, that spot is left see-through on the translated screen
        int[] l = new int[2]; bubble.getLocationOnScreen(l);
        hole = new int[]{l[0], l[1], bubble.getWidth()};
        // take the bubble off the screen; the frames after that show the screen without it
        try { wm.removeView(bubble); } catch (Exception ignored) {}
        final long at = System.currentTimeMillis();
        bg.post(() -> { resume(); capture(at, myRun); });
    }

    private void capture(long at, final int myRun) {
        {
            final Bitmap shot = grab(at);
            main.post(() -> {
                if (myRun != run) return;
                if (shot == null) { done(); Toast.makeText(this, "Chưa chụp được màn hình, thử lại nhé", Toast.LENGTH_SHORT).show(); return; }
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
                float d = getResources().getDisplayMetrics().density;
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
        @JavascriptInterface public void close() { main.post(ScreenService.this::hideOverlay); }
        @JavascriptInterface public void setLang(String code) { tl = code; prefs().edit().putString("tl", code).apply(); }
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

    private void stopAll() {
        running = false;
        main.removeCallbacks(checker);
        try { if (overlayOn) wm.removeView(web); } catch (Exception ignored) {}
        overlayOn = false;
        try { if (bubble != null && bubble.getParent() != null) wm.removeView(bubble); } catch (Exception ignored) {}
        bubble = null;
        if (web != null) { try { web.destroy(); } catch (Exception ignored) {} web = null; }
        if (display != null) { display.release(); display = null; }
        synchronized (lock) { if (last != null) { last.close(); last = null; } }
        if (reader != null) { reader.close(); reader = null; }
        if (projection != null) { try { projection.stop(); } catch (Exception ignored) {} projection = null; }
        if (thread != null) { thread.quitSafely(); thread = null; }
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
    }

    @Override public void onDestroy() { stopAll(); super.onDestroy(); }
}
