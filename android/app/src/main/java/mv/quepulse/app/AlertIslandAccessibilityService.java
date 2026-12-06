package mv.quepulse.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Accessibility Service that hosts a compact Alert Island overlay
 * above other apps while queue tracking is active and the app is minimized.
 */
public class AlertIslandAccessibilityService extends AccessibilityService {
    public static final String PREFS = "quepulse_alert_island";
    public static final String KEY_TITLE = "title";
    public static final String KEY_BODY = "body";
    public static final String KEY_VISIBLE = "visible";

    private static AlertIslandAccessibilityService instance;

    private WindowManager windowManager;
    private View islandView;
    private TextView titleView;
    private TextView bodyView;
    private View liveDot;
    private boolean attached;

    public static boolean isEnabled(Context context) {
        String expected = context.getPackageName() + "/" + AlertIslandAccessibilityService.class.getCanonicalName();
        String enabled = Settings.Secure.getString(
            context.getContentResolver(),
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (enabled == null || TextUtils.isEmpty(enabled)) return false;
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabled);
        while (splitter.hasNext()) {
            if (splitter.next().equalsIgnoreCase(expected)) return true;
        }
        return false;
    }

    public static boolean isRunning() {
        return instance != null;
    }

    public static void publish(Context context, String title, String body, boolean visible) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_TITLE, title != null ? title : "QuePulse")
            .putString(KEY_BODY, body != null ? body : "")
            .putBoolean(KEY_VISIBLE, visible)
            .apply();
        if (instance != null) {
            instance.applyState();
        }
    }

    public static void hide(Context context) {
        publish(context, "QuePulse", "", false);
    }

    @Override
    public void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        ensureView();
        applyState();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Overlay host only.
    }

    @Override
    public void onInterrupt() {
        // no-op
    }

    @Override
    public boolean onUnbind(Intent intent) {
        detachView();
        instance = null;
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        detachView();
        instance = null;
        super.onDestroy();
    }

    private void applyState() {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        boolean visible = prefs.getBoolean(KEY_VISIBLE, false);
        String title = prefs.getString(KEY_TITLE, "QuePulse");
        String body = prefs.getString(KEY_BODY, "");
        if (!visible) {
            detachView();
            return;
        }
        ensureView();
        if (titleView != null) titleView.setText(title);
        if (bodyView != null) {
            bodyView.setText(body);
            bodyView.setVisibility(TextUtils.isEmpty(body) ? View.GONE : View.VISIBLE);
        }
        if (!attached && islandView != null && windowManager != null) {
            try {
                windowManager.addView(islandView, buildParams());
                attached = true;
            } catch (Exception ignored) {
                attached = false;
            }
        } else if (attached && islandView != null && windowManager != null) {
            try {
                windowManager.updateViewLayout(islandView, buildParams());
            } catch (Exception ignored) {
            }
        }
    }

    private void ensureView() {
        if (islandView != null) return;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.HORIZONTAL);
        root.setGravity(Gravity.CENTER_VERTICAL);
        root.setPadding(dp(12), dp(9), dp(14), dp(9));

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F20B0B0F"));
        bg.setCornerRadius(dp(22));
        bg.setStroke(dp(1), Color.parseColor("#22FFFFFF"));
        root.setBackground(bg);
        root.setElevation(dp(12));

        liveDot = new View(this);
        GradientDrawable dot = new GradientDrawable();
        dot.setShape(GradientDrawable.OVAL);
        dot.setColor(Color.parseColor("#34D399"));
        liveDot.setBackground(dot);
        LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
        dotLp.rightMargin = dp(10);
        root.addView(liveDot, dotLp);

        LinearLayout copy = new LinearLayout(this);
        copy.setOrientation(LinearLayout.VERTICAL);
        copy.setLayoutParams(new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
            1f
        ));

        titleView = new TextView(this);
        titleView.setTextColor(Color.WHITE);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titleView.setMaxLines(1);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        copy.addView(titleView);

        bodyView = new TextView(this);
        bodyView.setTextColor(Color.parseColor("#B8FFFFFF"));
        bodyView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        bodyView.setMaxLines(3);
        bodyView.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams bodyLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        bodyLp.topMargin = dp(2);
        copy.addView(bodyView, bodyLp);

        root.addView(copy);

        root.setOnClickListener(v -> {
            Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launch == null) {
                launch = new Intent(this, MainActivity.class);
            }
            launch.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
            );
            launch.putExtra("openAlerts", true);
            startActivity(launch);
        });

        islandView = root;
    }

    private WindowManager.LayoutParams buildParams() {
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
            : WindowManager.LayoutParams.TYPE_SYSTEM_ALERT;

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = dp(12);
        params.width = WindowManager.LayoutParams.WRAP_CONTENT;
        return params;
    }

    private void detachView() {
        if (attached && islandView != null && windowManager != null) {
            try {
                windowManager.removeView(islandView);
            } catch (Exception ignored) {
            }
        }
        attached = false;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }
}
