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
adb shell appops set vn.zanh.phiendich SYSTEM_ALERT_WINDOW allow
adb shell appops set vn.zanh.phiendich PROJECT_MEDIA allow
# no battery-saving question in the test (the app asks once on a phone)
adb shell dumpsys deviceidle whitelist +vn.zanh.phiendich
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
# screen bubble: if the system still asks to allow screen capture, press its start button
sleep 2
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml > ui.xml 2>/dev/null
B=$(python3 - <<'PY'
import re
x = open('ui.xml', encoding='utf-8', errors='ignore').read() if __import__('os').path.exists('ui.xml') else ''
for t in ['Start now', 'Start', 'START NOW', 'Bắt đầu ngay']:
    m = re.search(r'text="' + re.escape(t) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
    if m:
        a, b, c, d = map(int, m.groups()); print((a + c) // 2, (b + d) // 2); break
PY
)
if [ -n "$B" ]; then echo "capture dialog: tapping $B"; adb shell input tap $B; sleep 3; fi
adb logcat -d | grep -E "PD-SCREEN|PD-SCR" | tail -5
# open an app with English text (Settings hides floating bubbles, so the clock or files app) and tap the bubble:
# the whole screen should come back translated into Vietnamese
adb shell input keyevent HOME; sleep 2
APP=""
for P in com.google.android.deskclock com.android.deskclock com.google.android.documentsui com.android.documentsui com.android.contacts; do
  if adb shell pm list packages | grep -q "package:$P$"; then APP=$P; break; fi
done
echo "test app: $APP"
if [ -n "$APP" ]; then adb shell monkey -p $APP -c android.intent.category.LAUNCHER 1 >/dev/null; else adb shell monkey -p vn.zanh.phiendich -c android.intent.category.LAUNCHER 1 >/dev/null; fi
sleep 5
adb exec-out screencap -p > shots/11-truoc-khi-dich.png
XY=$(adb logcat -d | grep "PD-SCREEN" | grep -o "bubble [0-9]* [0-9]*" | tail -1 | cut -d' ' -f2,3)
echo "bubble at: $XY"
if [ -n "$XY" ]; then
  adb shell input tap $XY
  for i in $(seq 1 45); do sleep 1; adb logcat -d | grep -q "PDS result" && break; done
  sleep 2
  adb exec-out screencap -p > shots/12-man-hinh-da-dich.png
  # a tap on an empty spot (no text there) puts the translation away
  adb shell input tap 160 330; sleep 2
  adb exec-out screencap -p > shots/13-thu-ve.png
fi
# the bubble watches itself in the screen mirror: it must see that it shows, that it is hidden when the overlay permission
# is set to "ignore" (what some phones do with the switch looking on), and that it shows again when allowed
echo "===== BUBBLE CHECK ====="
seen() { adb logcat -d | grep -q "step: $1"; }
for i in $(seq 1 12); do seen "bong bóng hiện thật" && break; sleep 1; done
seen "bong bóng hiện thật" && echo "BUBBLE-CHECK shows: PASS" || echo "BUBBLE-CHECK shows: FAIL"
adb shell appops set vn.zanh.phiendich SYSTEM_ALERT_WINDOW ignore
for i in $(seq 1 15); do seen "máy đang ẩn bong bóng" && break; sleep 1; done
adb exec-out screencap -p > shots/14-bong-bong-bi-an.png
seen "máy đang ẩn bong bóng" && echo "BUBBLE-CHECK hidden: PASS" || echo "BUBBLE-CHECK hidden: FAIL"
adb shell appops set vn.zanh.phiendich SYSTEM_ALERT_WINDOW allow
for i in $(seq 1 15); do seen "bong bóng hiện lại" && break; sleep 1; done
adb exec-out screencap -p > shots/15-bong-bong-hien-lai.png
seen "bong bóng hiện lại" && echo "BUBBLE-CHECK back: PASS" || echo "BUBBLE-CHECK back: FAIL"
adb logcat -d | grep "PD-SCREEN" | grep -E "check|step:" | tail -12
echo "===== SCREEN BUBBLE ====="
adb logcat -d | grep -E "PD-SCREEN|PD-SCR" | grep -v "bubble" | tail -15
# ---- the bubble by accessibility: no screen recording and no "display over other apps" ----
adb logcat -d > emu-full-1.txt; adb logcat -c
echo "===== A11Y BUBBLE ====="
adb shell monkey -p vn.zanh.phiendich -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 3
node scripts/cdp-eval.js "__screenStop()"
sleep 2
# take the overlay permission away: the accessibility bubble must not need it
adb shell appops set vn.zanh.phiendich SYSTEM_ALERT_WINDOW ignore
adb shell settings put secure enabled_accessibility_services vn.zanh.phiendich/vn.zanh.phiendich.ScreenA11yService
adb shell settings put secure accessibility_enabled 1
for i in $(seq 1 15); do seen "Trợ năng đã kết nối" && break; sleep 1; done
seen "Trợ năng đã kết nối" && echo "A11Y connected: PASS" || echo "A11Y connected: FAIL"
node scripts/cdp-eval.js "__screenStart('vi','a11y')"
for i in $(seq 1 10); do seen "đã đặt bong bóng lên màn hình (Trợ năng)" && break; sleep 1; done
seen "đã đặt bong bóng lên màn hình (Trợ năng)" && echo "A11Y bubble-up: PASS" || echo "A11Y bubble-up: FAIL"
for i in $(seq 1 15); do seen "bong bóng hiện thật" && break; sleep 1; done
seen "bong bóng hiện thật" && echo "A11Y bubble-seen: PASS" || echo "A11Y bubble-seen: FAIL"
adb exec-out screencap -p > shots/16-tro-nang-trong-app.png
node scripts/cdp-eval.js "({btn: document.getElementById('scrBtn').textContent, note: document.getElementById('scrNote').textContent})"
adb shell input keyevent HOME; sleep 2
if [ -n "$APP" ]; then adb shell monkey -p $APP -c android.intent.category.LAUNCHER 1 >/dev/null; fi
sleep 4
XY=$(adb logcat -d | grep "PD-SCREEN" | grep -o "bubble [0-9]* [0-9]*" | tail -1 | cut -d' ' -f2,3)
echo "a11y bubble at: $XY"
if [ -n "$XY" ]; then
  adb shell input tap $XY
  for i in $(seq 1 45); do sleep 1; adb logcat -d | grep -q "PDS result" && break; done
  sleep 2
  adb exec-out screencap -p > shots/17-tro-nang-da-dich.png
  adb logcat -d | grep -q "PDS result" && echo "A11Y translate: PASS" || echo "A11Y translate: FAIL"
  adb shell input tap 160 330; sleep 2
  adb exec-out screencap -p > shots/18-tro-nang-thu-ve.png
  adb logcat -d | grep -q "overlay closed" && echo "A11Y close: PASS" || echo "A11Y close: FAIL"
fi
adb logcat -d | grep -E "PD-SCREEN|PDS" | grep -v "^.*bubble [0-9]" | tail -20
adb shell appops set vn.zanh.phiendich SYSTEM_ALERT_WINDOW allow
adb exec-out screencap -p > emu-screen.png
{ cat emu-full-1.txt; adb logcat -d; } > emu-full.txt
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
