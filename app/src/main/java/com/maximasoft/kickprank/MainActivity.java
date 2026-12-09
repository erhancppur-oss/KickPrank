package com.maximasoft.kickprank;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

import com.google.android.gms.ads.AdView;

/**
 * Hosts the HTML5/Three.js game in a full-screen WebView and bridges it to AdMob,
 * vibration and the back button.
 */
public class MainActivity extends AppCompatActivity {
    private static final String URL = "https://appassets.androidplatform.net/assets/index.html";
    private WebView web;
    private FrameLayout banner;
    private AdView bannerView;
    private boolean bannerWanted;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        immersive();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF1B0F22);
        // keep the game out of the camera cutout
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets c = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            v.setPadding(c.left, c.top, c.right, c.bottom);
            return insets;
        });

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(0xFF1B0F22);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return loader.shouldInterceptRequest(req.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        banner = new FrameLayout(this);
        banner.setVisibility(View.GONE);
        root.addView(banner, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));

        setContentView(root);
        String url = URL;
        // debug builds only: adb shell am start ... --es hash lv5 opens a level directly (store screenshots)
        String hash = getIntent().getStringExtra("hash");
        if (BuildConfig.DEBUG && hash != null) url += "#" + hash;
        web.loadUrl(url);

        AdManager.gatherConsent(this);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("(window.__back && window.__back()) ? 'yes' : 'no'", v -> {
                    if (v == null || !v.contains("yes")) finish();
                });
            }
        });
    }

    private void immersive() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @Override
    protected void onPause() {
        if (web != null) { web.evaluateJavascript("window.__onPause && window.__onPause()", null); web.onPause(); }
        if (bannerView != null) bannerView.pause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        immersive();
        if (web != null) { web.onResume(); web.evaluateJavascript("window.__onResume && window.__onResume()", null); }
        if (bannerView != null) bannerView.resume();
    }

    @Override
    protected void onDestroy() {
        if (bannerView != null) bannerView.destroy();
        if (web != null) { web.removeJavascriptInterface("Android"); web.destroy(); }
        super.onDestroy();
    }

    private void js(String code) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private void showBanner(boolean on) {
        bannerWanted = on;
        if (!on) { banner.setVisibility(View.GONE); return; }
        banner.setVisibility(View.VISIBLE);
        if (bannerView == null) {
            bannerView = AdManager.loadBanner(this, banner);
            if (bannerView == null) banner.postDelayed(() -> { if (bannerWanted && bannerView == null) showBanner(true); }, 1600);
        }
    }

    /** Methods callable from the game's JavaScript as window.Android.* */
    private final class Bridge {
        @JavascriptInterface public void setBanner(boolean on) { runOnUiThread(() -> showBanner(on)); }

        @JavascriptInterface public void vibrate(int ms) {
            try {
                Vibrator v;
                if (Build.VERSION.SDK_INT >= 31) v = ((VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
                else v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(5, Math.min(300, ms)), VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface public boolean rewardedReady() { return AdManager.hasRewarded(); }

        @JavascriptInterface public void showRewarded() {
            runOnUiThread(() -> AdManager.showRewarded(MainActivity.this,
                    () -> js("window.__onReward && window.__onReward(true)"),
                    () -> js("window.__onReward && window.__onReward(false)")));
        }

        @JavascriptInterface public void levelEnd(int level) {
            runOnUiThread(() -> AdManager.onLevelEnd(MainActivity.this, level,
                    () -> js("window.__onLevelEndDone && window.__onLevelEndDone()")));
        }

        @JavascriptInterface public boolean privacyRequired() { return AdManager.privacyOptionsRequired(); }

        @JavascriptInterface public void showPrivacy() { runOnUiThread(() -> AdManager.showPrivacyOptions(MainActivity.this)); }
    }

    @Override
    public void onSaveInstanceState(@NonNull Bundle out) { super.onSaveInstanceState(out); }
}
