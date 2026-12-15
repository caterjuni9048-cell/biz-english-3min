package com.bizeng3min.app;

import android.content.Context;
import android.media.AudioManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 소리 길 되돌리기.
 * 마이크(말하기 인식)를 쓰면 안드로이드가 '통화 모드'로 바뀌어 소리가 차량 블루투스·안드로이드 오토의
 * 미디어(음악) 통로 대신 통화 통로로 간다. 마이크를 끈 뒤 normal()을 부르면 일반(미디어) 모드로 되돌린다.
 * - mode(): 지금 소리 모드(0 일반, 3 통화)와 통화 장치 사용 여부 — 시험·확인용
 */
@CapacitorPlugin(name = "AudioRoute")
public class AudioRoute extends Plugin {

    private AudioManager am() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    @PluginMethod
    public void normal(PluginCall call) {
        JSObject r = new JSObject();
        try {
            AudioManager a = am();
            if (Build.VERSION.SDK_INT >= 31) a.clearCommunicationDevice();
            if (a.isBluetoothScoOn()) {
                a.stopBluetoothSco();
                a.setBluetoothScoOn(false);
            }
            if (a.getMode() != AudioManager.MODE_NORMAL) a.setMode(AudioManager.MODE_NORMAL);
            r.put("mode", a.getMode());
        } catch (Exception e) {
            r.put("error", String.valueOf(e.getMessage()));
        }
        call.resolve(r);
    }

    @PluginMethod
    public void mode(PluginCall call) {
        JSObject r = new JSObject();
        AudioManager a = am();
        r.put("mode", a.getMode());
        r.put("sco", a.isBluetoothScoOn());
        if (Build.VERSION.SDK_INT >= 31) r.put("commDevice", a.getCommunicationDevice() != null);
        call.resolve(r);
    }
}
