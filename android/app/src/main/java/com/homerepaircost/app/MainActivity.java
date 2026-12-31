package com.homerepaircost.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import org.json.JSONObject;

/** 앱 안에 든 화면을 보여주고 전화, 카톡, 음성 입력을 휴대폰 기능과 잇는다. */
public class MainActivity extends Activity {
    private static final int HEAR = 1;
    private static final int PHOTO = 2;
    private static int lost; // 화면이 꺼진 횟수
    private WebView web;
    private ValueCallback<Uri[]> photo;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        View strip = new View(this);
        strip.setBackgroundColor(getColor(R.color.orange));
        root.addView(strip, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0));
        web = new WebView(this);
        root.addView(web, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        // 시계 줄과 아래 단추, 자판이 화면을 가리지 않게 한다.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, all) -> {
            Insets in = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            strip.getLayoutParams().height = in.top;
            strip.requestLayout();
            v.setPadding(in.left, 0, in.right, in.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        setContentView(root);

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.addJavascriptInterface(new Phone(), "AndroidApp");
        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.shouldInterceptRequest(r.getUrl());
            }

            // 기억 공간이 모자라 화면이 꺼지면 앱을 끄지 않고 화면만 새로 띄운다.
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail why) {
                if (isFinishing() || isDestroyed()) return true;
                if (++lost <= 3) {
                    recreate();
                } else {
                    Toast.makeText(MainActivity.this, R.string.no_screen, Toast.LENGTH_LONG).show();
                    finish();
                }
                return true;
            }

            // 앱 화면 말고 다른 주소는 이 창에서 열지 않는다.
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                open(r.getUrl());
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> back, FileChooserParams ask) {
                if (photo != null) photo.onReceiveValue(null);
                photo = back;
                try {
                    startActivityForResult(ask.createIntent(), PHOTO);
                } catch (ActivityNotFoundException e) {
                    photo = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/www/index.html");
    }

    private void open(Uri uri) {
        boolean tel = "tel".equals(uri.getScheme());
        if (!tel && !"https".equals(uri.getScheme())) return;
        try {
            startActivity(new Intent(tel ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, tel ? R.string.no_dial : R.string.no_browser, Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PHOTO && photo != null) {
            photo.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            photo = null;
        }
        if (code != HEAR) return;
        ArrayList<String> words = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        heard(result == RESULT_OK && words != null && !words.isEmpty() ? words.get(0) : "");
    }

    private void heard(String text) {
        web.evaluateJavascript("window.onHeard&&window.onHeard(" + JSONObject.quote(text) + ")", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private Intent ear() {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ko-KR")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.ear_hint));
    }

    /** 화면에서 부르는 휴대폰 기능. 앱 안에 든 화면만 열리므로 다른 사이트는 쓸 수 없다. */
    private class Phone {
        @JavascriptInterface
        public boolean canListen() {
            return ear().resolveActivity(getPackageManager()) != null;
        }

        @JavascriptInterface
        public void listen() {
            runOnUiThread(() -> {
                try { startActivityForResult(ear(), HEAR); } catch (ActivityNotFoundException e) { heard(""); }
            });
        }

        /** 안드로이드 10부터는 허락을 따로 받지 않고 사진첩에 넣을 수 있다. */
        @JavascriptInterface
        public boolean savePicture(String jpeg) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "preview-" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + getString(R.string.app_name));
            Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return false;
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) return false;
                out.write(Base64.decode(jpeg, Base64.DEFAULT));
                return true;
            } catch (IOException | IllegalArgumentException e) {
                getContentResolver().delete(uri, null, null);
                return false;
            }
        }

        @JavascriptInterface
        public void copy(String text) {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText(getString(R.string.app_name), text));
        }
    }
}
