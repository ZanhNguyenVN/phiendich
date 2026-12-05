// Copies the browser builds of Capacitor and its plugins into www/lib, so the page can call the native mic and speaker.
const fs = require('fs');
fs.mkdirSync('www/lib', {recursive: true});
const files = {
  'node_modules/@capacitor/core/dist/capacitor.js': 'www/lib/capacitor.js',
  'node_modules/@capacitor-community/speech-recognition/dist/plugin.js': 'www/lib/speech-recognition.js',
  'node_modules/@capacitor-community/text-to-speech/dist/plugin.js': 'www/lib/text-to-speech.js',
  'node_modules/@capacitor/local-notifications/dist/plugin.js': 'www/lib/local-notifications.js',
  'node_modules/@capacitor/camera/dist/plugin.js': 'www/lib/camera.js'
};
for (const [from, to] of Object.entries(files)) {
  fs.copyFileSync(from, to);
  console.log('Copied', from, '->', to);
}
