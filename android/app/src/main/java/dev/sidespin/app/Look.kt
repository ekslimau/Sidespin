package dev.sidespin.app

import android.app.Activity
import android.app.Dialog
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.Switch
import android.widget.TextView
import org.json.JSONObject

/** The native parts of the looks. The ids and colours are those of looks.js, store.js, spotify.js and youtube.js. */
enum class Look(val label: String, bar: String, field: String, accent: String, onAccent: String, text: String, val radius: Int) {
    STORE("Record Shop", "#0c2428", "#22494f", "#ffd400", "#15120f", "#f8eed9", 4),
    SPOTIFY("Spotify", "#000000", "#2a2a2a", "#1ed760", "#000000", "#ffffff", 99),
    SEASONAL("Seasonal", "#0d1114", "#26343a", "#f2f5f3", "#0d1114", "#f2f5f3", 99),
    ORIGINAL("Original", "#0f0f0f", "#2b2b2b", "#f1f1f1", "#0f0f0f", "#f1f1f1", 99);

    val id = name.lowercase()
    val bar = Color.parseColor(bar)
    val field = Color.parseColor(field)
    val accent = Color.parseColor(accent)
    val onAccent = Color.parseColor(onAccent)
    val text = Color.parseColor(text)
}

/** What the user chose. The page gets it as JSON, see looks.js. */
class Settings(context: Context) {
    private val store = context.getSharedPreferences("settings", Context.MODE_PRIVATE)
    var look: Look
        get() = Look.entries.firstOrNull { it.id == store.getString("look", null) } ?: Look.STORE
        set(value) = store.edit().putString("look", value.id).apply()

    /** Off until the user asks for it, because song names are sent to LRCLIB. */
    var lyrics: Boolean
        get() = store.getBoolean("lyrics", false)
        set(value) = store.edit().putBoolean("lyrics", value).apply()

    var statsEnabled: Boolean
        get() = store.getBoolean("statsEnabled", true)
        set(value) = store.edit().putBoolean("statsEnabled", value).apply()

    /** Off until the user asks for it, because artist names are sent to the iTunes catalog. */
    var genres: Boolean
        get() = store.getBoolean("genres", false)
        set(value) = store.edit().putBoolean("genres", value).apply()

    /** The last version that the user was asked about. */
    var askedVersion: String?
        get() = store.getString("askedVersion", null)
        set(value) = store.edit().putString("askedVersion", value).apply()

    /** At most 720p on a network that the user pays for by the megabyte. */
    var saveData: Boolean
        get() = store.getBoolean("saveData", true)
        set(value) = store.edit().putBoolean("saveData", value).apply()

    fun json() = JSONObject().put("look", look.id).put("syncedLyrics", lyrics)
        .put("statsEnabled", statsEnabled).put("genres", genres).toString()
}

private fun Context.dp(n: Int) = (n * resources.displayMetrics.density).toInt()

private fun Context.box(color: Int, radius: Int) = GradientDrawable().apply {
    setColor(color)
    cornerRadius = dp(radius).toFloat()
}

private fun Context.pressable(color: Int, look: Look) =
    RippleDrawable(ColorStateList.valueOf(look.text and 0x33ffffff), box(color, look.radius), box(Color.WHITE, look.radius))

/** The switch between the two services and the buttons for the stats and the settings. */
class TopBar(private val activity: Activity, open: (music: Boolean) -> Unit, stats: () -> Unit, settings: () -> Unit) : LinearLayout(activity) {
    private val youtube = tab("YouTube") { open(false) }
    private val musicTab = tab("Music") { open(true) }
    private val tabs = LinearLayout(activity)
    private val buttons = listOf(button(R.drawable.stats, "Your Stats", stats), button(R.drawable.look, "Look, lyrics and data", settings))
    private val plank = View(activity)
    private var music = true
    private var look = Look.STORE

    init {
        orientation = VERTICAL
        val pad = activity.dp(4)
        tabs.setPadding(pad, 0, pad, 0)
        for (t in listOf(youtube, musicTab)) tabs.addView(t, LayoutParams(0, activity.dp(48), 1f))
        val row = LinearLayout(activity)
        row.setPadding(activity.dp(8), 0, activity.dp(8), 0)
        row.addView(tabs, LayoutParams(0, WRAP_CONTENT, 1f))
        for (b in buttons) row.addView(b, LayoutParams(activity.dp(48), activity.dp(48)))
        addView(row)
        addView(plank, LayoutParams(MATCH_PARENT, activity.dp(7)))
    }

    private fun button(icon: Int, label: String, action: () -> Unit) = ImageButton(activity).apply {
        setImageResource(icon)
        contentDescription = label
        setOnClickListener { action() }
    }

    private fun tab(label: String, action: () -> Unit) = TextView(activity).apply {
        text = label
        textSize = 16f
        gravity = Gravity.CENTER
        typeface = Typeface.DEFAULT_BOLD
        isSingleLine = true
        setOnClickListener { action() }
    }

