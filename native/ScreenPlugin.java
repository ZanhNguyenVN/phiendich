package vn.zanh.phiendich;

import android.app.Activity;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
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

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Turns the screen translation bubble on and off (Công việc → Dịch màn hình). */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {

    private String overlayNote = "";

    /**
     * Whether the bubble may be drawn over other apps. Some phones (seen on Xiaomi HyperOS) answer "no" from
     * Settings.canDrawOverlays although the switch is on, so the app-ops record is asked too, and as a last check a
     * 1-pixel invisible window is put up and taken down again: if that works, the bubble will work.
     */
    private boolean canOverlay() {
        if (Build.VERSION.SDK_INT < 23) return true;
        boolean settings = false, ops = false, window = false;
        try { settings = Settings.canDrawOverlays(getContext()); } catch (Throwable ignored) {}
        if (!settings) {
            try {
                AppOpsManager ao = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
                int mode = Build.VERSION.SDK_INT >= 29
                    ? ao.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, Process.myUid(), getContext().getPackageName())
                    : ao.checkOpNoThrow(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, Process.myUid(), getContext().getPackageName());
                ops = mode == AppOpsManager.MODE_ALLOWED;
            } catch (Throwable ignored) {}
        }
        if (!settings && !ops) window = tryWindow();
        overlayNote = "kiểm tra quyền vẽ: hệ thống " + (settings ? "có" : "chưa") + (settings ? "" : ", app-ops " + (ops ? "có" : "chưa") + (ops ? "" : ", thử cửa sổ " + (window ? "được" : "không được")));
        return settings || ops || window;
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

    /** The phone's page where the overlay switch is: Xiaomi's own permission page if there is one, else Android's. */
    private void openOverlaySettings() {
        String pkg = getContext().getPackageName();
        if (Build.MANUFACTURER.toLowerCase().contains("xiaomi")) {
            try {
                Intent mi = new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(mi);
                return;
            } catch (Throwable ignored) {}
        }
        try { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Throwable e) { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
    }

    @PluginMethod
    public void status(PluginCall call) {
        android.content.SharedPreferences p = getContext().getSharedPreferences("pd_screen", Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        r.put("running", ScreenService.running);
        r.put("overlay", canOverlay());
        r.put("tl", p.getString("tl", "vi"));
        r.put("err", p.getString("err", ""));
        r.put("trace", p.getString("trace", ""));
        r.put("phone", Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        call.resolve(r);
    }

    /** The app's own page in the phone's settings (permissions such as Floating window on vivo / iQOO). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        if (Build.MANUFACTURER.toLowerCase().contains("xiaomi")) {
            // Xiaomi keeps "Display pop-up windows" and the other extra switches on its own page
            try {
                getContext().startActivity(new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", getContext().getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                call.resolve();
                return;
            } catch (Throwable ignored) {}
        }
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
        boolean can = canOverlay();
        ScreenService.trace(getContext(), "bấm bật; " + overlayNote);
        getContext().getSharedPreferences("pd_screen", Context.MODE_PRIVATE).edit().putString("tl", tl).apply();
        JSObject r = new JSObject();
        if (!can) {
            // the person turns on "Display over other apps" for Phiên Dịch, then taps the button again
            openOverlaySettings();
            r.put("ok", false); r.put("needs", "overlay");
            call.resolve(r);
            return;
        }
        if (ScreenService.running) {
            Intent s = new Intent(getContext(), ScreenService.class).setAction(ScreenService.ACTION_LANG).putExtra("tl", tl);
            getContext().startService(s);
            r.put("ok", true); r.put("running", true);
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
        r.put("ok", true);
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ScreenService.running) getContext().startService(new Intent(getContext(), ScreenService.class).setAction(ScreenService.ACTION_STOP));
        call.resolve();
    }
}
