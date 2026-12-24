package dev.ytplayer.app

import android.app.ActivityManager
import android.content.Context
import android.os.BatteryManager
import android.os.Build
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Events of this device, kept on it. No titles, addresses or account data. */
object AppLog {
    private const val MAX_BYTES = 200_000L
    private lateinit var file: File
    private lateinit var app: Context

    fun open(context: Context) {
        app = context.applicationContext
        file = File(app.filesDir, "log.txt")
        if (file.length() > MAX_BYTES) file.writeText(file.readText().takeLast(MAX_BYTES.toInt() / 2))
    }

    fun add(line: String) {
        val time = SimpleDateFormat("MM-dd HH:mm:ss", Locale.US).format(Date())
        runCatching { file.appendText("$time $line\n") }
    }

    fun read(): String = runCatching { file.readText() }.getOrDefault("")

    fun battery(): String {
        val level = app.getSystemService(BatteryManager::class.java).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        return "battery $level%"
    }

    /** Why Android ended the app last time: a crash, low memory, or the phone maker's battery saver. */
    fun lastExit(): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return "previous run: unknown on this Android version"
        val exit = app.getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(null, 0, 20)
            .firstOrNull { it.processName == app.packageName } ?: return "no previous run"
        return "previous run ended ${Date(exit.timestamp)}: reason ${exit.reason}, ${exit.description ?: "no detail"}"
    }
}
