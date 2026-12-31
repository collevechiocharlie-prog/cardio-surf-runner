package com.cardiosurf.runner;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.media.MediaRouter;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "CardioSurfMain";

    private DisplayManager displayManager;
    private MediaRouter mediaRouter;
    private GamePresentation gamePresentation;
    private int currentPresentationDisplayId = Display.INVALID_DISPLAY;

    private volatile String castMode = "none";
    private volatile String castDisplayName = "";
    private volatile boolean preferPresentation = true;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final DisplayManager.DisplayListener displayListener = new DisplayManager.DisplayListener() {
        @Override
        public void onDisplayAdded(int displayId) {
            refreshExternalDisplays();
        }

        @Override
        public void onDisplayRemoved(int displayId) {
            refreshExternalDisplays();
        }

        @Override
        public void onDisplayChanged(int displayId) {
            refreshExternalDisplays();
        }
    };

    private final MediaRouter.SimpleCallback mediaRouterCallback = new MediaRouter.SimpleCallback() {
        @Override
        public void onRouteSelected(MediaRouter router, int type, MediaRouter.RouteInfo info) {
            refreshExternalDisplays();
        }

        @Override
        public void onRouteUnselected(MediaRouter router, int type, MediaRouter.RouteInfo info) {
            refreshExternalDisplays();
        }

        @Override
        public void onRoutePresentationDisplayChanged(MediaRouter router, MediaRouter.RouteInfo info) {
            refreshExternalDisplays();
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveMode();

        displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        mediaRouter = (MediaRouter) getSystemService(Context.MEDIA_ROUTER_SERVICE);

        if (bridge != null && bridge.getWebView() != null) {
            WebView webView = bridge.getWebView();
            webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            webView.addJavascriptInterface(new NativeCastBridge(), "NativeCastBridge");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        applyImmersiveMode();
        if (displayManager != null) {
            displayManager.registerDisplayListener(displayListener, mainHandler);
        }
        if (mediaRouter != null) {
            mediaRouter.addCallback(
                    MediaRouter.ROUTE_TYPE_LIVE_VIDEO,
                    mediaRouterCallback,
                    MediaRouter.CALLBACK_FLAG_PERFORM_ACTIVE_SCAN
            );
        }
        refreshExternalDisplays();
    }

    @Override
    public void onPause() {
        if (displayManager != null) {
            displayManager.unregisterDisplayListener(displayListener);
        }
        if (mediaRouter != null) {
            mediaRouter.removeCallback(mediaRouterCallback);
        }
        dismissPresentation();
        super.onPause();
    }

    @Override
    public void onDestroy() {
        dismissPresentation();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        }
    }

    private void applyImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }

    private void refreshExternalDisplays() {
        mainHandler.post(() -> {
            if (isFinishing() || isDestroyed()) return;

            Display presentationDisplay = preferPresentation ? findPresentationDisplay() : null;
            if (presentationDisplay != null) {
                showPresentationOn(presentationDisplay);
                updateCastStatus("presentation", safeDisplayName(presentationDisplay));
                return;
            }

            dismissPresentation();

            Display mirrorDisplay = findSecondaryMirrorDisplay();
            if (mirrorDisplay != null) {
                updateCastStatus("mirror", safeDisplayName(mirrorDisplay));
            } else {
                updateCastStatus("none", "");
            }
        });
    }

    private Display findPresentationDisplay() {
        if (mediaRouter != null) {
            try {
                MediaRouter.RouteInfo route = mediaRouter.getSelectedRoute(MediaRouter.ROUTE_TYPE_LIVE_VIDEO);
                if (route != null) {
                    Display d = route.getPresentationDisplay();
                    if (d != null && d.isValid() && d.getDisplayId() != Display.DEFAULT_DISPLAY) {
                        return d;
                    }
                }
            } catch (Exception e) {
                Log.w(TAG, "MediaRouter lookup failed", e);
            }
        }

        if (displayManager != null) {
            Display[] displays = displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
            for (Display d : displays) {
                if (d != null && d.isValid() && d.getDisplayId() != Display.DEFAULT_DISPLAY) {
                    return d;
                }
            }
        }
        return null;
    }

    private Display findSecondaryMirrorDisplay() {
        if (displayManager == null) return null;
        Display[] displays = displayManager.getDisplays();
        for (Display d : displays) {
            if (d != null
                    && d.isValid()
                    && d.getDisplayId() != Display.DEFAULT_DISPLAY
                    && d.getState() != Display.STATE_OFF) {
                return d;
            }
        }
        return null;
    }

    private void showPresentationOn(Display display) {
        if (gamePresentation != null
                && gamePresentation.isShowing()
                && currentPresentationDisplayId == display.getDisplayId()) {
            return;
        }
        dismissPresentation();
        if (bridge == null) return;

        try {
            gamePresentation = new GamePresentation(
                    this,
                    display,
                    bridge.getLocalServer(),
                    bridge.getServerUrl()
            );
            gamePresentation.show();
            currentPresentationDisplayId = display.getDisplayId();
            Log.i(TAG, "Started clean TV GamePresentation on display: " + display.getName());
        } catch (WindowManager.InvalidDisplayException e) {
            Log.w(TAG, "Presentation display unavailable, falling back to mirror mode", e);
            gamePresentation = null;
            currentPresentationDisplayId = Display.INVALID_DISPLAY;
        }
    }

    private void dismissPresentation() {
        if (gamePresentation != null) {
            try {
                if (gamePresentation.isShowing()) {
                    gamePresentation.dismiss();
                }
            } catch (Exception ignored) {
            }
            gamePresentation = null;
            currentPresentationDisplayId = Display.INVALID_DISPLAY;
        }
    }

    private void updateCastStatus(String mode, String displayName) {
        boolean changed = !mode.equals(castMode) || !displayName.equals(castDisplayName);
        castMode = mode;
        castDisplayName = displayName;
        if (!changed) return;

        String payload = buildCastStatusJson();
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().evaluateJavascript(
                    "window.__onCastStatusChange && window.__onCastStatusChange(" + payload + ");",
                    null
            );
        }
    }

    private String buildCastStatusJson() {
        try {
            JSONObject obj = new JSONObject();
            obj.put("mode", castMode);
            obj.put("displayName", castDisplayName);
            return obj.toString();
        } catch (Exception e) {
            return "{\"mode\":\"none\",\"displayName\":\"\"}";
        }
    }

    private static String safeDisplayName(Display d) {
        String name = d.getName();
        return name != null ? name : "Smart View TV";
    }

    public class NativeCastBridge {
        @JavascriptInterface
        public void pushTvFrame(String snapshotJson) {
            GamePresentation pres = gamePresentation;
            if (pres != null) {
                pres.pushFrameJson(snapshotJson);
            }
        }

        @JavascriptInterface
        public String getCastStatus() {
            return buildCastStatusJson();
        }

        @JavascriptInterface
        public void setPreferPresentation(boolean enabled) {
            if (preferPresentation != enabled) {
                preferPresentation = enabled;
                refreshExternalDisplays();
            }
        }

        @JavascriptInterface
        public void requestImmersiveMode() {
            mainHandler.post(MainActivity.this::applyImmersiveMode);
        }
    }
}
