package nl.deskequip.hitster;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;

import java.util.Locale;

/** Toont de speelpagina van de Hitster-server schermvullend. Het spel zelf draait op de server. */
public class MainActivity extends Activity {
    private static final String KEY_URL = "url";
    private static final String ACTION_ADDRESS = "nl.deskequip.hitster.ADDRESS";

    private WebView web;
    private SharedPreferences prefs;
    private AlertDialog dialog;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("hitster", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 10, 15));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // spelstand en laatst gekozen namen
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebChromeClient(new WebChromeClient()); // nodig voor alert() en confirm()
        web.setWebViewClient(new Client());
        setContentView(web);

        if (state == null || web.restoreState(state) == null) web.loadUrl(address());
        handle(getIntent());
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handle(intent);
    }

    private void handle(Intent intent) {
        if (intent != null && ACTION_ADDRESS.equals(intent.getAction())) {
            intent.setAction(Intent.ACTION_MAIN); // niet nog eens tonen na draaien
            askAddress();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onDestroy() {
        if (dialog != null) dialog.dismiss();
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        show(new AlertDialog.Builder(this)
                .setTitle("Hitster sluiten?")
                .setMessage("Je spel blijft bewaard.")
                .setPositiveButton("Sluiten", (d, w) -> finish())
                .setNegativeButton("Verder spelen", null)
                .setNeutralButton(R.string.change_address, (d, w) -> askAddress()));
    }

    private void show(AlertDialog.Builder builder) {
        if (isFinishing() || isDestroyed()) return;
        if (dialog != null) dialog.dismiss();
        dialog = builder.show();
    }

    private String address() {
        return prefs.getString(KEY_URL, BuildConfig.DEFAULT_URL);
    }

    private void askAddress() {
        EditText field = new EditText(this);
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        field.setSingleLine(true);
        field.setText(address());
        field.setSelectAllOnFocus(true);
        FrameLayout box = new FrameLayout(this);
        int pad = Math.round(20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(field);
        show(new AlertDialog.Builder(this)
                .setTitle("Adres van de Hitster-server")
                .setMessage("Bijvoorbeeld deskequip.nl:3001, of thuis 192.168.2.38:3001")
                .setView(box)
                .setPositiveButton("Opslaan", (d, w) -> {
                    String url = normalize(field.getText().toString());
                    if (url == null) {
                        show(new AlertDialog.Builder(this)
                                .setMessage("Dit adres klopt niet.")
                                .setPositiveButton("Opnieuw", (d2, w2) -> askAddress())
                                .setNegativeButton("Annuleren", null));
                        return;
                    }
                    prefs.edit().putString(KEY_URL, url).apply();
                    open(url);
                })
                .setNegativeButton("Annuleren", null)
                .setNeutralButton("Standaard", (d, w) -> {
                    prefs.edit().remove(KEY_URL).apply();
                    open(address());
                }));
    }

    private void open(String url) {
        web.clearHistory();
        web.loadUrl(url);
    }

    /** Vult http(s):// en /speel aan; null als het geen bruikbaar adres is. */
    static String normalize(String input) {
        String t = input.trim();
        if (t.isEmpty() || t.contains(" ")) return null;
        if (!t.contains("://")) {
            String host = t.split("[:/]", 2)[0];
            boolean local = host.matches("\\d{1,3}(\\.\\d{1,3}){3}") || !host.contains(".") || host.endsWith(".local") || host.endsWith(".lan");
            // Een eigen poort, zoals deskequip.nl:3001, is de Hitster-server zelf en die kent geen https.
            if (t.matches("[^/]*:\\d+(/.*)?") && !t.matches("[^/]*:443(/.*)?")) local = true;
            t = (local ? "http://" : "https://") + t;
        }
        Uri uri = Uri.parse(t);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!(scheme.equals("http") || scheme.equals("https")) || uri.getHost() == null || uri.getHost().isEmpty()) return null;
        String path = uri.getPath();
        if (path == null || path.isEmpty() || path.equals("/")) return uri.buildUpon().path("/speel").build().toString();
        return uri.toString();
    }

    private void failed(String why) {
        show(new AlertDialog.Builder(this)
                .setTitle("Geen verbinding met het spel")
                .setMessage(why + "\n\n" + address() + "\n\nStaat de server aan en klopt het adres?")
                .setCancelable(false)
                .setPositiveButton("Opnieuw", (d, w) -> web.loadUrl(address()))
                .setNeutralButton(R.string.change_address, (d, w) -> askAddress())
                .setNegativeButton("Sluiten", (d, w) -> finish()));
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri target = request.getUrl();
            Uri home = Uri.parse(address());
            if (home.getHost() != null && home.getHost().equalsIgnoreCase(target.getHost())) return false;
            String scheme = target.getScheme();
            if ("http".equals(scheme) || "https".equals(scheme)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, target)); // andere sites in de browser
                } catch (ActivityNotFoundException e) {
                    // geen browser op dit toestel
                }
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) failed(String.valueOf(error.getDescription()));
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) failed("De server antwoordt met fout " + response.getStatusCode() + ".");
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            handler.cancel();
            failed("Het certificaat van de site is niet geldig.");
        }
    }
}
