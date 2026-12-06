package vn.zanh.phiendich;

import android.app.Activity;
import android.app.AppOpsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.lang.reflect.Method;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Turns the screen translation bubble on and off (Công việc → Dịch màn hình). */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {

    private String overlayNote = "";
    private int opsMode = -1;

    private SharedPreferences prefs() { return getContext().getSharedPreferences("pd_screen", Context.MODE_PRIVATE); }

    static boolean isXiaomi() {
        String m = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT);
        return m.contains("xiaomi") || m.contains("redmi") || m.contains("poco");
    }

    private static String modeName(int m) {
        switch (m) {
            case AppOpsManager.MODE_ALLOWED: return "cho phép";
            case AppOpsManager.MODE_IGNORED: return "bỏ qua (máy giấu cửa sổ)";
            case AppOpsManager.MODE_ERRORED: return "chặn";
            case AppOpsManager.MODE_DEFAULT: return "mặc định";
            case 4: return "chỉ khi mở app";
            case -1: return "không đọc được";
            default: return "mã " + m;
        }
    }

    /** The overlay permission as the app-ops record keeps it (allowed, ignored = window taken but hidden, ...), -1 unknown. */
    private int overlayMode() {
        try {
            AppOpsManager ao = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            return Build.VERSION.SDK_INT >= 29
                ? ao.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, Process.myUid(), getContext().getPackageName())
                : ao.checkOpNoThrow(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, Process.myUid(), getContext().getPackageName());
        } catch (Throwable e) { return -1; }
    }

    /** Xiaomi's own switch "Display pop-up windows while running in the background" (app-ops 10021); -1 if not a Xiaomi or unknown. */
    private int popupMode() {
        if (!isXiaomi()) return -1;
        try {
            AppOpsManager ao = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            Method m = AppOpsManager.class.getMethod("checkOpNoThrow", int.class, int.class, String.class);
            return (Integer) m.invoke(ao, 10021, Process.myUid(), getContext().getPackageName());
        } catch (Throwable e) { return -1; }
    }

    /**
     * Whether the bubble may be drawn over other apps for sure (system answer or app-ops "allowed"). Some phones (seen on
     * Xiaomi HyperOS) answer "no" although the switch looks on; the service then checks with the screen mirror whether
     * the bubble really shows, and says so.
     */
    private boolean canOverlay() {
        if (Build.VERSION.SDK_INT < 23) { overlayNote = ""; return true; }
        boolean settings = false;
        try { settings = Settings.canDrawOverlays(getContext()); } catch (Throwable ignored) {}
        opsMode = overlayMode();
        overlayNote = "quyền vẽ: hệ thống " + (settings ? "có" : "chưa") + ", app-ops " + modeName(opsMode);
        if (isXiaomi()) overlayNote += ", Xiaomi \"bật lên khi chạy nền\" " + modeName(popupMode());
        return settings || opsMode == AppOpsManager.MODE_ALLOWED;
    }

    private boolean tryWindow() {
        final boolean[] ok = {false};
        final CountDownLatch done = new CountDownLatch(1);
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
                View v = new View(getContext());
                WindowManager.LayoutParams lp = new WindowManager.LayoutParams(1, 1,
                    Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
                lp.alpha = 0f;
                wm.addView(v, lp);
                wm.removeView(v);
                ok[0] = true;
            } catch (Throwable ignored) {}
            done.countDown();
        });
        try { done.await(1500, TimeUnit.MILLISECONDS); } catch (InterruptedException ignored) {}
        return ok[0];
    }

    /** Xiaomi's own permission page for Phiên Dịch (Other permissions: pop-up windows, lock screen...). */
    private boolean openMiuiPermissions() {
        if (!isXiaomi()) return false;
        String pkg = getContext().getPackageName();
        for (String cls : new String[]{"com.miui.permcenter.permissions.PermissionsEditorActivity", "com.miui.permcenter.permissions.AppPermissionsEditorActivity"}) {
            try {
                getContext().startActivity(new Intent("miui.intent.action.APP_PERM_EDITOR").setClassName("com.miui.securitycenter", cls)
                    .putExtra("extra_pkgname", pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return true;
            } catch (Throwable ignored) {}
        }
        return false;
    }

    /** The phone's page where the overlay switch is: Android's own page for Phiên Dịch. */
    private void openOverlaySettings() {
        String pkg = getContext().getPackageName();
        try { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Throwable e) { if (!openMiuiPermissions()) getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
    }

    private boolean batteryFree() {
        if (Build.VERSION.SDK_INT < 23) return true;
        try { return ((PowerManager) getContext().getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(getContext().getPackageName()); }
        catch (Throwable e) { return false; }
    }

    /** Asks the system to leave Phiên Dịch out of battery saving (one tap "Allow"); if it already is, the app's own page. */
    private String keepAliveInner(boolean thenPage) {
        String pkg = getContext().getPackageName();
        if (!batteryFree()) {
            try {
                getContext().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return "asked";
            } catch (Throwable ignored) {}
        }
        if (!thenPage) return "free";
        if (isXiaomi()) {
            try {
                getContext().startActivity(new Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return "autostart";
            } catch (Throwable ignored) {}
        }
        getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        return "page";
    }

    @PluginMethod
    public void keepAlive(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("did", keepAliveInner(true)); call.resolve(r); } catch (Throwable e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void status(PluginCall call) {
        SharedPreferences p = prefs();
        JSObject r = new JSObject();
        r.put("running", ScreenService.running || ScreenA11yService.bubbleOn());
        r.put("rec", ScreenService.running);
        r.put("a11y", ScreenA11yService.enabled(getContext()));
        r.put("a11yOn", ScreenA11yService.bubbleOn());
        r.put("a11yOk", Build.VERSION.SDK_INT >= 30);
        r.put("how", p.getString("how", ""));
        r.put("overlay", canOverlay());
        r.put("checks", overlayNote);
        int pop = popupMode();
        r.put("popup", pop == -1 ? "" : pop == AppOpsManager.MODE_ALLOWED ? "yes" : "no");
        r.put("xiaomi", isXiaomi());
        r.put("hidden", p.getBoolean("hidden", false));
        r.put("shown", p.getBoolean("shown", false));
        r.put("hiddenInApp", p.getBoolean("hiddenInApp", false));
        r.put("hiddenOutside", p.getBoolean("hiddenOutside", false));
        r.put("battery", batteryFree());
        r.put("tl", p.getString("tl", "vi"));
        r.put("err", p.getString("err", ""));
        r.put("trace", p.getString("trace", ""));
        r.put("phone", Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        call.resolve(r);
    }

    /** The app's own page in the phone's settings (permissions such as Floating window on vivo / iQOO). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        // Xiaomi keeps "Display pop-up windows while running in the background" and the other extra switches on its own page
        if (openMiuiPermissions()) { call.resolve(); return; }
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void start(PluginCall call) {
        try { startInner(call); }
        catch (Throwable e) { ScreenService.trace(getContext(), "LỖI khi bật: " + e.getMessage()); call.reject("Lỗi khi bật: " + e.getMessage()); }
    }

    private void startInner(PluginCall call) {
        String tl = call.getString("tl", "vi");
        SharedPreferences p = prefs();
        JSObject r = new JSObject();
        p.edit().putString("tl", tl).apply();
        String mode = call.getString("mode", "auto");
        // already on: only the language changes
        ScreenA11yService a = ScreenA11yService.instance;
        if (ScreenA11yService.bubbleOn() && a != null) { a.setLang(tl); r.put("ok", true); r.put("running", true); call.resolve(r); return; }
        if (ScreenService.running) {
            Intent s = new Intent(getContext(), ScreenService.class).setAction(ScreenService.ACTION_LANG).putExtra("tl", tl);
            getContext().startService(s);
            r.put("ok", true); r.put("running", true);
            call.resolve(r);
            return;
        }
        // Android 11 and newer: the accessibility way first (no recording, not hidden by Xiaomi's pop-up switches)
        if (Build.VERSION.SDK_INT >= 30 && !"rec".equals(mode)) {
            if (a != null) {
                ScreenService.trace(getContext(), "bấm bật (Trợ năng)");
                // windows and the web page are made on the main thread (plugin calls run on a background thread)
                new Handler(Looper.getMainLooper()).post(() -> {
                    String err = a.startBubble(tl);
                    JSObject rr = new JSObject();
                    rr.put("ok", err == null); rr.put("how", "a11y");
                    if (err != null) rr.put("err", err);
                    call.resolve(rr);
                });
                return;
            }
            // not turned on yet: remember the wish; the bubble comes up by itself as soon as it is turned on
            p.edit().putBoolean("a11yOn", true).apply();
            ScreenService.trace(getContext(), "bấm bật; Trợ năng chưa bật, mở trang Trợ năng");
            openA11ySettings();
            r.put("ok", false); r.put("needs", "a11y");
            call.resolve(r);
            return;
        }
        p.edit().putBoolean("a11yOn", false).apply();
        long now = System.currentTimeMillis();
        boolean sure = canOverlay();
        int pop = popupMode();
        ScreenService.trace(getContext(), "bấm bật; " + overlayNote);
        // a page is opened once; a second tap within 3 minutes goes ahead anyway, and the service then sees for itself
        // whether the bubble shows (some phones answer "no" although the switch is on)
        if (!sure && now - p.getLong("sentOverlayAt", 0) > 180000 && (opsMode == AppOpsManager.MODE_IGNORED || opsMode == AppOpsManager.MODE_ERRORED || !tryWindow())) {
            p.edit().putLong("sentOverlayAt", now).apply();
            openOverlaySettings();
            r.put("ok", false); r.put("needs", "overlay");
            call.resolve(r);
            return;
        }
        // (asked once; again only after the bubble was seen hidden outside the app)
        if (pop != -1 && pop != AppOpsManager.MODE_ALLOWED && now - p.getLong("sentPopupAt", 0) > 180000
                && (p.getLong("sentPopupAt", 0) == 0 || p.getBoolean("hiddenOutside", false))) {
            // Xiaomi: "Display pop-up windows while running in the background" off hides the bubble outside the app
            p.edit().putLong("sentPopupAt", now).apply();
            openMiuiPermissions();
            r.put("ok", false); r.put("needs", "popup");
            call.resolve(r);
            return;
        }
        // the system asks once each time: allow Phiên Dịch to see the screen (the whole screen, not one app)
        MediaProjectionManager mpm = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        Intent ask;
        try { ask = Build.VERSION.SDK_INT >= 34 ? mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : mpm.createScreenCaptureIntent(); }
        catch (Throwable e) { ask = mpm.createScreenCaptureIntent(); }
        ScreenService.trace(getContext(), "hỏi quyền ghi màn hình");
        startActivityForResult(call, ask, "onCapture");
    }

    @ActivityCallback
    private void onCapture(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        ScreenService.trace(getContext(), "trả lời hỏi ghi màn hình: " + (result.getResultCode() == Activity.RESULT_OK ? "cho phép" : "không cho phép (" + result.getResultCode() + ")"));
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            r.put("ok", false); r.put("needs", "capture");
            call.resolve(r);
            return;
        }
        Intent s = new Intent(getContext(), ScreenService.class)
            .putExtra("code", result.getResultCode())
            .putExtra("data", result.getData())
            .putExtra("tl", call.getString("tl", "vi"));
        try { ContextCompat.startForegroundService(getContext(), s); }
        catch (Throwable e) { ScreenService.trace(getContext(), "LỖI chạy nền: " + e.getMessage()); r.put("ok", false); r.put("err", e.getMessage()); call.resolve(r); return; }
        // once: ask to be left out of battery saving, so the bubble stays when leaving the app or a game
        SharedPreferences p = prefs();
        if (!p.getBoolean("askedBattery", false) && !batteryFree()) {
            p.edit().putBoolean("askedBattery", true).apply();
            new Handler(Looper.getMainLooper()).postDelayed(() -> { try { keepAliveInner(false); } catch (Throwable ignored) {} }, 1200);
        }
        r.put("ok", true);
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        prefs().edit().putBoolean("a11yOn", false).apply();
        ScreenA11yService a = ScreenA11yService.instance;
        if (a != null) new Handler(Looper.getMainLooper()).post(a::stopBubble);
        if (ScreenService.running) getContext().startService(new Intent(getContext(), ScreenService.class).setAction(ScreenService.ACTION_STOP));
        call.resolve();
    }

    /** Accessibility settings, at Phiên Dịch's own entry where the phone allows it. */
    private void openA11ySettings() {
        String comp = new ComponentName(getContext(), ScreenA11yService.class).flattenToString();
        try {
            Intent d = new Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS").putExtra("android.intent.extra.COMPONENT_NAME", comp).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (d.resolveActivity(getContext().getPackageManager()) != null) { getContext().startActivity(d); return; }
        } catch (Throwable ignored) {}
        getContext().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @PluginMethod
    public void openA11y(PluginCall call) {
        try { openA11ySettings(); call.resolve(); } catch (Throwable e) { call.reject(e.getMessage()); }
    }

    /** Android's own page of the app (its menu has "Allow restricted settings", needed for apps installed from a file). */
    @PluginMethod
    public void openAppInfo(PluginCall call) {
        try {
            getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Throwable e) { call.reject(e.getMessage()); }
    }
}
