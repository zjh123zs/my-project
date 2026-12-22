package cn.movemate.course;

import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/";
    private WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(HOME)) {
                    String name = url.substring(HOME.length());
                    if (name.matches("[A-Za-z0-9_-]+[.](html|js|css|png|txt)")) {
                        String type = name.endsWith(".js") ? "application/javascript" :
                            name.endsWith(".png") ? "image/png" : name.endsWith(".css") ? "text/css" :
                            name.endsWith(".html") ? "text/html" : "text/plain";
                        try {
                            return new WebResourceResponse(type, type.startsWith("image") ? null : "UTF-8",
                                getAssets().open(name));
                        } catch (IOException ignored) {}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
        });
        web.loadUrl(HOME+"index.html");
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("typeof handleBack==='function' && handleBack()", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);
        });
    }
    @Override protected void onPause() {
        web.evaluateJavascript("if(typeof interrupt==='function') interrupt()",null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }
    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
