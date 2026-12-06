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
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Expandable Alert Island overlay shown over other apps while tracking
 * and the QuePulse app is minimized.
 */
public class AlertIslandAccessibilityService extends AccessibilityService {
    public static final String PREFS = "quepulse_alert_island";
    public static final String KEY_PAYLOAD = "payload";
    public static final String KEY_VISIBLE = "visible";
    public static final String KEY_EXPANDED = "expanded";

    private static AlertIslandAccessibilityService instance;

    private WindowManager windowManager;
    private LinearLayout root;
    private boolean attached;
    private boolean expanded;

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

    public static void publish(Context context, String payloadJson, boolean visible) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_PAYLOAD, payloadJson != null ? payloadJson : "{}")
            .putBoolean(KEY_VISIBLE, visible)
            .apply();
        if (instance != null) {
            instance.applyState();
        }
    }

    public static void hide(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, MODE_PRIVATE);
        prefs.edit()
            .putBoolean(KEY_VISIBLE, false)
            .putBoolean(KEY_EXPANDED, false)
            .apply();
        if (instance != null) {
            instance.expanded = false;
            instance.applyState();
        }
    }

    @Override
    public void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        expanded = getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean(KEY_EXPANDED, false);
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
        if (!visible) {
            detachView();
            return;
        }

        JSONObject payload = parsePayload(prefs.getString(KEY_PAYLOAD, "{}"));
        rebuildView(payload);

        if (!attached && root != null && windowManager != null) {
            try {
                windowManager.addView(root, buildParams());
                attached = true;
            } catch (Exception ignored) {
                attached = false;
            }
        } else if (attached && root != null && windowManager != null) {
            try {
                windowManager.updateViewLayout(root, buildParams());
            } catch (Exception ignored) {
            }
        }
    }

    private JSONObject parsePayload(String raw) {
        try {
            return new JSONObject(raw != null ? raw : "{}");
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void rebuildView(JSONObject payload) {
        String myToken = payload.optString("myToken", "—");
        String closestServing = payload.optString("closestServing", "—");
        String closestRoom = payload.optString("closestRoom", "Waiting…");
        String hospital = payload.optString("hospital", "QuePulse");
        String scope = payload.optString("scope", "");
        int roomCount = payload.optInt("roomCount", 0);
        String closestEta = payload.optString("closestEta", "");
        Integer closestLeft = payload.has("closestLeft") && !payload.isNull("closestLeft")
            ? payload.optInt("closestLeft")
            : null;
        JSONArray rooms = payload.optJSONArray("rooms");
        if (rooms == null) rooms = new JSONArray();

        if (root == null) {
            root = new LinearLayout(this);
            root.setOrientation(LinearLayout.VERTICAL);
        } else {
            root.removeAllViews();
        }

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F20C0C12"));
        bg.setCornerRadius(dp(expanded ? 26 : 24));
        bg.setStroke(dp(1), Color.parseColor("#33FFFFFF"));
        root.setBackground(bg);
        root.setElevation(dp(14));
        root.setPadding(dp(14), dp(expanded ? 14 : 11), dp(14), dp(expanded ? 14 : 11));

        if (expanded) {
            buildExpanded(root, myToken, hospital, scope, roomCount, rooms);
            root.setOnClickListener(null);
            root.setClickable(false);
        } else {
            buildCollapsed(root, myToken, closestServing, closestRoom, closestLeft, closestEta, roomCount);
            root.setClickable(true);
            root.setOnClickListener(v -> toggleExpanded());
        }
    }

    private void buildCollapsed(
        LinearLayout root,
        String myToken,
        String closestServing,
        String closestRoom,
        Integer closestLeft,
        String closestEta,
        int roomCount
    ) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);

        row.addView(makeLiveDot());

        LinearLayout youCol = new LinearLayout(this);
        youCol.setOrientation(LinearLayout.VERTICAL);
        youCol.addView(smallLabel("YOU"));
        youCol.addView(bigNumber(myToken, Color.WHITE));
        LinearLayout.LayoutParams youLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        row.addView(youCol, youLp);

        View divider = new View(this);
        divider.setBackgroundColor(Color.parseColor("#33FFFFFF"));
        LinearLayout.LayoutParams divLp = new LinearLayout.LayoutParams(dp(1), dp(28));
        divLp.leftMargin = dp(8);
        divLp.rightMargin = dp(10);
        row.addView(divider, divLp);

        LinearLayout nowCol = new LinearLayout(this);
        nowCol.setOrientation(LinearLayout.VERTICAL);
        nowCol.setGravity(Gravity.END);
        nowCol.addView(smallLabel("CLOSEST NOW"));
        nowCol.addView(bigNumber(closestServing, Color.parseColor("#F9A825")));
        row.addView(nowCol);

        TextView chevron = new TextView(this);
        chevron.setText("▾");
        chevron.setTextColor(Color.parseColor("#99FFFFFF"));
        chevron.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        chevron.setPadding(dp(8), 0, 0, 0);
        row.addView(chevron);

        root.addView(row);

        String subtitle = closestRoom;
        if (closestLeft != null) {
            subtitle += closestLeft == 0 ? " · your turn" : " · " + closestLeft + " ahead";
        } else if (!TextUtils.isEmpty(closestEta)) {
            subtitle += " · " + closestEta;
        }
        if (roomCount > 1) {
            subtitle += " · " + roomCount + " rooms";
        }

        TextView sub = new TextView(this);
        sub.setText(subtitle);
        sub.setTextColor(Color.parseColor("#B8FFFFFF"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        sub.setMaxLines(1);
        sub.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dp(6);
        root.addView(sub, subLp);
    }

    private void buildExpanded(
        LinearLayout root,
        String myToken,
        String hospital,
        String scope,
        int roomCount,
        JSONArray rooms
    ) {
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);

        head.addView(makeLiveDot());

        LinearLayout headCopy = new LinearLayout(this);
        headCopy.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams headCopyLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);

        TextView hospitalView = new TextView(this);
        hospitalView.setText(hospital);
        hospitalView.setTextColor(Color.WHITE);
        hospitalView.setTypeface(Typeface.DEFAULT_BOLD);
        hospitalView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        hospitalView.setMaxLines(1);
        hospitalView.setEllipsize(TextUtils.TruncateAt.END);
        headCopy.addView(hospitalView);

        TextView meta = new TextView(this);
        String metaText = "Token " + myToken;
        if (!TextUtils.isEmpty(scope)) metaText += " · " + scope;
        else if (roomCount > 0) metaText += " · " + roomCount + " rooms";
        meta.setText(metaText);
        meta.setTextColor(Color.parseColor("#B8FFFFFF"));
        meta.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        meta.setMaxLines(1);
        meta.setEllipsize(TextUtils.TruncateAt.END);
        headCopy.addView(meta);

        head.addView(headCopy, headCopyLp);

        TextView collapse = new TextView(this);
        collapse.setText("▴");
        collapse.setTextColor(Color.parseColor("#CCFFFFFF"));
        collapse.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        collapse.setPadding(dp(10), dp(4), dp(2), dp(4));
        collapse.setOnClickListener(v -> toggleExpanded());
        head.addView(collapse);

        root.addView(head);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            Math.min(dp(280), (int) (getResources().getDisplayMetrics().heightPixels * 0.38f))
        );
        scrollLp.topMargin = dp(10);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);

        if (rooms.length() == 0) {
            TextView empty = new TextView(this);
            empty.setText("Waiting for live rooms…");
            empty.setTextColor(Color.parseColor("#99FFFFFF"));
            empty.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            empty.setPadding(0, dp(8), 0, dp(8));
            list.addView(empty);
        } else {
            for (int i = 0; i < rooms.length(); i++) {
                JSONObject room = rooms.optJSONObject(i);
                if (room == null) continue;
                list.addView(makeRoomRow(room));
                if (i < rooms.length() - 1) {
                    View gap = new View(this);
                    gap.setLayoutParams(new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        dp(8)
                    ));
                    list.addView(gap);
                }
            }
        }

        scroll.addView(list);
        root.addView(scroll, scrollLp);

        TextView openApp = new TextView(this);
        openApp.setText("Open QuePulse");
        openApp.setGravity(Gravity.CENTER);
        openApp.setTextColor(Color.parseColor("#1A1028"));
        openApp.setTypeface(Typeface.DEFAULT_BOLD);
        openApp.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        openApp.setPadding(dp(12), dp(12), dp(12), dp(12));
        GradientDrawable btnBg = new GradientDrawable();
        btnBg.setColor(Color.WHITE);
        btnBg.setCornerRadius(dp(14));
        openApp.setBackground(btnBg);
        LinearLayout.LayoutParams openLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        openLp.topMargin = dp(12);
        openApp.setOnClickListener(v -> openApp());
        root.addView(openApp, openLp);
    }

    private View makeRoomRow(JSONObject room) {
        String name = room.optString("name", "Room");
        String serving = room.optString("serving", "—");
        String eta = room.optString("eta", "");
        Integer left = room.has("left") && !room.isNull("left") ? room.optInt("left") : null;
        boolean near = room.optBoolean("near", false);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(10), dp(10), dp(10), dp(10));

        GradientDrawable rowBg = new GradientDrawable();
        rowBg.setColor(near ? Color.parseColor("#33F9A825") : Color.parseColor("#14FFFFFF"));
        rowBg.setCornerRadius(dp(14));
        rowBg.setStroke(dp(1), near ? Color.parseColor("#66F9A825") : Color.parseColor("#14FFFFFF"));
        row.setBackground(rowBg);

        LinearLayout servingBox = new LinearLayout(this);
        servingBox.setOrientation(LinearLayout.VERTICAL);
        servingBox.setGravity(Gravity.CENTER);
        servingBox.setPadding(dp(8), dp(6), dp(8), dp(6));
        GradientDrawable servingBg = new GradientDrawable();
        servingBg.setColor(Color.parseColor("#22FFFFFF"));
        servingBg.setCornerRadius(dp(10));
        servingBox.setBackground(servingBg);
        TextView servingLabel = smallLabel("NOW");
        servingLabel.setGravity(Gravity.CENTER);
        servingBox.addView(servingLabel);
        TextView servingValue = bigNumber(serving, Color.WHITE);
        servingValue.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        servingBox.addView(servingValue);
        LinearLayout.LayoutParams servingLp = new LinearLayout.LayoutParams(dp(58), LinearLayout.LayoutParams.WRAP_CONTENT);
        servingLp.rightMargin = dp(10);
        row.addView(servingBox, servingLp);

        LinearLayout mid = new LinearLayout(this);
        mid.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams midLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);

        TextView nameView = new TextView(this);
        nameView.setText(name);
        nameView.setTextColor(Color.WHITE);
        nameView.setTypeface(Typeface.DEFAULT_BOLD);
        nameView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        nameView.setMaxLines(2);
        nameView.setEllipsize(TextUtils.TruncateAt.END);
        mid.addView(nameView);

        TextView detail = new TextView(this);
        String detailText;
        if (left != null && left == 0) detailText = "Your turn";
        else if (left != null) detailText = left + " ahead";
        else detailText = "Tracking";
        if (!TextUtils.isEmpty(eta)) detailText += " · ETA " + eta;
        detail.setText(detailText);
        detail.setTextColor(near ? Color.parseColor("#F9A825") : Color.parseColor("#B8FFFFFF"));
        detail.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        detail.setMaxLines(1);
        detail.setEllipsize(TextUtils.TruncateAt.END);
        mid.addView(detail);

        row.addView(mid, midLp);
        return row;
    }

    private View makeLiveDot() {
        View liveDot = new View(this);
        GradientDrawable dot = new GradientDrawable();
        dot.setShape(GradientDrawable.OVAL);
        dot.setColor(Color.parseColor("#34D399"));
        liveDot.setBackground(dot);
        LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(9), dp(9));
        dotLp.rightMargin = dp(10);
        liveDot.setLayoutParams(dotLp);
        return liveDot;
    }

    private TextView smallLabel(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextColor(Color.parseColor("#88FFFFFF"));
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9);
        view.setLetterSpacing(0.08f);
        return view;
    }

    private TextView bigNumber(String text, int color) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextColor(color);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        view.setMaxLines(1);
        view.setEllipsize(TextUtils.TruncateAt.END);
        return view;
    }

    private void toggleExpanded() {
        expanded = !expanded;
        getSharedPreferences(PREFS, MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_EXPANDED, expanded)
            .apply();
        applyState();
    }

    private void openApp() {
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
    }

    private WindowManager.LayoutParams buildParams() {
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
            : WindowManager.LayoutParams.TYPE_SYSTEM_ALERT;

        DisplayMetrics metrics = getResources().getDisplayMetrics();
        int width = expanded
            ? Math.min(dp(360), metrics.widthPixels - dp(24))
            : Math.min(dp(320), metrics.widthPixels - dp(28));

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            width,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        params.y = dp(10);
        return params;
    }

    private void detachView() {
        if (attached && root != null && windowManager != null) {
            try {
                windowManager.removeView(root);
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
