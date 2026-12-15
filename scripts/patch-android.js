// Adds the microphone permission and the speech-recognition query to the Android manifest.
const fs = require('fs');
const path = 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(path, 'utf8');

const perms = [
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-permission android:name="android.permission.INTERNET" />',
  // calendar reminders
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  // Dịch video keeps working with the screen off: a foreground service with a notification, processor kept awake
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROCESSING" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />'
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
        <package android:name="com.anthropic.claude" />
    </queries>`;
if (!xml.includes('android.speech.RecognitionService')) {
  xml = xml.replace('</manifest>', `${queries}\n</manifest>`);
}
// "Dịch bằng Claude" opens the Claude app when it is installed (Android 11+ needs it named to see it)
if (!xml.includes('com.anthropic.claude')) xml = xml.replace('</queries>', '    <package android:name="com.anthropic.claude" />\n    </queries>');


const svc = '<service android:name=".VideoSubService" android:exported="false" android:foregroundServiceType="microphone|dataSync|mediaProcessing" />';
if (!xml.includes('VideoSubService')) xml = xml.replace('</application>', `        ${svc}\n    </application>`);

fs.writeFileSync(path, xml);
console.log('Patched', path);

// MainActivity: lets the online voice play right after a tap
const javaDir = 'android/app/src/main/java/vn/zanh/phiendich';
fs.mkdirSync(javaDir, {recursive: true});
fs.copyFileSync('native/MainActivity.java', javaDir + '/MainActivity.java');
fs.copyFileSync('native/OcrPlugin.java', javaDir + '/OcrPlugin.java');
fs.copyFileSync('native/VideoSubPlugin.java', javaDir + '/VideoSubPlugin.java');
fs.copyFileSync('native/VideoSubService.java', javaDir + '/VideoSubService.java');
fs.copyFileSync('native/OfflineAsr.java', javaDir + '/OfflineAsr.java');
console.log('Copied MainActivity, OcrPlugin, VideoSubPlugin');

// Text reading models bundled in the app (work without Google services), and one APK per processor type
// so the phone APK carries only the ARM 64-bit models: arm64-v8a for phones, x86_64 for the test emulator.
const gradle = 'android/app/build.gradle';
let g = fs.readFileSync(gradle, 'utf8');
if (!g.includes('text-recognition-chinese')) {
  g += `
android {
    // the listening library: only the parts it uses, packed (the APK stays small to download)
    packagingOptions {
        jniLibs {
            useLegacyPackaging true
            excludes += ['**/libsherpa-onnx-c-api.so', '**/libsherpa-onnx-cxx-api.so']
        }
    }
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
    // video translation: draws the Vietnamese text into a new video
    implementation 'androidx.media3:media3-transformer:1.9.0'
    implementation 'androidx.media3:media3-effect:1.9.0'
    implementation 'androidx.media3:media3-common:1.9.0'
    // video translation: listening on the phone (sherpa-onnx; the .aar is put in app/libs by the build)
    implementation files('libs/sherpa-onnx.aar')
    implementation 'org.jetbrains.kotlin:kotlin-stdlib:2.1.21'
}
`;
  fs.writeFileSync(gradle, g);
  console.log('Patched', gradle);
}
