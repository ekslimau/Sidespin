<div align="center">

<img src="docs/icon.png" alt="Sidespin icon" width="96" height="96">

# Sidespin

**YouTube and YouTube Music in one lightweight app, built to run next to your game. For Windows, with a first version for Android.**

[Get started](#get-started) · [Android](#android) · [Performance](#performance) · [Credits](#credits)

<img src="docs/youtube-music.png" alt="YouTube Music open in Sidespin" width="820" height="549">

</div>

Sidespin is the new name of YouTube Player. The Windows installer replaces the old version and keeps your sign-in and settings.

## The music plays on, the drawing stops

<img src="docs/saver-mode.svg" alt="Animation: a fullscreen game covers the player, frames drawn fall from 289 to 0, and the music keeps playing" width="880" height="420">

When the window is minimized or covered by a fullscreen game, the player stops drawing and lowers its memory use. The sound plays on without a break, and the picture returns when you do. The player never opens or touches the game process. It only reads the size of the window in front.

The frame counts come from YouTube Music, visible and then minimized. Covering was tested with a simulated fullscreen window.

## Two services, one page

<table>
<tr>
<td align="center"><kbd>Ctrl</kbd> + <kbd>1</kbd><br><b>YouTube</b></td>
<td align="center"><kbd>Ctrl</kbd> + <kbd>2</kbd><br><b>YouTube Music</b></td>
</tr>
<tr>
<td><img src="docs/youtube.png" alt="Big Buck Bunny playing in Sidespin" width="420" height="281"></td>
<td><img src="docs/youtube-music.png" alt="YouTube Music home in Sidespin" width="420" height="281"></td>
</tr>
</table>

Click **YouTube** or **Music** in the top bar, or use the shortcuts. Both share the same page, so they never use memory at the same time.

## Settings

<img src="docs/settings.png" alt="Settings panel with the theme, the YouTube Music look, the Discord status, and three shortcuts" width="820" height="549">

The gear button next to the switch opens the settings:

- **Theme:** follow Windows, dark, or light. It changes at once, without stopping the video. YouTube Music only has a dark theme.
- **Look:** choose Record Shop (records on wooden shelves, a turntable for songs, a wooden television for videos), Spotify, Seasonal (a soft gradient with decorations that follow the time of year), or Original for each service.
- **Lyrics that follow the song:** the Lyrics tab of YouTube Music highlights the current line, and a click on a line jumps to it. It is off until you turn it on, because it looks up each song on [LRCLIB](https://lrclib.net) by title and artist. When LRCLIB only has the words without times, they are shown as plain text for songs that have no lyrics on YouTube Music.
- **Font:** three choices for Record Shop and four for Seasonal. Each one changes the titles and the small text.
- **Music autoplay that learns my taste:** sorts the automatic list by the artists you finish and skip, keeps songs by one artist apart, and leaves out songs you heard in the last day or skipped in the last two weeks. The history stays on your computer.
- **Comments at their moment in the song:** in YouTube Music, a comment that names a time, such as "1:51", appears when the song gets there.
- **Your Stats:** the chart button shows your top songs, artists, and videos with their covers, and the records you collected for milestones. The stats stay on your computer. Top genres are off until you turn them on, because artist names are sent to the iTunes catalog.
- **Discord status:** show the song or video you are playing on your profile, and whether you use YouTube as Guest, Free, or Premium. It is off until you turn it on.
- **Shortcuts:** click one, then press the new keys.

| Default shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>1</kbd> | Open YouTube |
| <kbd>Ctrl</kbd> + <kbd>2</kbd> | Open YouTube Music |
| <kbd>Ctrl</kbd> + <kbd>D</kbd> | Discord status on or off |

The Discord status uses the local connection that Discord opens for games, so it also reaches other clients that offer the same connection, such as [Serein](https://github.com/ViceVerse-cz/Serein). It sends an update only when playback changes.

## Android

<img src="docs/android.png" alt="Sidespin on a phone: a song on a turntable in the Record Shop look, and the same song in the Spotify look" width="438" height="450">

The Android app is a first version. It has the ad blocker and the same four looks, and it adds what a phone needs:

- **Music in the background:** the song plays on when you leave the app, with controls in the notification.
- **Less mobile data:** videos stop at 720p on mobile data. The switch is in the settings, at the top right.
- **Smaller picture while hidden:** after 10 seconds in the background a video drops to 144p, and returns to its quality when you come back.
- **Lyrics that follow the song**, off until you turn them on.

The Discord status, Your Stats, learning autoplay, and timed comments are only in the Windows app. So far it has been tested on one phone, a Redmi Note 14 Pro 5G with Android 15. Signing in with Google has not been tested yet.

## Performance

<img src="docs/performance.svg" alt="Memory chart in MB for Brave, original Brave Rust, and Sidespin. Music, minimized: 356, 338, 238. Music, visible: 405, 399, 291. Video, minimized: 482, 442, 321. Video, visible: 600, 501, 439." width="880" height="602">

Version 0.1.0, which still dropped hidden video to 144p, measured on 23 December 2026 on a Ryzen 5 5600G with 16 GB of RAM, integrated graphics, and Windows 11. Every app played the same song and the same video, signed out, in a separate test profile. Sidespin figures and the Brave music figures are averages of two runs, the others are single runs.

The raw data is in [`benchmarks/results.csv`](benchmarks/results.csv), and [`benchmarks/`](benchmarks/README.md) explains how to repeat the test.

## Get started

Both apps are on the **[download page](https://github.com/ekslimau/Sidespin/releases/latest)**.

**Windows 10 or 11 (64-bit):** run `Sidespin-Setup.exe`. It adds a desktop icon and needs no administrator rights. The installer is not code-signed, so Windows SmartScreen may show a warning.

**Android 8 or newer (64-bit ARM):** open `Sidespin.apk` on the phone and allow the install when Android asks. The app is not on Google Play.

**Updates:** both apps look for a new version on GitHub at the start and once a day. On Windows, the Update button downloads and installs it. On Android, Sidespin offers the download, and you open the file as you did the first time.

### Build it yourself

You need Windows 10 or 11, [Rust](https://rustup.rs) (MSVC), and the C++ Build Tools with the Windows SDK.

```powershell
git clone https://github.com/ekslimau/Sidespin.git
cd Sidespin
cargo build --release
.\target\release\sidespin.exe
```

To build the installer, install [Inno Setup](https://jrsoftware.org/isinfo.php) and compile [`installer/sidespin.iss`](installer/sidespin.iss) after the release build. It creates `target\installer\Sidespin-Setup.exe`, which adds desktop and Start menu shortcuts and an uninstaller, without administrator rights.

For Android, run `android/build.sh` in Git Bash. The first lines of the file list the tools it needs.

Sign-in data and cache are stored in `%LOCALAPPDATA%\YouTubeRingan`. The folder keeps its name from before the app was called Sidespin, so nobody has to sign in again.

## Inside the repository

| Path | Contents |
|---|---|
| [`src/main.rs`](src/main.rs) | Window, event loop, and saver mode |
| [`src/player.rs`](src/player.rs) | Shortcuts, link rules, ad host blocking, fullscreen game detection |
| [`src/shields.rs`](src/shields.rs) | Turns filter rules into a single page script |
| [`src/page.js`](src/page.js) | Refuses AV1, prevents the "Leave site?" dialog, reports what is playing |
| [`src/ui.js`](src/ui.js) | Service switch and settings panel |
| [`src/spotify.js`](src/spotify.js) | Spotify look, and the layout shared by the YouTube Music looks |
| [`src/store.js`](src/store.js) | Record Shop look |
| [`src/youtube.js`](src/youtube.js) | Seasonal look |
| [`src/fonts.js`](src/fonts.js) | Fonts of Record Shop and Seasonal |
| [`src/lyrics.js`](src/lyrics.js), [`src/lyrics.rs`](src/lyrics.rs) | Lyrics that follow the song |
| [`src/stats.rs`](src/stats.rs), [`src/stats.js`](src/stats.js), [`src/genres.rs`](src/genres.rs) | Your Stats, and the genres of artists |
| [`src/autoplay.js`](src/autoplay.js) | Autoplay list sorted by what you finish and skip |
| [`src/comments.js`](src/comments.js) | Comments at their moment in the song |
| [`tests/pages.mjs`](tests/pages.mjs) | Check of the autoplay order and comment times, run with `node tests/pages.mjs` |
| [`src/home.js`](src/home.js) | YouTube Music banner, playlist covers, and the panel with the current song |
| [`src/settings.rs`](src/settings.rs) | Checks and saves the settings |
| [`src/presence.rs`](src/presence.rs) | Discord status |
| [`tools/build-resources.mjs`](tools/build-resources.mjs) | Rebuilds `assets/resources.json` |
| [`android/`](android) | Android app, which shares the looks, the lyrics, and the ad blocker |
| [`installer/`](installer/sidespin.iss) | Windows installer script |
| [`benchmarks/`](benchmarks/README.md) | Performance script and results |

Changes are listed in the [changelog](CHANGELOG.md).

## Credits

- **[adblock-rust](https://github.com/brave/adblock-rust)** by Brave: the ad blocking engine.
- **[uBlock Origin](https://github.com/gorhill/uBlock)** and **[EasyList](https://easylist.to)**: scriptlets and filter rules.
- **[wry](https://github.com/tauri-apps/wry)** and **[tao](https://github.com/tauri-apps/tao)** by Tauri: the window and WebView2 bindings.

Component licenses are listed in [THIRD_PARTY_NOTICES](assets/THIRD_PARTY_NOTICES.md). This project is not affiliated with YouTube, Google, Spotify, or Brave Software.
