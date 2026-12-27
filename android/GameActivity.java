package cn.sanjiang.juntuan;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.net.Uri;
import java.io.IOException;

public final class GameActivity extends Activity {
    private WebView game;
    private GameUpdates updates;
    private static final String HOST = "juntuan.invalid";

    private static String contentType(String path) {
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".svg")) return "image/svg+xml";
        return "application/json";
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(0xff28170d);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setTextZoom(100);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        updates = new GameUpdates(this,game);
        game.addJavascriptInterface(updates,"JuntuanUpdates");
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority()) && path != null && path.startsWith("/") && !path.contains("..")) {
                    try {
                        WebResourceResponse response = new WebResourceResponse(contentType(path), null, updates.open(path.substring(1)));
                        response.setResponseHeaders(java.util.Collections.singletonMap("Cache-Control","no-store"));
                        return response;
                    } catch (IOException missing) { /* report 404 below */ }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
        });
        setContentView(game);
        updates.start("https://" + HOST + "/index.html");
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }
    @Override public void onBackPressed() {
        game.evaluateJavascript("window.dispatchEvent(new Event('gameback',{cancelable:true}))",
            value -> { if ("true".equals(value)) moveTaskToBack(true); });
    }
    @Override protected void onPause() { game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); game.onResume(); }
    @Override protected void onDestroy() { updates.close(); game.destroy(); super.onDestroy(); }
}

