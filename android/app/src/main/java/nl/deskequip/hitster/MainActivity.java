package nl.deskequip.hitster;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslCertificate;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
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

import java.security.MessageDigest;
import java.util.Locale;

/** Toont de speelpagina van de Hitster-server schermvullend. Het spel zelf draait op de server. */
public class MainActivity extends Activity {
    private static final String KEY_URL = "url";
    private static final String KEY_CERTIFICATE = "certificaat:";
    private static final String OLD_DEFAULT = "http://deskequip.nl:3001/speel"; // tot en met versie 1.2
    private static final int ASK_MICROPHONE = 1;
    private static final String ACTION_ADDRESS = "nl.deskequip.hitster.ADDRESS";

    private WebView web;
    private SharedPreferences prefs;
    private AlertDialog dialog;
    private boolean refused; // certificaat afgewezen: de melding daarover staat er al
    private PermissionRequest microphone; // wacht op een antwoord van de speler

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("hitster", MODE_PRIVATE);
        if (OLD_DEFAULT.equals(prefs.getString(KEY_URL, null))) prefs.edit().remove(KEY_URL).apply();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 10, 15));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // spelstand en laatst gekozen namen
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setWebChromeClient(new Chrome());
        web.setWebViewClient(new Client());
        setContentView(web);

        if (state == null || web.restoreState(state) == null) load(address());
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
                .setMessage("Bijvoorbeeld deskequip.nl:3443, of thuis 192.168.2.5:3443. Kantelen en de microfoon werken alleen via https, dus niet op poort 3001.")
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
        load(url);
    }

    private void load(String url) {
        refused = false;
        web.loadUrl(url);
    }

    /** Vult http(s):// en /speel aan; null als het geen bruikbaar adres is. */
    static String normalize(String input) {
        String t = input.trim();
        if (t.isEmpty() || t.contains(" ")) return null;
        if (!t.contains("://")) {
            String host = t.split("[:/]", 2)[0];
            // Poort 3443 is het spel via https, 3001 hetzelfde spel via http.
            boolean port = t.matches("[^/]*:\\d+(/.*)?");
            boolean plain = port ? !t.matches("[^/]*:(443|3443|8101)(/.*)?") : isHome(host) || !host.contains(".");
            t = (plain ? "http://" : "https://") + t;
        }
        Uri uri = Uri.parse(t);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!(scheme.equals("http") || scheme.equals("https")) || uri.getHost() == null || uri.getHost().isEmpty()) return null;
        String path = uri.getPath();
        if (path == null || path.isEmpty() || path.equals("/")) return uri.buildUpon().path("/speel").build().toString();
        return uri.toString();
    }

    /** Een adres in het eigen netwerk. Alleen daar mag een eigen certificaat, want een officieel bestaat er niet voor. */
    static boolean isHome(String host) {
        return host != null && (host.matches("(10|127)(\\.\\d{1,3}){3}|192\\.168(\\.\\d{1,3}){2}|172\\.(1[6-9]|2\\d|3[01])(\\.\\d{1,3}){2}") || host.endsWith(".local") || host.endsWith(".lan"));
    }

    private boolean isServer(Uri page) {
        Uri home = Uri.parse(address());
        return page != null && "https".equals(page.getScheme()) && home.getHost() != null && home.getHost().equalsIgnoreCase(page.getHost());
    }

    /** SHA-256 van het certificaat, of null als het niet te lezen is. */
    private static String fingerprint(SslCertificate certificate) {
        try {
            byte[] data = SslCertificate.saveState(certificate).getByteArray("x509-certificate");
            StringBuilder text = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(data)) text.append(String.format(Locale.ROOT, "%02X", b));
            return text.toString();
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != ASK_MICROPHONE || microphone == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) allowMicrophone(microphone);
        else microphone.deny();
        microphone = null;
    }

    private static void allowMicrophone(PermissionRequest request) {
        request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    }

    private void failed(String why) {
        show(new AlertDialog.Builder(this)
                .setTitle("Geen verbinding met het spel")
                .setMessage(why + "\n\n" + address() + "\n\nStaat de server aan en klopt het adres?")
                .setCancelable(false)
                .setPositiveButton("Opnieuw", (d, w) -> load(address()))
                .setNeutralButton(R.string.change_address, (d, w) -> askAddress())
                .setNegativeButton("Sluiten", (d, w) -> finish()));
    }

    /** Ook nodig voor alert() en confirm(). De microfoon is voor zingen, blazen en eigen geluiden opnemen. */
    private class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            boolean audio = false;
            for (String wanted : request.getResources()) audio |= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(wanted);
            if (!audio || !isServer(request.getOrigin())) {
                request.deny();
            } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                allowMicrophone(request);
            } else {
                if (microphone != null) microphone.deny();
                microphone = request;
                requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, ASK_MICROPHONE);
            }
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == microphone) microphone = null;
        }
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
            if (request.isForMainFrame() && !refused) failed(String.valueOf(error.getDescription()));
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) failed("De server antwoordt met fout " + response.getStatusCode() + ".");
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            Uri page = Uri.parse(error.getUrl());
            String mark = fingerprint(error.getCertificate());
            if (!isServer(page) || !isHome(page.getHost()) || mark == null) {
                refused = true;
                handler.cancel();
                failed("Het certificaat van de site is niet geldig.");
                return;
            }
            String key = KEY_CERTIFICATE + page.getAuthority();
            String known = prefs.getString(key, null);
            if (mark.equals(known)) {
                handler.proceed();
                return;
            }
            // Het eigen certificaat van de thuisserver: één keer bevestigen, daarna alleen nog precies dit certificaat.
            show(new AlertDialog.Builder(MainActivity.this)
                    .setTitle(known == null ? "Is dit je eigen server?" : "Het certificaat is veranderd")
                    .setMessage(page.getAuthority() + " heeft een eigen certificaat. Ga alleen verder op je eigen wifi"
                            + (known == null ? "." : " en als de server kortgeleden is bijgewerkt.") + "\n\nKenmerk: " + mark.substring(0, 16))
                    .setCancelable(false)
                    .setPositiveButton("Vertrouwen", (d, w) -> {
                        prefs.edit().putString(key, mark).apply();
                        handler.proceed();
                    })
                    .setNeutralButton(R.string.change_address, (d, w) -> {
                        refused = true;
                        handler.cancel();
                        askAddress();
                    })
                    .setNegativeButton("Sluiten", (d, w) -> {
                        refused = true;
                        handler.cancel();
                        finish();
                    }));
        }
    }
}
