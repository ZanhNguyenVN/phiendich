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

// offline speech plugin (Vosk) + MainActivity that registers it
const javaDir = 'android/app/src/main/java/vn/zanh/phiendich';
fs.mkdirSync(javaDir, {recursive: true});
for (const f of ['VoskSpeechPlugin.java', 'MainActivity.java']) fs.copyFileSync('native/' + f, javaDir + '/' + f);
const gradlePath = 'android/app/build.gradle';
let g = fs.readFileSync(gradlePath, 'utf8');
if (!g.includes('vosk-android')) {
  g = g.replace(/dependencies \{/, "dependencies {\n    implementation 'com.alphacephei:vosk-android:0.3.47@aar'\n    implementation 'net.java.dev.jna:jna:5.13.0@aar'");
  g = g.replace(/defaultConfig \{/, "defaultConfig {\n        ndk { abiFilters 'arm64-v8a', 'armeabi-v7a', 'x86_64' }");
  fs.writeFileSync(gradlePath, g);
}
console.log('Added Vosk plugin');
