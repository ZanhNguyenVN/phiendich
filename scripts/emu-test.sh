#!/bin/bash
# Installs the APK on the emulator, opens it, drives it through DevTools, and saves logs and a screenshot.
set -x
adb install -r PhienDich.apk
adb shell pm grant vn.zanh.phiendich android.permission.RECORD_AUDIO
adb shell pm grant vn.zanh.phiendich android.permission.POST_NOTIFICATIONS
adb push test.wav /data/local/tmp/test.wav
adb shell "cat /data/local/tmp/test.wav | run-as vn.zanh.phiendich sh -c 'mkdir -p files && cat > files/test.wav'" || echo "could not copy test.wav"
for W in test2.wav test3.wav test4.wav; do
  if [ -f $W ]; then adb push $W /data/local/tmp/$W; adb shell "cat /data/local/tmp/$W | run-as vn.zanh.phiendich sh -c 'cat > files/$W'"; fi
done
adb shell run-as vn.zanh.phiendich ls -l files/
adb logcat -c
adb shell monkey -p vn.zanh.phiendich -c android.intent.category.LAUNCHER 1
sleep 20
SOCK=$(adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1)
echo "socket: $SOCK"
if [ -n "$SOCK" ]; then
  adb forward tcp:9222 localabstract:$SOCK
  sleep 1
  node scripts/cdp-test.js | tee cdp.txt
fi
adb exec-out screencap -p > emu-screen.png
adb logcat -d > emu-full.txt
grep -E "PD-DIAG|PD-TR-ERR|Capacitor/Console|Capacitor/Plugin|SpeechRecognition|TextToSpeech|AndroidRuntime|FATAL" emu-full.txt | tail -300 > emu-log.txt
echo "===== DIAG ====="
grep "PD-DIAG" emu-full.txt || echo "NO PD-DIAG LINE"
echo "===== TR-ERR ====="
grep "PD-TR-ERR" emu-full.txt | tail -10
echo "===== CDP ====="
grep "CDP-TEST" cdp.txt
echo "===== ALARMS ====="
adb shell dumpsys alarm | grep -i -A2 "vn.zanh.phiendich" | head -20
echo "===== APP LOG TAIL ====="
grep -iE "vosk|recognition service|phiendich|AndroidRuntime|FATAL|Capacitor/Console|crash|ANR" emu-full.txt | tail -60
echo "===== ERRORS ====="
grep -E "Uncaught|FATAL" emu-log.txt | tail -40
exit 0
