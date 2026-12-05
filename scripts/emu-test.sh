#!/bin/bash
# Installs the APK on the emulator, opens it, and saves the app's self-check line and a screenshot.
set -x
adb install -r PhienDich.apk
adb logcat -c
adb shell monkey -p vn.zanh.phiendich -c android.intent.category.LAUNCHER 1
sleep 25
adb exec-out screencap -p > emu-screen.png
adb logcat -d > emu-full.txt
grep -E "PD-DIAG|Capacitor/Console|Capacitor/Plugin|chromium|AndroidRuntime|FATAL" emu-full.txt | tail -200 > emu-log.txt
echo "===== DIAG ====="
grep "PD-DIAG" emu-full.txt || echo "NO PD-DIAG LINE"
echo "===== ERRORS ====="
grep -E "Uncaught|ERROR|FATAL" emu-log.txt | tail -40
exit 0
