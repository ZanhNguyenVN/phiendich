// Adds the microphone permission and the speech-recognition query to the Android manifest.
const fs = require('fs');
const path = 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(path, 'utf8');

const perms = [
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-permission android:name="android.permission.INTERNET" />'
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
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
        <package android:name="com.google.android.googlequicksearchbox" />
    </queries>`;
if (!xml.includes('android.speech.RecognitionService')) {
  xml = xml.replace('</manifest>', `${queries}\n</manifest>`);
}

fs.writeFileSync(path, xml);
console.log('Patched', path);

// MainActivity: lets the online voice play right after a tap
const javaDir = 'android/app/src/main/java/vn/zanh/phiendich';
fs.mkdirSync(javaDir, {recursive: true});
fs.copyFileSync('native/MainActivity.java', javaDir + '/MainActivity.java');
fs.copyFileSync('native/OcrPlugin.java', javaDir + '/OcrPlugin.java');
console.log('Copied MainActivity and OcrPlugin');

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
