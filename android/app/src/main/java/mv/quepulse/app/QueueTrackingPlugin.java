package mv.quepulse.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "QueueTracking")
public class QueueTrackingPlugin extends Plugin {

    @PluginMethod
    public void startForeground(PluginCall call) {
        String title = call.getString("title", "QuePulse");
        String body = call.getString("body", "Tracking your token…");
        Intent intent = new Intent(getContext(), TrackingForegroundService.class);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(intent);
        } else {
            getContext().startService(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void updateNotification(PluginCall call) {
        String title = call.getString("title", "QuePulse");
        String body = call.getString("body", "");
        TrackingForegroundService.update(getContext(), title, body);
        call.resolve();
    }

    @PluginMethod
    public void stopForeground(PluginCall call) {
        Intent intent = new Intent(getContext(), TrackingForegroundService.class);
        getContext().stopService(intent);
        call.resolve();
    }

    @PluginMethod
    public void getAlertIslandStatus(PluginCall call) {
        boolean accessibilityEnabled = AlertIslandAccessibilityService.isEnabled(getContext());
        boolean serviceRunning = AlertIslandAccessibilityService.isRunning();
        boolean canDrawOverlays = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            canDrawOverlays = Settings.canDrawOverlays(getContext());
        }
        JSObject result = new JSObject();
        result.put("accessibilityEnabled", accessibilityEnabled);
        result.put("serviceRunning", serviceRunning);
        result.put("canDrawOverlays", canDrawOverlays);
        call.resolve(result);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open accessibility settings", e);
        }
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName())
                );
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open overlay settings", e);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open app settings", e);
        }
    }

    @PluginMethod
    public void updateAlertIsland(PluginCall call) {
        boolean visible = Boolean.TRUE.equals(call.getBoolean("visible", true));
        String payload = call.getString("payload");
        if (payload == null || payload.isEmpty()) {
            // Backward-compatible fallback from older clients.
            String title = call.getString("title", "QuePulse");
            String body = call.getString("body", "");
            JSObject legacy = new JSObject();
            legacy.put("myToken", title.replace("Token ", "").split(" · ")[0]);
            legacy.put("closestServing", "—");
            legacy.put("closestRoom", body);
            legacy.put("hospital", "QuePulse");
            legacy.put("rooms", new com.getcapacitor.JSArray());
            payload = legacy.toString();
        }
        AlertIslandAccessibilityService.publish(getContext(), payload, visible);
        JSObject result = new JSObject();
        result.put("accessibilityEnabled", AlertIslandAccessibilityService.isEnabled(getContext()));
        result.put("serviceRunning", AlertIslandAccessibilityService.isRunning());
        call.resolve(result);
    }

    @PluginMethod
    public void hideAlertIsland(PluginCall call) {
        AlertIslandAccessibilityService.hide(getContext());
        call.resolve();
    }
}
