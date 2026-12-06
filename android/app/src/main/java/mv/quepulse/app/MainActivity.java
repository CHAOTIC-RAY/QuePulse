package mv.quepulse.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(QueueTrackingPlugin.class);
        super.onCreate(savedInstanceState);
        maybeOpenAlerts(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        maybeOpenAlerts(intent);
    }

    private void maybeOpenAlerts(Intent intent) {
        if (intent == null || !intent.getBooleanExtra("openAlerts", false)) return;
        intent.removeExtra("openAlerts");
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().post(() ->
            getBridge().getWebView().evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('quepulse-open-alerts'));",
                null
            )
        );
    }
}
