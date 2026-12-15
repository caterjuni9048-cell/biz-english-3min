#!/bin/bash
# 가상폰: 3버튼 내비게이션, 다크 모드로 앱 실행 후 화면 캡처
set -x
mkdir -p shots
adb shell cmd overlay enable com.android.internal.systemui.navbar.threebutton || true
adb shell cmd uimode night yes || true
adb shell getprop ro.build.version.release > shots/info.txt
adb install -r app/android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant com.bizeng3min.app android.permission.POST_NOTIFICATIONS || true
adb shell monkey -p com.bizeng3min.app -c android.intent.category.LAUNCHER 1
sleep 25
adb exec-out screencap -p > shots/1_home_top.png
PID=$(adb shell pidof com.bizeng3min.app | tr -d '\r')
echo "pid=$PID" >> shots/info.txt
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
timeout 120 node .github/emu-audio.js >> shots/info.txt 2>&1
timeout 200 node .github/emu-upd.js >> shots/info.txt 2>&1
adb exec-out screencap -p > shots/9_last.png
adb shell dumpsys window | grep -iE "mCurrentFocus|navigationBar|insets" | head -20 >> shots/info.txt
true
