package dev.ytplayer.app

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.graphics.Color
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Has its own launcher icon and process, so the log can be read even when the player cannot start. */
class LogActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppLog.open(this)
        val log = AppLog.lastExit() + "\n\n" + AppLog.read()
        val space = (16 * resources.displayMetrics.density).toInt()
        val copy = Button(this).apply {
            text = "Copy log"
            isAllCaps = false
            setOnClickListener {
                getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("YouTube Player log", log))
                text = "Copied"
            }
        }
        val lines = TextView(this).apply {
            text = log
            textSize = 14f
            setTextColor(Color.WHITE)
            setTextIsSelectable(true)
            setPadding(space, space, space, space)
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(copy)
            addView(ScrollView(context).apply { addView(lines) })
        })
    }
}
