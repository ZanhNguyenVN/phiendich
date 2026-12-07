#!/bin/bash
# Installs the APK on the emulator, opens it, drives it through DevTools, and saves logs and a screenshot.
set -x
adb install -r PhienDich-x86_64.apk
adb shell pm grant vn.zanh.phiendich android.permission.RECORD_AUDIO
adb shell pm grant vn.zanh.phiendich android.permission.POST_NOTIFICATIONS
for F in ocr-cn.png ocr-ja.png ocr-ko.png ocr-vi.png ocr-card.png ocr-sign.png; do
  adb push $F /data/local/tmp/$F
  adb shell "cat /data/local/tmp/$F | run-as vn.zanh.phiendich sh -c 'mkdir -p files && cat > files/$F'"
done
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
grep -E "PD-DIAG|PD-TR-ERR|Ocr|mlkit|MLKit|Capacitor/Console|Capacitor/Plugin|SpeechRecognition|TextToSpeech|AndroidRuntime|FATAL" emu-full.txt | tail -300 > emu-log.txt
echo "===== DIAG ====="
grep "PD-DIAG" emu-full.txt || echo "NO PD-DIAG LINE"
echo "===== TR-ERR ====="
grep "PD-TR-ERR" emu-full.txt | tail -10
echo "===== CDP ====="
grep "CDP-TEST" cdp.txt
echo "===== ALARMS ====="
adb shell dumpsys alarm | grep -i -A2 "vn.zanh.phiendich" | head -20
echo "===== APP LOG TAIL ====="
grep -iE "recognition service|phiendich|AndroidRuntime|FATAL|Capacitor/Console|crash|ANR" emu-full.txt | tail -60
echo "===== CRASHES ====="
if grep -q "FATAL EXCEPTION" emu-full.txt; then echo "APP-CRASH: FOUND"; grep -A 30 "FATAL EXCEPTION" emu-full.txt | grep "AndroidRuntime" | head -40; else echo "APP-CRASH: none"; fi
echo "===== ERRORS ====="
grep -E "Uncaught|FATAL" emu-log.txt | tail -40
exit 0