    fun show(music: Boolean = this.music, look: Look = this.look) {
        this.music = music
        this.look = look
        setBackgroundColor(look.bar)
        for ((view, on) in listOf(youtube to !music, musicTab to music)) {
            view.isSelected = on
            view.setTextColor(if (on) look.onAccent else look.text)
            // The coloured part is lower than the area that takes the touch.
            view.background = android.graphics.drawable.InsetDrawable(activity.pressable(if (on) look.accent else Color.TRANSPARENT, look), activity.dp(3), activity.dp(5), activity.dp(3), activity.dp(5))
        }
        for (b in buttons) {
            b.background = activity.pressable(Color.TRANSPARENT, look)
            b.imageTintList = ColorStateList.valueOf(look.text)
        }
        // The shelf of the Record Shop, as under the top bar on the desktop.
        plank.visibility = if (look == Look.STORE) VISIBLE else GONE
        plank.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0xffb8713f.toInt(), 0xff7c4422.toInt(), 0xff4f2812.toInt()))
        @Suppress("DEPRECATION")
        activity.window.apply {
            statusBarColor = look.bar
            navigationBarColor = look.bar
        }
    }
}

/** A newer version. The browser downloads it, and Android asks before it installs. */
class Update(val version: String, val download: () -> Unit)

private fun Activity.panel(look: Look) = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    background = box(look.bar, 16)
    setPadding(dp(16), dp(20), dp(16), dp(24))
}

private fun Activity.label(value: String, size: Float, look: Look) = TextView(this).apply {
    text = value
    textSize = size
    typeface = Typeface.DEFAULT_BOLD
    setTextColor(look.text)
}

private fun Activity.button(value: String, look: Look, main: Boolean, action: () -> Unit) = label(value, 17f, look).apply {
    gravity = Gravity.CENTER
    minHeight = dp(52)
    background = pressable(if (main) look.accent else look.field, look)
    if (main) setTextColor(look.onAccent)
    setOnClickListener { action() }
}

private fun Dialog.showAtBottom(panel: View) {
    setContentView(android.widget.ScrollView(context).apply { addView(panel) })
    window?.apply {
        setBackgroundDrawableResource(android.R.color.transparent)
        setGravity(Gravity.BOTTOM)
        setLayout(MATCH_PARENT, WRAP_CONTENT)
    }
    show()
}

fun Activity.showUpdate(look: Look, update: Update) {
    val dialog = Dialog(this)
    val panel = panel(look)
    val gap = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(8) }
    panel.addView(label("Sidespin ${update.version} is here", 22f, look).apply { setPadding(dp(8), 0, 0, dp(6)) })
    panel.addView(label("Your settings, stats and sign-in stay as they are.", 16f, look).apply { setPadding(dp(8), 0, 0, dp(12)) })
    panel.addView(button("Download", look, main = true) { dialog.dismiss(); update.download() }, gap)
    panel.addView(button("Later", look, main = false) { dialog.dismiss() }, gap)
    dialog.showAtBottom(panel)
}

/** The looks and the switches, in a panel at the bottom of the screen. */
fun Activity.showSettings(settings: Settings, update: Update?, changed: () -> Unit) {
    val look = settings.look
    val dialog = Dialog(this)
    val panel = panel(look)
    fun label(value: String, size: Float) = label(value, size, look)
    if (update != null) {
        panel.addView(button("Download version ${update.version}", look, main = true) { dialog.dismiss(); update.download() }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(16) })
    }
    panel.addView(label("Look", 22f).apply { setPadding(dp(8), 0, 0, dp(10)) })
    for (choice in Look.entries) {
        val row = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(8), dp(8), dp(8))
            background = pressable(if (choice == look) look.field else Color.TRANSPARENT, look)
            isSelected = choice == look
            contentDescription = choice.label
            setOnClickListener {
                settings.look = choice
                changed()
                dialog.dismiss()
            }
        }
        // A small copy of the bar in the colours of this look.
        val sample = LinearLayout(this).apply {
            background = box(choice.bar, 8).apply { setStroke(dp(1), choice.text and 0x66ffffff) }
            gravity = Gravity.CENTER
            for (color in listOf(choice.field, choice.accent)) {
                addView(View(context).apply { background = box(color, choice.radius) }, LinearLayout.LayoutParams(dp(24), dp(16)).apply { setMargins(dp(3), 0, dp(3), 0) })
            }
        }
        row.addView(sample, LinearLayout.LayoutParams(dp(76), dp(40)))
        row.addView(label(choice.label, 17f).apply { setPadding(dp(16), 0, 0, 0) })
        panel.addView(row, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(4) })
    }
    fun toggle(label: String, on: Boolean, set: (Boolean) -> Unit) = panel.addView(Switch(this).apply {
        text = label
        textSize = 17f
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(look.text)
        minHeight = dp(56)
        setPadding(dp(8), 0, dp(8), 0)
        isChecked = on
        val states = arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf())
        thumbTintList = ColorStateList(states, intArrayOf(look.accent, look.text))
        trackTintList = ColorStateList(states, intArrayOf(look.accent and 0x80ffffff.toInt(), look.field))
        setOnCheckedChangeListener { _, value ->
            set(value)
            changed()
        }
    }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(8) })
    toggle("Synced lyrics from lrclib.net", settings.lyrics) { settings.lyrics = it }
    toggle("Track listening stats", settings.statsEnabled) { settings.statsEnabled = it }
    toggle("Find music genres (iTunes)", settings.genres) { settings.genres = it }
    toggle("Up to 720p on mobile data", settings.saveData) { settings.saveData = it }
    dialog.showAtBottom(panel)
}
