package cn.movemate.course;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Process;
import android.view.*;
import android.util.Log;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Button;
import android.widget.Toast;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.util.Collections;

public class MainActivity extends Activity {
    private static final String TAG = "MoveMate";
    private static final String HOME_HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOME_HOST + "/";
    private static final String PAGE = "assets/index.html";
    private static final String ORIGIN = "https://" + HOME_HOST;
    private static final String BRIDGE = "bridge";
    private static final int PICK_AVATAR = 502;
    private ValueCallback<Uri[]> avatarCallback;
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
        finishAvatarPicker(null);
        keepScreen(false);
        replyProxy = null;
        bridgeReady = false;
        backPending = false;
    }

    protected void handleExtraMessage(String data) {}

    protected final void postBridge(String message) {
        if (bridgeReady && replyProxy != null) replyProxy.postMessage(message);
    }

    private boolean isLocalOrigin(Uri origin) {
        return origin != null && "https".equals(origin.getScheme())
            && HOME_HOST.equals(origin.getHost())
            && (origin.getPort() == -1 || origin.getPort() == 443);
    }

    private void finishAvatarPicker(Uri uri) {
        ValueCallback<Uri[]> callback = avatarCallback;
        avatarCallback = null;
        if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[] {uri});
    }

    private void registerAvatarPicker() {
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                String[] types = params.getAcceptTypes();
                if (view != web || !foreground || avatarCallback != null || !(HOME + PAGE).equals(view.getUrl())
                        || params.getMode() != FileChooserParams.MODE_OPEN || params.isCaptureEnabled()
                        || types == null || types.length == 0) return false;
                for (String type : types) {
                    if (type == null || !type.startsWith("image/")) return false;
                }
                // Only ask for this one image. Do not request broad or persistent media access.
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*")
                    .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
                avatarCallback = callback;
                try {
                    startActivityForResult(pick, PICK_AVATAR);
                } catch (RuntimeException unavailable) {
                    finishAvatarPicker(null);
                    Toast.makeText(MainActivity.this, "无法打开系统图片选择器", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
    }

    private Uri singleAvatarImage(Intent data) {
        if (data == null) return null;
        Uri uri = data.getData();
        ClipData clip = data.getClipData();
        if (clip != null) {
            if (clip.getItemCount() != 1) return null;
            Uri item = clip.getItemAt(0).getUri();
            if (uri != null && !uri.equals(item)) return null;
            uri = item;
        }
        if (uri == null || !"content".equals(uri.getScheme()) || uri.getHost() == null
                || checkUriPermission(uri, Process.myPid(), Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) return null;
        String type = getContentResolver().getType(uri);
        return type != null && type.startsWith("image/") ? uri : null;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_AVATAR || avatarCallback == null) return;
        Uri selected = null;
        if (resultCode == RESULT_OK && !isFinishing() && (HOME + PAGE).equals(web.getUrl())) {
            try {
                selected = singleAvatarImage(data);
            } catch (RuntimeException invalidResult) {
                // An unavailable provider or malformed result must still release the WebView callback.
            }
            if (selected == null) Toast.makeText(this, "无法读取该图片，请重新选择", Toast.LENGTH_SHORT).show();
        }
        finishAvatarPicker(selected);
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
                    } else if ("ACTIVE".equals(data) || "IDLE".equals(data)) {
                        if (!bridgeReady) return;
                        keepScreen("ACTIVE".equals(data));
                    } else if ("BACK_HANDLED".equals(data)) {
                        if (bridgeReady && backPending) backPending = false;
                    } else if ("BACK_UNHANDLED".equals(data)) {
                        if (!bridgeReady || !backPending) return;
                        backPending = false;
                        moveTaskToBack(true);
                    } else if (bridgeReady && foreground) {
                        handleExtraMessage(data);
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
        registerAvatarPicker();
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
