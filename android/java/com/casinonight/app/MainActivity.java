package com.casinonight.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/**
 * Shows the game full screen. With a server address it plays online; without one it
 * serves the files packed in the app from a made-up address that never leaves the phone.
 */
public class MainActivity extends Activity {
    private static final String OFFLINE_HOST = "casino-night.invalid";

    private WebView web;
    private Uri home;
    private boolean offline;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        String server = getString(R.string.server_url).trim();
        offline = server.isEmpty();
        home = Uri.parse(offline ? "https://" + OFFLINE_HOST + "/" : server);

        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.felt));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new Client());
        setContentView(web);

        if (saved == null || web.restoreState(saved) == null) web.loadUrl(home.toString());
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!offline || !OFFLINE_HOST.equals(url.getHost())) return null;
            String path = url.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            try {
                return new WebResourceResponse(type(path), path.endsWith(".woff2") ? null : "utf-8", getAssets().open("www" + path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }

        /** Anything outside the game opens in the phone's own browser. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            Uri to = Uri.parse(url);
            if (home.getHost() != null && home.getHost().equals(to.getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, to));
            } catch (ActivityNotFoundException e) {
                // Nothing on this phone can open the link, so there is nothing to do.
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String page = "<meta name=viewport content='width=device-width'><body style='background:#0d6b4f;color:#fff3d6;"
                    + "font:18px sans-serif;text-align:center;padding:30vh 24px'><h2>No connection</h2>"
                    + "<p>Casino Night needs the internet.</p><p><a style='color:#ffc93c' href='" + home + "'>Try again</a></p>";
            view.loadDataWithBaseURL(home.toString(), page, "text/html", "utf-8", home.toString());
        }
    }

    private static String type(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".woff2")) return "font/woff2";
        return "text/plain";
    }

    /** Back leaves a table for the lobby, and leaves the app from the lobby. */
    @Override
    public void onBackPressed() {
        String url = web.getUrl();
        String page = url == null ? null : Uri.parse(url).getFragment();
        if (page == null || page.isEmpty() || page.equals("lobby")) super.onBackPressed();
        else web.evaluateJavascript("location.hash = 'lobby'", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        CookieManager.getInstance().flush();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
