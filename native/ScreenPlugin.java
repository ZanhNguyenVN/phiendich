package vn.zanh.phiendich;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Turns the screen translation bubble on and off (Công việc → Dịch màn hình). */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {

    private boolean canOverlay() { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(getContext()); }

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
        ScreenService.trace(getContext(), "bấm bật, quyền hiển thị trên app khác: " + (canOverlay() ? "có" : "chưa"));
        getContext().getSharedPreferences("pd_screen", Context.MODE_PRIVATE).edit().putString("tl", tl).apply();
        JSObject r = new JSObject();
        if (!canOverlay()) {
            // the person turns on "Display over other apps" for Phiên Dịch, then taps the button again
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(i); } catch (Exception e) { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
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
