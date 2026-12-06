// Patches the speech-recognition plugin's Android code before the build: when Google's speech service is installed,
// listen with it instead of the phone's default. Phones with Google already default to it, so nothing changes there;
// Chinese phones (e.g. iQOO with BlueLM) default to the maker's service, which does not understand Vietnamese.
const fs = require('fs');
const f = 'node_modules/@capacitor-community/speech-recognition/android/src/main/java/com/getcapacitor/community/speechrecognition/SpeechRecognition.java';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('createPreferredRecognizer')) { console.log('already patched'); process.exit(0); }

const helper = `
    private SpeechRecognizer createPreferredRecognizer() {
        android.content.Context ctx = bridge.getActivity();
        try {
            android.content.ComponentName google = android.content.ComponentName.unflattenFromString(
                "com.google.android.googlequicksearchbox/com.google.android.voicesearch.serviceapi.GoogleRecognitionService");
            Intent probe = new Intent(android.speech.RecognitionService.SERVICE_INTERFACE).setComponent(google);
            if (!ctx.getPackageManager().queryIntentServices(probe, 0).isEmpty()) {
                Logger.info(getLogTag(), "Using Google recognition service");
                return SpeechRecognizer.createSpeechRecognizer(ctx, google);
            }
        } catch (Exception ex) {
            Logger.info(getLogTag(), "Google recognition service not usable: " + ex.getMessage());
        }
        Logger.info(getLogTag(), "Using default recognition service");
        return SpeechRecognizer.createSpeechRecognizer(ctx);
    }

    private boolean isSpeechRecognitionAvailable() {`;

const need = (from, to) => { if (!s.includes(from)) throw new Error('patch point not found: ' + from.slice(0, 60)); s = s.split(from).join(to); };
need('    private boolean isSpeechRecognitionAvailable() {', helper);
need('SpeechRecognizer.createSpeechRecognizer(bridge.getActivity())', 'createPreferredRecognizer()');
fs.writeFileSync(f, s);
console.log('Patched', f);
