package kr.malgagyebu.app;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final int OPEN = 1, SAVE = 2;
    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String saving;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        // 앱에 담긴 화면만 엽니다. 다른 주소로는 이동하지 않습니다.
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                return start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        current = new WeakReference<>(this);
    }

    @Override protected void onResume() { super.onResume(); web.onResume(); poke(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { if (current.get() == this) current.clear(); web.destroy(); super.onDestroy(); }

    static void wake() { MainActivity a = current.get(); if (a != null) a.runOnUiThread(a::poke); }
    private void poke() { if (!isDestroyed()) web.evaluateJavascript("window.onNative&&onNative()", null); }

    private boolean start(Intent i, int code) {
        try { startActivityForResult(i, code); return true; }
        catch (ActivityNotFoundException e) { if (code == OPEN && picker != null) { picker.onReceiveValue(null); picker = null; } return code == OPEN; }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == OPEN && picker != null) { picker.onReceiveValue(uri == null ? null : new Uri[] {uri}); picker = null; }
        if (code == SAVE) {
            String text = saving; saving = null;
            boolean ok = false;
            if (uri != null && text != null) try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out != null) { out.write(text.getBytes(StandardCharsets.UTF_8)); ok = true; }
            } catch (IOException | SecurityException ignored) { }
            web.evaluateJavascript("window.onSaved&&onSaved(" + ok + ")", null);
        }
    }

    /** 화면(JS)에서 부르는 기능. 앱에 담긴 화면만 이 객체를 볼 수 있습니다. */
    private final class Bridge {
        @JavascriptInterface public String load() { return Store.read(MainActivity.this, "book.json"); }
        @JavascriptInterface public boolean store(String json) { return Store.write(MainActivity.this, "book.json", json); }
        @JavascriptInterface public void keepBroken(String json) { Store.write(MainActivity.this, "book-broken.json", json); }
        @JavascriptInterface public String pending() { return Store.pending(MainActivity.this); }
        @JavascriptInterface public void ack(String ids) { Store.ack(MainActivity.this, ids); }
        @JavascriptInterface public String sources() { return Store.sources(MainActivity.this); }
        @JavascriptInterface public void setSource(String pkg, boolean on) { Store.setAllowed(MainActivity.this, pkg, on); }
        @JavascriptInterface public boolean canRead() {
            if (android.os.Build.VERSION.SDK_INT >= 27) return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(MainActivity.this, PayListener.class));
            String on = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            return on != null && on.contains(getPackageName() + "/");
        }
        @JavascriptInterface public void openAccess() { runOnUiThread(() -> start(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS), 0)); }
        @JavascriptInterface public void openAppInfo() { runOnUiThread(() -> start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)), 0)); }
        @JavascriptInterface public void saveFile(String name, String text, String type) {
            runOnUiThread(() -> { saving = text; start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE); });
        }
    }
}
