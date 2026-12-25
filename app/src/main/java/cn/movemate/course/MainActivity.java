package cn.movemate.course;

import android.app.Activity;
import android.content.Intent;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.util.Log;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Button;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String TAG = "MoveMate";
    private static final String HOME_HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOME_HOST + "/";
    private static final String PAGE = "assets/index.html";
    private static final String ORIGIN = "https://" + HOME_HOST;
    private static final String BRIDGE = "bridge";
    private static final int EXPORT_TEST_CSV = 501;
    private String pendingCsv;

    private void exportTestCsv(String csv) {
        if (pendingCsv != null) { postBridge("TEST_EXPORT_BUSY"); return; }
        if (csv.length() > 2_000_000 || !csv.startsWith("session_id,seq,elapsed_ms,")) {
            postBridge("TEST_EXPORT_ERROR");
            return;
        }
        pendingCsv = csv;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/csv");
        intent.putExtra(Intent.EXTRA_TITLE, "MoveMate-test-" + System.currentTimeMillis() + ".csv");
        try {
            startActivityForResult(intent, EXPORT_TEST_CSV);
        } catch (RuntimeException e) {
            pendingCsv = null;
            postBridge("TEST_EXPORT_ERROR");
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != EXPORT_TEST_CSV) return;
        String csv = pendingCsv;
        pendingCsv = null;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            postBridge("TEST_EXPORT_CANCEL");
            return;
        }
        if (csv == null) { postBridge("TEST_EXPORT_ERROR"); return; }
        try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
            if (out == null) throw new java.io.IOException("No output stream");
            out.write(new byte[] {(byte)0xef, (byte)0xbb, (byte)0xbf});
            out.write(csv.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (Exception e) {
            postBridge("TEST_EXPORT_ERROR");
            return;
        }
        postBridge("TEST_EXPORT_OK");
    }

    private WebView web;
    private Button retry;
    private volatile int pageGeneration;

    private void showLoadError(int generation) {
        if (generation != pageGeneration || isDestroyed() || retry.getVisibility() == View.VISIBLE) return;
        postBridge("PAUSE");
        resetBridge();
        web.setVisibility(View.INVISIBLE);
        retry.setVisibility(View.VISIBLE);
        retry.requestFocus();
    }

    private WebViewAssetLoader assets;
    private JavaScriptReplyProxy replyProxy;
    private boolean bridgeReady;
    private boolean foreground;
    private boolean backPending;
    private final Runnable expireBack = () -> backPending = false;

    private void keepScreen(boolean active) {
        if (foreground && active) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void resetBridge() {
        keepScreen(false);
        replyProxy = null;
        bridgeReady = false;
        backPending = false;
    }

    private void postBridge(String message) {
        if (bridgeReady && replyProxy != null) replyProxy.postMessage(message);
    }

    private boolean isLocalOrigin(Uri origin) {
        return origin != null && "https".equals(origin.getScheme())
            && HOME_HOST.equals(origin.getHost())
            && (origin.getPort() == -1 || origin.getPort() == 443);
    }

    // Only the bundled top-level page may use the control bridge.
    private void registerBridge() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Log.w(TAG, "WebMessageListener unavailable; screen-on bridge disabled");
            return;
        }
        WebViewCompat.addWebMessageListener(web, BRIDGE, Collections.singleton(ORIGIN),
            new WebViewCompat.WebMessageListener() {
                @Override public void onPostMessage(WebView view, WebMessageCompat message,
                        Uri sourceOrigin, boolean isMainFrame, JavaScriptReplyProxy proxy) {
                    if (view != web || retry.getVisibility() == View.VISIBLE || !isMainFrame || !isLocalOrigin(sourceOrigin)
                            || message.getType() != WebMessageCompat.TYPE_STRING) return;
                    String data = message.getData();
                    if (data == null) return;
                    if ("READY".equals(data)) {
                        replyProxy = proxy;
                        bridgeReady = true;
                        backPending = false;
                        keepScreen(false);
                    } else if (data.startsWith("TEST_CSV:")) {
                        if (bridgeReady && foreground) exportTestCsv(data.substring("TEST_CSV:".length()));
                    } else if ("ACTIVE".equals(data) || "IDLE".equals(data)) {
                        if (!bridgeReady) return;
                        keepScreen("ACTIVE".equals(data));
                    } else if ("BACK_HANDLED".equals(data)) {
                        if (bridgeReady && backPending) backPending = false;
                    } else if ("BACK_UNHANDLED".equals(data)) {
                        if (!bridgeReady || !backPending) return;
                        backPending = false;
                        moveTaskToBack(true);
                    }
                }
            });
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        retry = new Button(this);
        retry.setText("本地资源加载失败，点此重试");
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(v -> {
            pageGeneration++;
            retry.setVisibility(View.GONE);
            web.setVisibility(View.VISIBLE);
            web.loadUrl(HOME + PAGE);
        });
        root.addView(retry, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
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
        assets = new WebViewAssetLoader.Builder()
            .setDomain(HOME_HOST)
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        registerBridge();
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                resetBridge();
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) showLoadError(pageGeneration);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri url = req.getUrl();
                if (isLocalOrigin(url) && "GET".equals(req.getMethod())
                        && url.getEncodedPath().matches("/assets/[A-Za-z0-9_-]+[.](html|css|js|png|txt)")) {
                    int generation = pageGeneration;
                    WebResourceResponse response = assets.shouldInterceptRequest(url);
                    if (response != null && response.getData() != null) return response;
                    view.post(() -> showLoadError(generation));
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
        });
        web.loadUrl(HOME+PAGE);
    }
    @Override public void onBackPressed() {
        if (!bridgeReady || replyProxy == null) {
            moveTaskToBack(true);
            return;
        }
        if (backPending) return;
        backPending = true;
        postBridge("BACK");
        web.removeCallbacks(expireBack);
        web.postDelayed(expireBack, 1500);
    }
    @Override protected void onPause() {
        foreground = false;
        backPending = false;
        postBridge("PAUSE");
        keepScreen(false);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        web.onResume();
        postBridge("FOREGROUND");
    }
    @Override protected void onDestroy() {
        resetBridge();
        web.removeCallbacks(expireBack);
        web.destroy();
        super.onDestroy();
    }
}
