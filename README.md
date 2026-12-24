<div align="center">

<img src="docs/icon.png" alt="YouTube Player icon" width="96" height="96">

# YouTube Player

**YouTube and YouTube Music in one lightweight Windows app, built to run next to your game.**

[Get started](#get-started) · [Performance](#performance) · [What changed](#what-changed-from-brave-rust) · [Credits](#credits)

<img src="docs/youtube-music.png" alt="YouTube Music open in YouTube Player" width="820" height="549">

</div>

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
<td><img src="docs/youtube.png" alt="Big Buck Bunny playing in YouTube Player" width="420" height="281"></td>
<td><img src="docs/youtube-music.png" alt="YouTube Music home in YouTube Player" width="420" height="281"></td>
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
- **Discord status:** show the song or video you are playing on your profile, and whether you use YouTube as Guest, Free, or Premium. It is off until you turn it on.
- **Shortcuts:** click one, then press the new keys.

| Default shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>1</kbd> | Open YouTube |
| <kbd>Ctrl</kbd> + <kbd>2</kbd> | Open YouTube Music |
| <kbd>Ctrl</kbd> + <kbd>D</kbd> | Discord status on or off |

The Discord status uses the local connection that Discord opens for games, so it also reaches other clients that offer the same connection, such as [Serein](https://github.com/ViceVerse-cz/Serein). It sends an update only when playback changes.

## Performance

<img src="docs/performance.svg" alt="Memory chart in MB for Brave, original Brave Rust, and YouTube Player. Music, minimized: 356, 338, 238. Music, visible: 405, 399, 291. Video, minimized: 482, 442, 321. Video, visible: 600, 501, 439." width="880" height="602">

Version 0.1.0, which still dropped hidden video to 144p, measured on 23 December 2026 on a Ryzen 5 5600G with 16 GB of RAM, integrated graphics, and Windows 11. Every app played the same song and the same video, signed out, in a separate test profile. YouTube Player figures and the Brave music figures are averages of two runs, the others are single runs.

The raw data is in [`benchmarks/results.csv`](benchmarks/results.csv), and [`benchmarks/`](benchmarks/README.md) explains how to repeat the test.

## What changed from Brave Rust

This project started as [brave-rust](https://github.com/normal88/brave-rust) by [normal88](https://github.com/normal88), a Brave-style browser written in Rust. We turned the full browser into a dedicated player, and `src/` went from 9,770 lines to 1,364.

```mermaid
flowchart LR
    A["brave-rust 0.3.0<br/>full browser"] --> B["Removed<br/>tabs, toolbar, bookmarks,<br/>history, downloads"]
    A --> C["Changed<br/>ad blocker,<br/>window, links"]
    B --> D["YouTube Player"]
    C --> D
    E["Added<br/>saver mode,<br/>no AV1"] --> D
```

| Area | Original Brave Rust | YouTube Player |
|---|---|---|
| **Pages** | One web page per tab, plus one for the toolbar | A single page |
| **Interface** | Custom tabs, address bar, and panels | A standard Windows window |
| **Browser features** | Bookmarks, history, downloads, Brave import | Removed |
| **Ad blocker** | 31 filter lists, engine kept in memory | 7 lists, YouTube rules only, engine released once the rules are built |
| **Network checks** | Every request goes through the app | Only 6 ad and tracker hosts |
| **When hidden** | No special handling | Stops drawing, lowers memory use |
| **Video codec** | Whatever YouTube picks, including AV1 | AV1 is refused so the GPU can decode VP9 or H.264 |
| **JavaScript** | Default settings | V8 tuned for a smaller heap |
| **Outside links** | Open in a new tab | Open in your default browser |

## Get started

**[Download the installer](https://github.com/ekslimau/YouTube-Player/releases/latest)** for Windows 10 or 11 (64-bit). It adds a desktop icon and needs no administrator rights. The installer is not code-signed, so Windows SmartScreen may show a warning.

### Build it yourself

You need Windows 10 or 11, [Rust](https://rustup.rs) (MSVC), and the C++ Build Tools with the Windows SDK.

```powershell
git clone https://github.com/ekslimau/YouTube-Player.git
cd YouTube-Player
cargo build --release
.\target\release\youtube-player.exe
```

To build the installer, install [Inno Setup](https://jrsoftware.org/isinfo.php) and compile [`installer/youtube-player.iss`](installer/youtube-player.iss) after the release build. It creates `target\installer\YouTube-Player-Setup.exe`, which adds desktop and Start menu shortcuts and an uninstaller, without administrator rights.

Sign-in data and cache are stored in `%LOCALAPPDATA%\YouTubeRingan`.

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
| [`src/autoplay.js`](src/autoplay.js) | Autoplay list sorted by what you finish and skip |
| [`src/comments.js`](src/comments.js) | Comments at their moment in the song |
| [`tests/pages.mjs`](tests/pages.mjs) | Check of the autoplay order and comment times, run with `node tests/pages.mjs` |
| [`src/home.js`](src/home.js) | YouTube Music banner, playlist covers, and the panel with the current song |
| [`src/settings.rs`](src/settings.rs) | Checks and saves the settings |
| [`src/presence.rs`](src/presence.rs) | Discord status |
| [`tools/build-resources.mjs`](tools/build-resources.mjs) | Rebuilds `assets/resources.json`, from Brave Rust |
| [`installer/`](installer/youtube-player.iss) | Windows installer script |
| [`benchmarks/`](benchmarks/README.md) | Performance script and results |

Changes are listed in the [changelog](CHANGELOG.md).

## Credits

- **[brave-rust](https://github.com/normal88/brave-rust)** by [normal88](https://github.com/normal88): the original project modified here, from commit [`e825138`](https://github.com/normal88/brave-rust/commit/e825138). It was published without a license, so rights to the original code remain with its author.
- **[adblock-rust](https://github.com/brave/adblock-rust)** by Brave: the ad blocking engine.
- **[uBlock Origin](https://github.com/gorhill/uBlock)** and **[EasyList](https://easylist.to)**: scriptlets and filter rules.
- **[wry](https://github.com/tauri-apps/wry)** and **[tao](https://github.com/tauri-apps/tao)** by Tauri: the window and WebView2 bindings.

Component licenses are listed in [THIRD_PARTY_NOTICES](assets/THIRD_PARTY_NOTICES.md). This project is not affiliated with YouTube, Google, Spotify, or Brave Software.
