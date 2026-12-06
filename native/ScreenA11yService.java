package vn.zanh.phiendich;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.hardware.HardwareBuffer;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;

/**
 * The bubble by accessibility (Android 11 and newer): the person turns on "Bong bóng dịch màn hình" in the phone's
 * Accessibility settings once. Its windows are accessibility overlays, which need no "display over other apps" and
 * which Xiaomi's pop-up switches do not hide, and its pictures of the screen need no recording (no red indicator, no
 * question each time). It reads no text of other apps and listens to nothing: it only takes a picture when the
 * bubble is tapped. The system keeps it running; Bật / Tắt in the app only shows or puts away the bubble.
 */
public class ScreenA11yService extends AccessibilityService implements Bubble.Source {
    static final String TAG = ScreenService.TAG;
    static volatile ScreenA11yService instance;

    private final Handler main = new Handler(Looper.getMainLooper());
    private Bubble bub;

    private SharedPreferences prefs() { return getSharedPreferences("pd_screen", Context.MODE_PRIVATE); }

    /** Whether the person turned the service on in Accessibility settings (it may still be connecting). */
    static boolean enabled(Context c) {
        if (instance != null) return true;
        try {
            String on = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            return on != null && on.contains(c.getPackageName() + "/") && on.contains("ScreenA11yService");
        } catch (Throwable e) { return false; }
    }

    static boolean bubbleOn() { ScreenA11yService s = instance; return s != null && s.bub != null && s.bub.isOn(); }

    @Override protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
        ScreenService.trace(this, "Trợ năng đã kết nối");
        // the bubble comes back by itself after the phone restarts the service (it was on when the app was closed)
        if (prefs().getBoolean("a11yOn", false)) main.post(() -> startBubble(prefs().getString("tl", "vi")));
    }

    /** Shows the bubble; returns an error text or null. */
    String startBubble(String tl) {
        prefs().edit().putBoolean("a11yOn", true).putString("tl", tl).putString("err", "").apply();
        if (bub != null && bub.isOn()) { bub.setLang(tl); return null; }
        if (Build.VERSION.SDK_INT < 30) return "cần Android 11 trở lên";
        try {
            bub = new Bubble(this, (WindowManager) getSystemService(Context.WINDOW_SERVICE), WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, this, "Trợ năng", tl);
            bub.start();
            return null;
        } catch (Throwable e) {
            String m = "không đặt được bong bóng (Trợ năng): " + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            Log.e(TAG, m, e);
            ScreenService.trace(this, "LỖI " + m);
            prefs().edit().putString("err", m).apply();
            if (bub != null) { bub.stop(); bub = null; }
            return m;
        }
    }

    void setLang(String tl) { if (bub != null) bub.setLang(tl); }

    void stopBubble() {
        prefs().edit().putBoolean("a11yOn", false).apply();
        if (bub != null) { bub.stop(); bub = null; }
        ScreenService.trace(this, "đã tắt bong bóng (Trợ năng vẫn bật, chỉ cất bong bóng)");
    }

    // ---- Bubble.Source ----
    @Override public void shot(long after, Bubble.Got got) { shot(got, 2); }

    @android.annotation.TargetApi(30)
    private void shot(final Bubble.Got got, final int tries) {
        if (Build.VERSION.SDK_INT < 30) { got.got(null); return; }
        // a moment for the screen to redraw without the bubble
        main.postDelayed(() -> {
            try {
                takeScreenshot(Display.DEFAULT_DISPLAY, getMainExecutor(), new TakeScreenshotCallback() {
                    @Override public void onSuccess(ScreenshotResult r) {
                        Bitmap out = null;
                        HardwareBuffer hb = r.getHardwareBuffer();
                        try {
                            Bitmap hw = Bitmap.wrapHardwareBuffer(hb, r.getColorSpace());
                            if (hw != null) { out = hw.copy(Bitmap.Config.ARGB_8888, false); hw.recycle(); }
                        } catch (Throwable e) { Log.w(TAG, "screenshot copy: " + e); }
                        try { hb.close(); } catch (Throwable ignored) {}
                        Log.i(TAG, "screenshot " + (out == null ? "none" : out.getWidth() + "x" + out.getHeight()));
                        got.got(out);
                    }
                    @Override public void onFailure(int code) {
                        Log.w(TAG, "screenshot failed: " + code);
                        // too soon after the last one: try again a little later
                        if (tries > 0) main.postDelayed(() -> shot(got, tries - 1), 450);
                        else { ScreenService.trace(ScreenA11yService.this, "LỖI chụp màn hình (Trợ năng), mã " + code); got.got(null); }
                    }
                });
            } catch (Throwable e) { Log.w(TAG, "screenshot: " + e); got.got(null); }
        }, 160);
    }

    @Override public double differs(int x, int y, Bitmap look) { return -2; }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) { }
    @Override public void onInterrupt() { }

    @Override public boolean onUnbind(Intent intent) {
        if (bub != null) { bub.stop(); bub = null; }
        instance = null;
        return super.onUnbind(intent);
    }

    @Override public void onDestroy() {
        if (bub != null) { bub.stop(); bub = null; }
        instance = null;
        super.onDestroy();
    }
}
