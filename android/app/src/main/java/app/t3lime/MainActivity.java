package app.t3lime;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.UiModeManager;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebSettings;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(SecureScreenPlugin.class);
        super.onCreate(savedInstanceState);

        // Android TV: tag the WebView so the web app switches to the 10-foot UI + D-pad navigation.
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        if (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION && getBridge() != null) {
            WebSettings s = getBridge().getWebView().getSettings();
            s.setUserAgentString(s.getUserAgentString() + " Ta3limTV");
        }

        // Channel used by FCM messages sent from supabase/functions/push-dispatch.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel("default") == null) {
                NotificationChannel ch = new NotificationChannel("default", "تعلّم", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("الدروس، اللايفات، الرسائل والاختبارات");
                nm.createNotificationChannel(ch);
            }
        }
    }
}
