package dev.ytplayer.app

import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.system.Os
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

class MainActivity : WryActivity() {
    /** Back never closes the activity, because that would end the song. */
    override val handleBackNavigation = false
    private var lastPage = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        AppLog.open(this)
        Os.setenv("YTRINGAN_DATA", filesDir.path, true)
        super.onCreate(savedInstanceState)
        if (started) {
            // shortcut: the Rust side starts once per process, so a recreated activity restarts the
            // app. Handle new activities in lib.rs if the log shows this in normal use.
            AppLog.add("activity recreated, restarting")
            startActivity(Intent.makeRestartActivityTask(componentName))
            Runtime.getRuntime().exit(0)
        }
        started = true
        AppLog.lastExit()
        AppLog.add("start: ${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}, WebView $version, ${AppLog.battery()}")
        setContentView(TextView(this).apply {
            text = "Preparing the ad filters"
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
        })
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val web = PlayerService.webView
                if (web != null && web.canGoBack()) web.goBack() else moveTaskToBack(true)
            }
        })
    }

    override fun onWebViewCreate(webView: WebView) {
        PlayerService.webView = webView as RustWebView
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            val sites = setOf("https://m.youtube.com", "https://www.youtube.com", "https://music.youtube.com")
            WebViewCompat.addWebMessageListener(webView, "ytrHost", sites) { _, message, _, mainFrame, _ ->
                if (mainFrame) message.data?.let { PlayerService.onReport(this, JSONObject(it)) }
            }
        } else {
            AppLog.add("this WebView is too old for background playback")
        }
        // wry makes the WebView the whole screen right after this call.
        webView.post { addBar(webView) }
    }

    private fun addBar(webView: WebView) {
        (webView.parent as? ViewGroup)?.removeView(webView)
        val bar = LinearLayout(this)
        fun button(label: String, action: () -> Unit) = bar.addView(
            Button(this).apply {
                text = label
                isAllCaps = false
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.WHITE)
                setBackgroundColor(Color.TRANSPARENT)
                setOnClickListener { action() }
            },
            LinearLayout.LayoutParams(0, (48 * resources.displayMetrics.density).toInt(), 1f),
        )
        button("YouTube") { webView.loadUrl("https://m.youtube.com/") }
        button("YouTube Music") { webView.loadUrl("https://music.youtube.com/") }
        button("Log") { showLog() }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(bar)
            addView(webView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        })
    }

    private fun showLog() {
        val log = AppLog.read()
        AlertDialog.Builder(this)
            .setTitle("Log")
            .setMessage(log.takeLast(6000))
            .setPositiveButton("Copy") { _, _ ->
                getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("YouTube Player log", log))
            }
            .setNegativeButton("Close", null)
            .show()
    }

    override fun onWebViewHistoryChanged(webView: WebView) {
        val url = Uri.parse(webView.url ?: return)
        val host = url.host ?: return
        // The path shows whether Google refused the sign-in. The query can hold account data, so it is left out.
        val page = if (host.startsWith("accounts.")) host + url.path else host
        if (page != lastPage) AppLog.add("page: $page")
        lastPage = page
    }

    /** Called from Rust for links that leave YouTube. */
    @Suppress("unused")
    fun openExternal(url: String) = runOnUiThread {
        val uri = Uri.parse(url)
        // Web links only: a page must not be able to launch other apps through their own schemes.
        if (uri.scheme == "https" || uri.scheme == "http") {
            runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
        }
    }

    override fun onStart() {
        super.onStart()
        PlayerService.visible = true
    }

    override fun onStop() {
        super.onStop()
        PlayerService.visible = false
        AppLog.add("app hidden, playing=${PlayerService.playing}, ${AppLog.battery()}")
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        AppLog.add("memory warning $level")
    }

    private companion object {
        var started = false
    }
}
