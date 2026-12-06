package vn.zanh.phiendich;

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
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Display;
import android.view.WindowManager;
import android.widget.Toast;

import java.nio.ByteBuffer;

/**
 * The bubble by screen recording: a foreground service holding the screen mirror (MediaProjection, which the person
 * allowed when turning the bubble on). The bubble itself is Bubble; the other way is ScreenA11yService.
 */
public class ScreenService extends Service implements Bubble.Source {
    static final String TAG = "PD-SCREEN";
    static final String ACTION_STOP = "vn.zanh.phiendich.SCREEN_STOP";
    static final String ACTION_LANG = "vn.zanh.phiendich.SCREEN_LANG";
    static final String CHANNEL = "pd_screen";
    static volatile boolean running = false;

    private final Handler main = new Handler(Looper.getMainLooper());
    private HandlerThread thread;
    private Handler bg;
    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private final Object lock = new Object();
    private Image last;
    private long lastAt = 0;
    private int W, H, dpi;
    private Bubble bub;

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
    private static int overlayType() { return Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) { stopAll(); stopSelf(); return START_NOT_STICKY; }
        String tl = intent != null && intent.hasExtra("tl") ? intent.getStringExtra("tl") : prefs().getString("tl", "vi");
        prefs().edit().putString("tl", tl).apply();
        if (ACTION_LANG.equals(action)) { if (bub != null) bub.setLang(tl); return START_NOT_STICKY; }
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
        if (bub == null) {
            try {
                bub = new Bubble(this, (WindowManager) getSystemService(Context.WINDOW_SERVICE), overlayType(), this, "ghi màn hình", tl);
                bub.start();
            } catch (Throwable e) { fail("máy chặn cửa sổ nổi (bật quyền Cửa sổ nổi / Hiển thị trên ứng dụng khác)", e); return START_NOT_STICKY; }
        }
        running = true;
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

    /** Bubble.Source: the newest frame after the bubble was taken off, on the main thread. */
    @Override public void shot(final long after, final Bubble.Got got) {
        if (bg == null) { got.got(null); return; }
        bg.post(() -> { resume(); final Bitmap b = grab(after); main.post(() -> got.got(b)); });
    }

    /** How far the newest frame at the bubble's spot is from the bubble's picture (0 same, -1 cannot tell). */
    public double differs(int x0, int y0, Bitmap look) {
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

    private void stopAll() {
        running = false;
        if (bub != null) { bub.stop(); bub = null; }
        if (display != null) { display.release(); display = null; }
        synchronized (lock) { if (last != null) { last.close(); last = null; } }
        if (reader != null) { reader.close(); reader = null; }
        if (projection != null) { try { projection.stop(); } catch (Exception ignored) {} projection = null; }
        if (thread != null) { thread.quitSafely(); thread = null; bg = null; }
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
    }

    @Override public void onDestroy() { stopAll(); super.onDestroy(); }
}
