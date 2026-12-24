package dev.sidespin.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import org.json.JSONObject

/** Keeps the page playing while the app is hidden, with a media notification and lock screen controls. */
class PlayerService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var session: MediaSession
    private lateinit var wake: PowerManager.WakeLock
    private lateinit var wifi: WifiManager.WifiLock
    private lateinit var audio: AudioManager
    private var pausedByUser = false
    private var wasPlaying = false
    private var playedSince = 0L
    private val resumes = ArrayDeque<Long>()

    private val unplugged = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = command("pause")
    }

    private val heartbeat = object : Runnable {
        override fun run() {
            AppLog.add("playing for ${(SystemClock.elapsedRealtime() - playedSince) / 60_000} min, hidden=${!visible}, ${AppLog.battery()}")
            handler.postDelayed(this, HEARTBEAT_MS)
        }
    }

    private val sleep = Runnable {
        AppLog.add("paused for a while, stopping")
        stopSelf()
    }

    private var busyChecks = 0
    private val resume: Runnable = Runnable {
        if (playing || pausedByUser || visible) return@Runnable
        if (audio.mode != AudioManager.MODE_NORMAL || audio.isMusicActive) {
            // The page's own sound can still count as active for some seconds after a pause.
            val again = ++busyChecks <= 3
            AppLog.add("sound is busy (mode ${audio.mode}, music ${audio.isMusicActive}), ${if (again) "checking again" else "staying paused"}")
            if (again) retryResume()
            return@Runnable
        }
        val now = SystemClock.elapsedRealtime()
        while (resumes.isNotEmpty() && now - resumes.first() > 60_000) resumes.removeFirst()
        if (resumes.size >= 3) {
            AppLog.add("the page keeps pausing, giving up")
            return@Runnable
        }
        resumes.addLast(now)
        AppLog.add("the page paused while hidden, playing again")
        send("play")
    }

    private fun retryResume() = handler.postDelayed(resume, BUSY_MS)

    override fun onCreate() {
        super.onCreate()
        running = this
        audio = getSystemService(AudioManager::class.java)
        wake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sidespin:play")
        wake.setReferenceCounted(false)
        @Suppress("DEPRECATION")
        wifi = getSystemService(WifiManager::class.java).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "sidespin:play")
        wifi.setReferenceCounted(false)
        session = MediaSession(this, "Sidespin").apply {
            setCallback(object : MediaSession.Callback() {
                override fun onPlay() = command("play")
                override fun onPause() = command("pause")
                override fun onStop() = command("pause")
                override fun onSkipToNext() = command("next")
                override fun onSkipToPrevious() = command("prev")
                override fun onSeekTo(pos: Long) = send("seek", pos)
            })
            isActive = true
        }
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Playback", NotificationManager.IMPORTANCE_LOW))
        val noisy = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(unplugged, noisy, RECEIVER_NOT_EXPORTED) else registerReceiver(unplugged, noisy)
        AppLog.add("service started")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android ends the app if a foreground service does not show its notification right away.
        foreground()
        when (val action = intent?.action) {
            null -> update()
            ACTION_CLOSE -> { command("pause"); stopSelf() }
            else -> command(action)
        }
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?) = null

    private fun command(name: String) {
        AppLog.add("button: $name")
        pausedByUser = name == "pause"
        send(name)
    }

    private fun send(name: String, arg: Long = 0) {
        webView?.evaluateJavascript("window.__ytrCmd?.(${JSONObject.quote(name)}, $arg)", null)
    }

    private fun update() {
        val info = report
        session.setMetadata(
            MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, info.optString("title"))
                .putString(MediaMetadata.METADATA_KEY_ARTIST, info.optString("artist"))
                .putLong(MediaMetadata.METADATA_KEY_DURATION, info.optLong("len"))
                .build(),
        )
        session.setPlaybackState(
            PlaybackState.Builder()
                .setActions(
                    PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or
                        PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_SEEK_TO,
                )
                .setState(if (playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED, info.optLong("pos"), 1f)
                .build(),
        )
        if (playing != wasPlaying) if (playing) onPlaying() else onPaused(info.optBoolean("ended"))
        wasPlaying = playing
        foreground()
    }

    private fun onPlaying() {
        pausedByUser = false
        busyChecks = 0
        handler.removeCallbacks(resume)
        handler.removeCallbacks(sleep)
        wake.acquire(MAX_WAKE_MS)
        wifi.acquire()
        if (playedSince == 0L) playedSince = SystemClock.elapsedRealtime()
        handler.removeCallbacks(heartbeat)
        handler.postDelayed(heartbeat, HEARTBEAT_MS)
        AppLog.add("playing, hidden=${!visible}")
    }

    private fun onPaused(ended: Boolean) {
        AppLog.add("paused, hidden=${!visible}, byUser=$pausedByUser, ended=$ended")
        // A pause while the app is on screen is the user's.
        if (!visible && !ended) handler.postDelayed(resume, RESUME_MS)
        handler.postDelayed(sleep, IDLE_MS)
        handler.removeCallbacks(heartbeat)
        // Kept through the gap between two songs, or the phone can sleep before the next one loads.
        wake.acquire(GAP_MS)
    }

    private fun foreground() {
        val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION, notification(), type) else startForeground(NOTIFICATION, notification())
    }

    private fun notification(): Notification {
        fun intent(action: String) = PendingIntent.getService(
            this, 0, Intent(this, PlayerService::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE,
        )
        fun button(icon: Int, label: String, action: String) =
            Notification.Action.Builder(Icon.createWithResource(this, icon), label, intent(action)).build()
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.play)
            .setContentTitle(report.optString("title"))
            .setContentText(report.optString("artist"))
            .setContentIntent(open)
            .setDeleteIntent(intent(ACTION_CLOSE))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(playing)
            .addAction(button(R.drawable.prev, "Previous", "prev"))
            .addAction(if (playing) button(R.drawable.pause, "Pause", "pause") else button(R.drawable.play, "Play", "play"))
            .addAction(button(R.drawable.next, "Next", "next"))
            .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0, 1, 2))
            .build()
    }

    /** The app was swiped away: the user is done listening. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        AppLog.add("app closed from recents")
        stopSelf()
    }

    override fun onDestroy() {
        AppLog.add("service stopped, ${AppLog.battery()}")
        running = null
        handler.removeCallbacksAndMessages(null)
        unregisterReceiver(unplugged)
        session.release()
        wake.release()
        wifi.release()
        // Without the service nothing should run in a hidden page.
        if (!visible) webView?.sleepNow()
        super.onDestroy()
    }

    companion object {
        private const val CHANNEL = "playback"
        private const val NOTIFICATION = 1
        private const val ACTION_CLOSE = "close"
        private const val HEARTBEAT_MS = 5 * 60_000L
        private const val RESUME_MS = 1_500L
        private const val BUSY_MS = 5_000L
        private const val GAP_MS = 60_000L
        private const val IDLE_MS = 10 * 60_000L
        private const val MAX_WAKE_MS = 6 * 3_600_000L

        var webView: RustWebView? = null
        var visible = false
        var playing = false
            private set
        private var report = JSONObject()
        val tall get() = report.optBoolean("tall")

        /** Whether what plays has a picture, not only sound. */
        @JvmStatic
        val picture get() = report.optBoolean("picture", true)
        private var running: PlayerService? = null

        /** While this holds, RustWebView is not paused when the app is hidden. */
        @JvmStatic
        fun keepAwake() = running != null

        fun onReport(context: Context, info: JSONObject) {
            report = info
            playing = info.optBoolean("playing")
            webView?.updateKeepScreenOn()
            val service = running
            if (service != null) {
                service.update()
            } else if (playing && visible) {
                // Android only allows starting this service while the app is on screen.
                context.startForegroundService(Intent(context, PlayerService::class.java))
            }
        }
    }
}
