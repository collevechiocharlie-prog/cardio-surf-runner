package com.cardiosurf.runner;

import android.annotation.SuppressLint;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebMessage;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.getcapacitor.WebViewLocalServer;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Dedicated Secondary Display Presentation for Samsung Smart View / Wireless Display / HDMI.
 * Uses Android WebMessage (zero JS script recompilation overhead) and frame coalescing so
 * the TV WebView renders cleanly on requestAnimationFrame without IPC stalls.
 */
public class GamePresentation extends Presentation {

    private final WebViewLocalServer localServer;
    private final String tvUrl;
    private final Uri targetOrigin;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicReference<String> pendingFrame = new AtomicReference<>(null);
    private final AtomicBoolean dispatchScheduled = new AtomicBoolean(false);

    private WebView tvWebView;
    private volatile boolean pageReady = false;

    public GamePresentation(Context outerContext, Display display, WebViewLocalServer localServer, String serverUrl) {
        super(outerContext, display);
        this.localServer = localServer;
        String base = (serverUrl != null && !serverUrl.isEmpty()) ? serverUrl : "https://localhost";
        if (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        this.tvUrl = base + "/?mode=tv";
        this.targetOrigin = Uri.parse(base);
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            window.addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
            window.getDecorView().setBackgroundColor(Color.parseColor("#090d1a"));
        }

        FrameLayout root = new FrameLayout(getContext());
        root.setBackgroundColor(Color.parseColor("#090d1a"));
        root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        tvWebView = new WebView(getContext());
        tvWebView.setBackgroundColor(Color.parseColor("#090d1a"));
        tvWebView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        tvWebView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        WebSettings settings = tvWebView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        tvWebView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (localServer != null) {
                    return localServer.shouldInterceptRequest(request);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageReady = true;
                scheduleDispatch();
            }
        });

        root.addView(tvWebView);
        setContentView(root);
        tvWebView.loadUrl(tvUrl);
    }

    public void pushFrameJson(String json) {
        if (json == null || !isShowing()) return;
        pendingFrame.set(json);
        if (pageReady) {
            scheduleDispatch();
        }
    }

    private void scheduleDispatch() {
        if (!dispatchScheduled.compareAndSet(false, true)) {
            return;
        }
        mainHandler.post(() -> {
            dispatchScheduled.set(false);
            if (!pageReady || tvWebView == null || !isShowing()) return;
            String frame = pendingFrame.getAndSet(null);
            if (frame == null) return;
            try {
                // postWebMessage avoids compiling & evaluating a new JS script 60 times/sec
                tvWebView.postWebMessage(new WebMessage(frame), targetOrigin);
            } catch (Exception e) {
                tvWebView.evaluateJavascript(
                        "window.__onTvFrame && window.__onTvFrame(" + frame + ");",
                        null
                );
            }
        });
    }

    @Override
    protected void onStop() {
        pageReady = false;
        pendingFrame.set(null);
        if (tvWebView != null) {
            tvWebView.loadUrl("about:blank");
            tvWebView.destroy();
            tvWebView = null;
        }
        super.onStop();
    }
}
