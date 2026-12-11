package life.lisa.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import org.json.JSONObject;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private WebView web;
    private String pending;
    private boolean ready;
    private static final String HOME = "https://jakc118.github.io/";
    private boolean isLisa(Uri uri) {
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) &&
            "jakc118.github.io".equalsIgnoreCase(uri.getHost()) &&
            (uri.getPort() == -1 || uri.getPort() == 443);
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff6a49d3);
        getWindow().setNavigationBarColor(0xff11111b);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isLisa(uri)) return false;
                if (request.isForMainFrame() && request.hasGesture() && uri != null &&
                    ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (Exception e) { Toast.makeText(MainActivity.this, "Could not open your browser", Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, Bitmap favicon) { ready = false; }
            @Override public void onPageFinished(WebView v, String url) {
                if (isLisa(Uri.parse(url))) { ready = true; showShared(); }
            }
        });
        receive(getIntent());
        web.loadUrl(HOME);
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent); setIntent(intent); receive(intent); showShared();
    }
    private void receive(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction()) || !"text/plain".equals(intent.getType())) return;
        CharSequence value = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (value == null) return;
        String text = value.toString();
        if (text.length() > 8192) text = text.substring(0, 8192);
        Matcher match = Pattern.compile("https?://[^\\s<>\\\"']+", Pattern.CASE_INSENSITIVE).matcher(text);
        pending = match.find() ? match.group() : text.trim();
    }
    private void showShared() {
        if (!ready || pending == null || pending.isEmpty()) return;
        String text = JSONObject.quote(pending); pending = null;
        web.evaluateJavascript("(function(){var i=document.getElementById('address');if(i){i.value=" + text + ";i.dispatchEvent(new Event('input',{bubbles:true}));var s=document.getElementById('toolstatus');if(s)s.textContent='Shared link received. Review it, then tap Check link.';i.focus();}})();", null);
    }
    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
