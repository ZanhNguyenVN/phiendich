#!/bin/bash
# Installs the APK on the emulator, opens it, drives it through DevTools, and saves logs and a screenshot.
set -x
adb install -r PhienDich-x86_64.apk
adb shell pm grant vn.zanh.phiendich android.permission.RECORD_AUDIO
adb shell pm grant vn.zanh.phiendich android.permission.POST_NOTIFICATIONS
for F in ocr-cn.png ocr-ja.png ocr-ko.png ocr-vi.png ocr-card.png ocr-sign.png vs-test.mp4; do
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
# the video made by "Dịch video": one frame of it as a screenshot
OUT=$(adb shell ls /sdcard/Movies/PhienDich/ 2>/dev/null | tr -d '\r' | grep '\.mp4$' | tail -1)
if [ -n "$OUT" ]; then
  adb pull "/sdcard/Movies/PhienDich/$OUT" vs-out.mp4
  ffprobe -v error -show_entries stream=codec_name,width,height,duration -of compact vs-out.mp4 | sed 's/^/VS-OUT /'
  mkdir -p shots
  ffmpeg -y -loglevel error -ss 2 -i vs-out.mp4 -frames:v 1 shots/09d-video-moi-2s.png
  ffmpeg -y -loglevel error -ss 5 -i vs-out.mp4 -frames:v 1 shots/09e-video-moi-5s.png
else
  echo "VS-OUT none"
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
grep "VS-OUT" -r . --include=*.txt 2>/dev/null | head -3
echo "===== VIDEO ====="
grep -E " VSUB" emu-full.txt | tail -40
adb shell dumpsys notification --noredact 2>/dev/null | grep -A3 "vsub" | head -20
adb shell dumpsys activity services vn.zanh.phiendich 2>/dev/null | grep -iE "VideoSubService|isForeground|foregroundServiceType" | head -10
grep -iE "Transformer|media3|SpeechRecognizer|RecognitionService" emu-full.txt | grep -v "Notifying listeners" | tail -20
echo "===== CRASHES ====="
if grep -q "FATAL EXCEPTION" emu-full.txt; then echo "APP-CRASH: FOUND"; grep -A 30 "FATAL EXCEPTION" emu-full.txt | grep "AndroidRuntime" | head -40; else echo "APP-CRASH: none"; fi
echo "===== ERRORS ====="
grep -E "Uncaught|FATAL" emu-log.txt | tail -40
exit 0
