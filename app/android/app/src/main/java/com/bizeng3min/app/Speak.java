package com.bizeng3min.app;

import android.media.AudioAttributes;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * 폰에 들어 있는 읽어 주기(TTS)로 영어 단어·문장을 읽는다(앱 화면 안에서는 브라우저 읽어 주기가 동작하지 않음).
 * 소리는 '미디어' 통로로 내보내 차량 블루투스·안드로이드 오토에서도 나오게 한다.
 * - speak({text, rate}) → {status: "ok" | "notready" | "nolang"}
 * - stop()
 */
@CapacitorPlugin(name = "Speak")
public class Speak extends Plugin {

    private TextToSpeech tts = null;
    private boolean ready = false;
    private boolean langOk = false;
    private String pending = null;
    private float pendingRate = 0.9f;

    @Override
    public void load() {
        super.load();
        tts = new TextToSpeech(getContext(), st -> {
            if (st != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(Locale.US);
            langOk = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
            tts.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            ready = true;
            if (pending != null && langOk) say(pending, pendingRate);
            pending = null;
        });
    }

    private void say(String text, float rate) {
        tts.setSpeechRate(rate);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "w" + System.currentTimeMillis());
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Double rate = call.getDouble("rate", 0.9);
        float r = rate == null ? 0.9f : rate.floatValue();
        JSObject o = new JSObject();
        if (text == null || text.trim().isEmpty() || tts == null) {
            o.put("status", "empty");
        } else if (!ready) {
            pending = text;
            pendingRate = r;
            o.put("status", "notready");
        } else if (!langOk) {
            o.put("status", "nolang");
        } else {
            say(text, r);
            o.put("status", "ok");
        }
        call.resolve(o);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        super.handleOnDestroy();
    }
}
