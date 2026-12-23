package it.impasto.deskprinter

import android.app.Activity
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import android.content.Intent
import android.net.Uri
import android.graphics.Color

class MainActivity : Activity() {
    private lateinit var webView: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(25, 25, 25)
        webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.loadsImagesAutomatically = true
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                if (url == null) return false
                if (url.startsWith("http://") || url.startsWith("https://")) return false
                return true
            }
        }
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(PrinterBridge(), "ImpastoPrinter")
        setContentView(webView)
        webView.loadUrl("https://impasto-d-desk-git-feature-android-rawbt-e7cfc6-criscino04-5573.vercel.app")
    }

    inner class PrinterBridge {
        @JavascriptInterface
        fun print(base64: String): String {
            return runOnUiThreadResult {
                try {
                    val uri = Uri.parse("intent:base64,$base64#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;")
                    val intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(intent)
                    "OK"
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Errore RawBT: ${e.message}", Toast.LENGTH_LONG).show()
                    "ERROR: ${e.message}"
                }
            }
        }

        @JavascriptInterface
        fun isAvailable(): Boolean = true
    }

    private fun runOnUiThreadResult(block: () -> String): String {
        var result = "ERROR"
        val latch = java.util.concurrent.CountDownLatch(1)
        runOnUiThread { try { result = block() } finally { latch.countDown() } }
        latch.await()
        return result
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
