package vn.zanh.phiendich;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OcrPlugin.class);   // reads text in photos (Công việc → Quét chữ)
        registerPlugin(VideoSubPlugin.class);   // video translation (Công việc → Dịch video)
        super.onCreate(savedInstanceState);
        // let the online voice play right after a tap that first awaited a check
        try { getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false); } catch (Exception ignored) {}
    }
}
