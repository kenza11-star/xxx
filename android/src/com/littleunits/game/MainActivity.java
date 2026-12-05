package com.littleunits.game;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** Runs the packaged game in a hardware-accelerated WebView with its own stable save origin. */
public final class MainActivity extends Activity {
    private static final String GAME_HOST = "little-units.invalid";
    private static final String GAME_URL = "http://" + GAME_HOST + "/";
    private static final int BACKGROUND = Color.rgb(23, 29, 27);
    private WebView game;
    private Nearby nearby;
    private static final int IMPORT_WORLD = 731;
    private static final int EXPORT_WORLD = 732;
    private ValueCallback<Uri[]> filePicker;
    private byte[] pendingExport;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        }

        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(BACKGROUND);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            DisplayCutout cutout = insets.getDisplayCutout();
            view.setPadding(
                cutout == null ? 0 : cutout.getSafeInsetLeft(),
                cutout == null ? 0 : cutout.getSafeInsetTop(),
                cutout == null ? 0 : cutout.getSafeInsetRight(),
                cutout == null ? 0 : cutout.getSafeInsetBottom()
            );
            return insets;
        });
        setContentView(frame);

        game = new WebView(this);
        game.setBackgroundColor(BACKGROUND);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        game.setWebViewClient(new GameClient());
        game.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams options) {
                if (filePicker != null) filePicker.onReceiveValue(null);
                filePicker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.setType("application/json");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(intent, IMPORT_WORLD);
                } catch (ActivityNotFoundException ignored) {
                    filePicker = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
        game.addJavascriptInterface(new SaveFiles(), "LittleUnitsFiles");
        nearby = new Nearby(this, game);
        game.addJavascriptInterface(nearby, "LittleUnitsNearby");
        frame.addView(game, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        game.loadUrl(GAME_URL);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::gameBack);
        }
        hideSystemBars();
    }

    private final class SaveFiles {
        @JavascriptInterface
        public void exportWorld(String name, String json) {
            if (name == null || !name.matches("little-units-[a-f0-9]{8}\\.json") || json == null
                || json.length() > 512000) return;
            runOnUiThread(() -> {
                if (game == null || pendingExport != null) return;
                pendingExport = json.getBytes(StandardCharsets.UTF_8);
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.setType("application/json");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(intent, EXPORT_WORLD);
                } catch (ActivityNotFoundException ignored) {
                    pendingExport = null;
                    reportExport("unavailable");
                }
            });
        }
    }

    private void reportExport(String result) {
        if (game != null) game.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('little-units-export',{detail:'" + result + "'}));", null);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = data == null ? null : data.getData();
        if (request == IMPORT_WORLD && filePicker != null) {
            ValueCallback<Uri[]> callback = filePicker;
            filePicker = null;
            callback.onReceiveValue(result == RESULT_OK && uri != null && "content".equals(uri.getScheme())
                ? new Uri[] { uri } : null);
        } else if (request == EXPORT_WORLD) {
            byte[] bytes = pendingExport;
            pendingExport = null;
            if (bytes == null || result != RESULT_OK || uri == null || !"content".equals(uri.getScheme())) return;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new IOException("Unavailable file");
                    out.write(bytes);
                    runOnUiThread(() -> reportExport("saved"));
                } catch (IOException | SecurityException ignored) {
                    runOnUiThread(() -> reportExport("unavailable"));
                }
            }).start();
        }
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private void gameBack() {
        if (game == null) return;
        game.evaluateJavascript(
            "(() => {" +
                "const overlay = document.getElementById('overlay');" +
                "const hud = document.getElementById('hud');" +
                "if ((overlay && !overlay.hidden) || (hud && !hud.hidden)) {" +
                    "if (document.activeElement) document.activeElement.blur();" +
                    "window.dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', key: 'Escape'}));" +
                    "return true;" +
                "}" +
                "return false;" +
            "})()",
            handled -> { if (!"true".equals(handled)) finish(); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        gameBack();
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideSystemBars();
    }

    @Override
    protected void onPause() {
        if (game != null) game.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        hideSystemBars();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (nearby != null) nearby.permissionsChanged(requestCode);
    }

    @Override
    protected void onDestroy() {
        if (filePicker != null) { filePicker.onReceiveValue(null); filePicker = null; }
        if (nearby != null) nearby.dispose();
        if (game != null) {
            ((FrameLayout) game.getParent()).removeView(game);
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }

    private static boolean isGame(Uri uri) {
        return "http".equals(uri.getScheme()) && GAME_HOST.equals(uri.getHost()) && uri.getPort() == -1;
    }

    private final class GameClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !isGame(request.getUrl());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            // Other hosts are reached only by the game's multiplayer HTTP or WebSocket client.
            if (!isGame(uri)) return null;
            String path = uri.getPath();
            if (path == null || "/".equals(path)) path = "/index.html";
            if (!"GET".equals(request.getMethod()) || !path.matches("/[A-Za-z0-9_./-]+")
                || path.contains("..") || path.contains("//")) {
                return missing();
            }
            String mime = mimeFor(path);
            String encoding = mime.startsWith("text/") || mime.equals("application/manifest+json")
                ? "UTF-8" : null;
            try {
                return new WebResourceResponse(mime, encoding, 200, "OK",
                    Collections.singletonMap("Cache-Control", "no-store"),
                    getAssets().open("game" + path));
            } catch (IOException ignored) {
                return missing();
            }
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(
                "This game asset was not found.".getBytes(StandardCharsets.UTF_8)));
    }

    private static String mimeFor(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".webmanifest")) return "application/manifest+json";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".glb")) return "model/gltf-binary";
        if (path.endsWith(".ogg")) return "audio/ogg";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".hdr")) return "image/vnd.radiance";
        return "application/octet-stream";
    }
}
