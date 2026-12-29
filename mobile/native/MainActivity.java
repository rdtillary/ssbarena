package com.ssbarena.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.BridgeActivity;

/**
 * Google sign-in happens in Chrome. Chrome then opens com.ssbarena.app://signin?code=...&next=/page,
 * and this loads that page of the site with the code, which finishes the sign-in inside the app.
 * Also runs on a cold start: BridgeActivity passes the starting intent to onNewIntent.
 */
public class MainActivity extends BridgeActivity {

    private static final String SITE = "https://ssbarena.onrender.com";

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (bridge == null || intent == null) return;
        // Reopening from the recent apps list repeats the old intent, whose code is already used.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        Uri link = intent.getData();
        if (link == null || !"com.ssbarena.app".equals(link.getScheme()) || !"signin".equals(link.getHost())) return;
        String code = link.getQueryParameter("code");
        if (code == null || code.isEmpty()) return;
        String next = link.getQueryParameter("next");
        if (next == null || !next.matches("/(?!/)[A-Za-z0-9/_-]*")) next = "/";
        final String url = SITE + next + "?code=" + Uri.encode(code);
        setIntent(new Intent(this, MainActivity.class));
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(url));
    }
}
