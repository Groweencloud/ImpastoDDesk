package it.impasto.deskprinter;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://impasto-d-desk.vercel.app";
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = new WebView(this);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setDatabaseEnabled(true);
        webView.getSettings().setLoadsImagesAutomatically(true);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new PrinterBridge(), "ImpastoPrinter");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("intent:")) {
                    try {
                        startActivity(Intent.parseUri(url, Intent.URI_INTENT_SCHEME));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "Impossibile aprire la stampante.", Toast.LENGTH_LONG).show();
                    }
                    return true;
                }
                return false;
            }
        });
        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    private class PrinterBridge {
        @JavascriptInterface
        public void print(String base64) {
            if (base64 == null || base64.isEmpty() || base64.length() > 2000000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Comanda non valida.", Toast.LENGTH_SHORT).show());
                return;
            }
            runOnUiThread(() -> {
                try {
                    String intentUri = "intent:base64," + base64
                            + "#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;";
                    Intent printIntent = Intent.parseUri(intentUri, Intent.URI_INTENT_SCHEME);
                    startActivity(printIntent);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this,
                            "RawBT non è installato o non è disponibile.", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "Errore nell'invio a RawBT: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("ImpastoPrinter");
            webView.destroy();
        }
        super.onDestroy();
    }
}
