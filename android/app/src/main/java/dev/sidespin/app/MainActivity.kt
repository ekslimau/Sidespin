package dev.sidespin.app

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.system.Os
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

class MainActivity : WryActivity() {
    /** Back never closes the activity, because that would end the song. */
    override val handleBackNavigation = false
    private var lastPage = ""
    private val settings by lazy { Settings(this) }
    private val bar: TopBar by lazy {
        TopBar(
            this,
            open = { music -> PlayerService.webView?.loadUrl(if (music) "https://music.youtube.com/" else "https://m.youtube.com/") },
            stats = { PlayerService.webView?.evaluateJavascript("window.__ytrOpenStats?.()", null) },
            settings = { showSettings(settings, update) { bar.show(look = settings.look); sendSettings(); sendSaver() } },
        )
    }

    private fun sendSettings() {
        PlayerService.webView?.evaluateJavascript("window.__ytrApp?.(${settings.json()})", null)
    }

    private var metered = false

    /** What saver.js needs to choose the picture quality. */
    private fun sendSaver() {
        val state = JSONObject().put("hidden", !PlayerService.visible).put("metered", metered).put("saveData", settings.saveData)
        PlayerService.webView?.evaluateJavascript("window.__ytrSaver?.($state)", null)
    }

    private fun watchNetwork() {
        val networks = getSystemService(ConnectivityManager::class.java)
        metered = networks.isActiveNetworkMetered
        AppLog.add("network: metered=$metered")
        networks.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
                val now = !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
                if (now == metered) return
                metered = now
                AppLog.add("network: metered=$metered")
                sendSaver()
            }
        }, Handler(Looper.getMainLooper()))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        AppLog.open(this)
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            AppLog.add("crash: ${error.stackTraceToString()}")
            previous?.uncaughtException(thread, error)
        }
        Os.setenv("YTRINGAN_DATA", filesDir.path, true)
        super.onCreate(savedInstanceState)
        if (started) {
            // shortcut: the Rust side starts once per process, so a recreated activity restarts the
            // app. Handle new activities in lib.rs if the log shows this in normal use.
            AppLog.add("activity recreated, restarting")
            restart(this)
        }
        started = true
        watchNetwork()
        AppLog.add(AppLog.lastExit())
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
                if (screen.active) return screen.onHideCustomView()
                if (web == null) { moveTaskToBack(true); return }
                web.evaluateJavascript("window.__ytrCloseStats?.()") { closed ->
                    if (closed != "true") if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
                }
            }
        })
    }

    override fun onWebViewCreate(webView: WebView) {
        PlayerService.webView = webView as RustWebView
        // Lets a test over USB drive the page. Only in debug builds.
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            val sites = setOf("https://m.youtube.com", "https://www.youtube.com", "https://music.youtube.com")
            WebViewCompat.addWebMessageListener(webView, "ytrHost", sites) { _, message, _, mainFrame, _ ->
                if (mainFrame) runCatching { JSONObject(message.data ?: "") }.onSuccess {
                    // Each new page asks for the settings once.
                    if (it.has("hello")) {
                        sendSettings()
                        sendSaver()
                    } else if (it.has("genres")) {
                        settings.genres = it.optBoolean("genres")
                    } else {
                        PlayerService.onReport(this, it)
                    }
                }
            }
        } else {
            AppLog.add("this WebView is too old for background playback")
        }
        // wry makes the WebView the whole screen right after this call.
        webView.post { addBar(webView) }
    }

    /** Replaces wry's client, which closes a full screen video right away. */
    private val screen = object : WebChromeClient() {
        private var video: View? = null
        private var callback: CustomViewCallback? = null
        val active get() = video != null

        @SuppressLint("SourceLockedOrientationActivity")
        override fun onShowCustomView(view: View, callback: CustomViewCallback) {
            if (active) return callback.onCustomViewHidden()
            video = view
            this.callback = callback
            view.setBackgroundColor(Color.BLACK)
            (window.decorView as ViewGroup).addView(view, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            requestedOrientation =
                if (PlayerService.tall) ActivityInfo.SCREEN_ORIENTATION_PORTRAIT else ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            bars().apply {
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                hide(WindowInsetsCompat.Type.systemBars())
            }
        }

        override fun onHideCustomView() {
            val view = video ?: return
            video = null
            (window.decorView as ViewGroup).removeView(view)
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            bars().show(WindowInsetsCompat.Type.systemBars())
            callback?.onCustomViewHidden()
        }

        private fun bars() = WindowCompat.getInsetsController(window, window.decorView)

        override fun onJsBeforeUnload(view: WebView, url: String, message: String, result: JsResult): Boolean {
            result.confirm()
            return true
        }
    }

    private fun addBar(webView: WebView) {
        webView.webChromeClient = screen
        (webView.parent as? ViewGroup)?.removeView(webView)
        bar.show(look = settings.look)
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(bar)
            addView(webView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        })
    }

    override fun onWebViewHistoryChanged(webView: WebView) {
        val url = Uri.parse(webView.url ?: return)
        val host = url.host ?: return
        if (host.endsWith("youtube.com")) bar.show(music = host.startsWith("music."))
        // The path shows whether Google refused the sign-in. The query can hold account data, so it is left out.
        val page = if (host.startsWith("accounts.")) host + url.path else host
        if (page != lastPage) AppLog.add("page: $page")
        lastPage = page
    }

    private var update: Update? = null

    /** Called from Rust when GitHub has a newer version. Each version asks once, and then stays in the settings. */
    @Suppress("unused")
    fun updateAvailable(version: String, file: String) = runOnUiThread {
        val found = Update(version) { openExternal(file) }
        update = found
        AppLog.add("version $version is available")
        if (settings.askedVersion != version && PlayerService.visible && !screen.active) {
            settings.askedVersion = version
            showUpdate(settings.look, found)
        }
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
        sendSaver()
    }

    override fun onStop() {
        super.onStop()
        PlayerService.visible = false
        sendSaver()
        AppLog.add("app hidden, playing=${PlayerService.playing}, ${AppLog.battery()}")
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        AppLog.add("memory warning $level")
    }

    companion object {
        private var started = false

        fun restart(context: Context) {
            context.startActivity(Intent.makeRestartActivityTask(ComponentName(context, MainActivity::class.java)))
            Runtime.getRuntime().exit(0)
        }

        /** Android ends the page first when memory runs out. Unhandled, that counts as a crash of the app. */
        fun onPageKilled(context: Context, crashed: Boolean) {
            AppLog.add("page process ended, crashed=$crashed, hidden=${!PlayerService.visible}")
            // A hidden app may not open a screen. The next start continues at the saved position.
            if (PlayerService.visible) restart(context) else Runtime.getRuntime().exit(0)
        }
    }
}
