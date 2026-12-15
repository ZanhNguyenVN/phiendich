package vn.zanh.phiendich;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * Keeps "Dịch video" running when the screen is off or another app is open: a notification with the progress, and the
 * processor kept awake. The work itself runs in VideoSubPlugin; this service only holds the app in the foreground.
 */
public class VideoSubService extends Service {
    static final String CHANNEL = "vsub", DONE_CHANNEL = "vsub-done";
    static final int ID = 7101, DONE_ID = 7102;
    static VideoSubService inst;
    private PowerManager.WakeLock lock;
    private long lastUpdate = 0;

    /** Starts it; mic is true while the phone's recognizer listens (Android asks for that kind of service then). */
    static void start(Context c, String text, boolean mic) {
        try {
            Intent i = new Intent(c, VideoSubService.class).putExtra("text", text).putExtra("mic", mic);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception ignored) { }   // the work still runs while the app is open
    }

    static void update(String text, int pct) { VideoSubService s = inst; if (s != null) s.show(text, pct, false); }

    /** Stops it and leaves a "done" notification; a tap opens the new video when there is one. */
    static void stop(Context c, String doneText, String videoUri) {
        VideoSubService s = inst;
        if (s != null) { s.stopForeground(true); s.stopSelf(); }
        if (doneText == null || Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            channels(nm);
            Intent open = videoUri != null ? new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(videoUri), "video/mp4").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK)
                    : c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            PendingIntent pi = PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification n = new Notification.Builder(c, DONE_CHANNEL).setSmallIcon(c.getApplicationInfo().icon)
                    .setContentTitle("Dịch video").setContentText(doneText).setStyle(new Notification.BigTextStyle().bigText(doneText))
                    .setContentIntent(pi).setAutoCancel(true).build();
            nm.notify(DONE_ID, n);
        } catch (Exception ignored) { }
    }

    private static void channels(NotificationManager nm) {
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Đang dịch video", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(DONE_CHANNEL) == null) nm.createNotificationChannel(new NotificationChannel(DONE_CHANNEL, "Dịch video xong", NotificationManager.IMPORTANCE_DEFAULT));
    }

    private Notification build(String text, int pct) {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(getApplicationInfo().icon).setContentTitle("Dịch video").setContentText(text).setContentIntent(pi).setOngoing(true).setOnlyAlertOnce(true);
        if (pct >= 0) b.setProgress(100, pct, false); else b.setProgress(0, 0, true);
        return b.build();
    }

    private void show(String text, int pct, boolean force) {
        long now = System.currentTimeMillis();
        if (!force && now - lastUpdate < 1000) return;
        lastUpdate = now;
        try { getSystemService(NotificationManager.class).notify(ID, build(text, pct)); } catch (Exception ignored) { }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        inst = this;
        if (Build.VERSION.SDK_INT >= 26) channels(getSystemService(NotificationManager.class));
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PhienDich:dich-video");
            lock.acquire(4 * 3600 * 1000L);
        } catch (Exception ignored) { }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String text = intent != null ? intent.getStringExtra("text") : null;
        boolean mic = intent != null && intent.getBooleanExtra("mic", false);
        Notification n = build(text == null ? "Đang làm…" : text, -1);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                int type = Build.VERSION.SDK_INT >= 35 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC;
                if (mic && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                startForeground(ID, n, type);
            } else startForeground(ID, n);
        } catch (Exception e) {
            try { startForeground(ID, n); } catch (Exception ignored) { stopSelf(); }
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (lock != null && lock.isHeld()) { try { lock.release(); } catch (Exception ignored) { } }
        inst = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
