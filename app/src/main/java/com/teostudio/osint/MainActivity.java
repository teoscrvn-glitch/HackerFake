package com.teostudio.osint;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.chaquo.python.PyObject;
import com.chaquo.python.Python;
import com.chaquo.python.android.AndroidPlatform;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private WebView webView;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!Python.isStarted()) Python.start(new AndroidPlatform(this));

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        webView.addJavascriptInterface(new SherlockBridge(), "SherlockNative");
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        setContentView(webView);
        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else webView.loadUrl("file:///android_asset/index.html");
    }

    private class SherlockBridge {
        @JavascriptInterface
        public void search(String username) {
            executor.execute(() -> {
                String resultJson;
                try {
                    PyObject module = Python.getInstance().getModule("android_runner");
                    PyObject result = module.callAttr("search", username);
                    resultJson = result.toString();
                } catch (Exception error) {
                    JSONObject failure = new JSONObject();
                    try {
                        failure.put("ok", false);
                        failure.put("error", error.getMessage() == null ? error.toString() : error.getMessage());
                    } catch (Exception ignored) {}
                    resultJson = failure.toString();
                }
                final String payload = resultJson;
                runOnUiThread(() -> {
                    if (webView != null) {
                        webView.evaluateJavascript("window.onNativeSearchResult(" + JSONObject.quote(payload) + ")", null);
                    }
                });
            });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("SherlockNative");
            webView.destroy();
            webView = null;
        }
        executor.shutdownNow();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
