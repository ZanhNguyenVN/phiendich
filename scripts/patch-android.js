// Adds the microphone permission and the speech-recognition query to the Android manifest.
const fs = require('fs');
const path = 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(path, 'utf8');

const perms = [
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-permission android:name="android.permission.INTERNET" />',
  // the screen translation bubble: drawn over other apps, kept alive by a foreground service that sees the screen
  '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  // asks once to be left out of battery saving, so the bubble stays after leaving the app or a game
  '<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />'
];
for (const p of perms) {
  if (!xml.includes(p)) xml = xml.replace('</manifest>', `    ${p}\n</manifest>`);
}

const queries = `    <queries>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>`;
if (!xml.includes('android.speech.RecognitionService')) {
  xml = xml.replace('</manifest>', `${queries}\n</manifest>`);
}

const service = '<service android:name=".ScreenService" android:exported="false" android:foregroundServiceType="mediaProjection" />';
if (!xml.includes('.ScreenService')) xml = xml.replace('</application>', `        ${service}\n    </application>`);
// the bubble by accessibility (Android 11+): turned on once in the phone's Accessibility settings
const a11y = `<service android:name=".ScreenA11yService" android:exported="true" android:label="@string/pd_a11y_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter><action android:name="android.accessibilityservice.AccessibilityService" /></intent-filter>
            <meta-data android:name="android.accessibilityservice" android:resource="@xml/pd_a11y" />
        </service>`;
if (!xml.includes('.ScreenA11yService')) xml = xml.replace('</application>', `        ${a11y}\n    </application>`);

fs.writeFileSync(path, xml);
console.log('Patched', path);

// small notification icon of the bubble service: a speech bubble with a dot
fs.mkdirSync('android/app/src/main/res/drawable', {recursive: true});
fs.writeFileSync('android/app/src/main/res/drawable/ic_pd_bubble.xml', `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:pathData="M12,3C7,3 3,6.6 3,11c0,2.4 1.2,4.5 3,6l-1,4 4.3,-2.3c0.9,0.2 1.8,0.3 2.7,0.3 5,0 9,-3.6 9,-8S17,3 12,3zM8.5,12.3a1.3,1.3 0,1 1,0 -2.6a1.3,1.3 0,0 1,0 2.6zM12,12.3a1.3,1.3 0,1 1,0 -2.6a1.3,1.3 0,0 1,0 2.6zM15.5,12.3a1.3,1.3 0,1 1,0 -2.6a1.3,1.3 0,0 1,0 2.6z"/>
</vector>
`);

// the accessibility service's settings: it only takes a picture of the screen when the bubble is tapped
fs.mkdirSync('android/app/src/main/res/xml', {recursive: true});
fs.writeFileSync('android/app/src/main/res/xml/pd_a11y.xml', `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/pd_a11y_desc"
    android:accessibilityEventTypes="typeAnnouncement"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:notificationTimeout="1000"
    android:canRetrieveWindowContent="false"
    android:canTakeScreenshot="true" />
`);
fs.mkdirSync('android/app/src/main/res/values', {recursive: true});
fs.writeFileSync('android/app/src/main/res/values/pd_strings.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="pd_a11y_label">Bong bóng dịch màn hình (Phiên Dịch)</string>
    <string name="pd_a11y_desc">Hiện chú chim cánh cụt nổi trên mọi ứng dụng. Chạm vào thì Phiên Dịch chụp màn hình lúc đó, đọc chữ ngay trên máy và hiện bản dịch đè lên chữ cũ. Không đọc gì khác, không lưu ảnh, không gửi ảnh đi đâu (chỉ gửi chữ để dịch).</string>
</resources>
`);

// MainActivity: lets the online voice play right after a tap
const javaDir = 'android/app/src/main/java/vn/zanh/phiendich';
fs.mkdirSync(javaDir, {recursive: true});
fs.copyFileSync('native/MainActivity.java', javaDir + '/MainActivity.java');
for (const f of ['OcrPlugin', 'ScreenPlugin', 'ScreenService', 'ScreenA11yService', 'Bubble']) fs.copyFileSync(`native/${f}.java`, `${javaDir}/${f}.java`);
console.log('Copied MainActivity, OcrPlugin, ScreenPlugin, ScreenService, ScreenA11yService, Bubble');

// Text reading models bundled in the app (work without Google services), and one APK per processor type
// so the phone APK carries only the ARM 64-bit models: arm64-v8a for phones, x86_64 for the test emulator.
const gradle = 'android/app/build.gradle';
let g = fs.readFileSync(gradle, 'utf8');
if (!g.includes('text-recognition-chinese')) {
  g += `
android {
    splits {
        abi {
            enable true
            reset()
            include 'arm64-v8a', 'x86_64'
            universalApk false
        }
    }
}
dependencies {
    implementation 'com.google.mlkit:text-recognition:16.0.1'
    implementation 'com.google.mlkit:text-recognition-chinese:16.0.1'
    implementation 'com.google.mlkit:text-recognition-japanese:16.0.1'
    implementation 'com.google.mlkit:text-recognition-korean:16.0.1'
}
`;
  fs.writeFileSync(gradle, g);
  console.log('Patched', gradle);
}
