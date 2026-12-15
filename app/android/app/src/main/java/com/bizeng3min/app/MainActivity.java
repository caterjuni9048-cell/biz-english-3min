package com.bizeng3min.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdater.class);
        registerPlugin(AudioRoute.class);
        registerPlugin(Speak.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
