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
console.log('Copied MainActivity');
