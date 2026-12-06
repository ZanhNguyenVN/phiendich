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
        JSObject r = new JSObject();
        r.put("running", ScreenService.running);
        r.put("overlay", canOverlay());
        r.put("tl", getContext().getSharedPreferences("pd_screen", Context.MODE_PRIVATE).getString("tl", "vi"));
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        String tl = call.getString("tl", "vi");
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
        Intent ask = Build.VERSION.SDK_INT >= 34 ? mpm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : mpm.createScreenCaptureIntent();
        startActivityForResult(call, ask, "onCapture");
    }

    @ActivityCallback
    private void onCapture(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            r.put("ok", false); r.put("needs", "capture");
            call.resolve(r);
            return;
        }
        Intent s = new Intent(getContext(), ScreenService.class)
            .putExtra("code", result.getResultCode())
            .putExtra("data", result.getData())
            .putExtra("tl", call.getString("tl", "vi"));
        ContextCompat.startForegroundService(getContext(), s);
        r.put("ok", true);
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ScreenService.running) getContext().startService(new Intent(getContext(), ScreenService.class).setAction(ScreenService.ACTION_STOP));
        call.resolve();
    }
}
