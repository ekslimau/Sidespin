# Changelog

## 0.6.1.1, hotfix (24 December 2026)

### Changed
- Synced lyrics go back to the song on every new line, also after you scrolled away or while the mouse is over them, on Windows and Android.
- In the background, synced lyrics are off: the lyrics of a new song are looked up when you open the app again.
- The update check understands a fourth number. Versions before this one do not, so they do not offer this hotfix.

## 0.6.1 (24 December 2026)

### Fixed
- Your Stats shows the pictures of the channels and artists, not the cover of their most played video or song.
- Your Stats finds the covers of songs and videos that version 0.5.0 recorded without one.
- A long title in the banner on the home page no longer shows a cut-off third line.
- Synced lyrics start when the tab is opened in the middle of a song. On a phone they follow the song again a few seconds after a touch.

## 0.6.0 (24 December 2026)

### Added
- Android: Your Stats, with the same songs, artists, genres, and records as on the PC. The chart button in the top bar opens it.
- Windows: an Update button in the top bar downloads and installs a new version, and then opens it.
- Android: Sidespin tells you when a new version is out and offers the download.

### Fixed
- Android: YouTube Music no longer shows "Open App".
- Android: the screen can turn off by itself during a song. It still stays on during a video.
- Android: less work for the processor while the app is hidden or the screen is off.

## 0.5.1 (24 December 2026)

### Changed
- Your Stats shows covers: the most played song as a record, artists and channels as round pictures, and videos as thumbnails.
- Achievements are colored records that you collect, with a ring that fills up for the ones to come.

### Added
- Top categories for videos, and top genres for music. Genres are off until you turn them on, because artist names are sent to the iTunes catalog.

## 0.5.0 (24 December 2026)

YouTube Player is now **Sidespin**, with a new icon. The installer replaces the old version and keeps your sign-in and settings.

### Added
- First Android app, with the ad blocker, music in the background, the four looks, lyrics that follow the song, and less data use on mobile networks.
- Record Shop look for YouTube and YouTube Music: records on wooden shelves, a turntable for songs, and a wooden television for videos. YouTube Music starts with it.
- YouTube and YouTube Music now offer the same looks: Record Shop, Spotify, Seasonal, and Original. The Spotify look has a banner, playlist covers, and a panel with the current song.
- Seasonal decorations for the whole year.
- Lyrics that follow the song, in the Lyrics tab of YouTube Music. Off by default, because the title and artist of each song are sent to LRCLIB.
- When LRCLIB only has the words without times, they are shown for songs that have no lyrics on YouTube Music.
- A choice of fonts: three for Record Shop and four for Seasonal.
- **Music autoplay that learns my taste** sorts the automatic list by the artists you finish and skip, and leaves out songs you heard or skipped lately. On by default. The history stays on your computer.
- **Comments at their moment in the song** shows a comment that names a time when the song gets there. YouTube Music only, on by default.
- Your Stats, with top songs and artists, listening time, and milestones. Stored only on your computer.
- Optional sponsor skipping with SponsorBlock, custom background, audio quality, fade on play and pause, colors from the cover art, and hiding to the tray on close.
- The player resumes the last track and position, dismisses "Still watching?" prompts, and tells you about a new release.

### Changed
- The YouTube volume slider moves in 1% steps and is quieter at the low end.

### Fixed
- In YouTube Music, the player bar no longer stays hidden after the window was made very narrow and wide again.

## 0.4.0 (23 December 2026)

### Added
- YouTube Music has a new look modelled on Spotify: rounded panels, green accents, and the playback buttons above the progress bar in the middle. It is on by default. Choose **Original** under **YouTube Music look** in the settings to go back.
- YouTube has a soft gradient background. From 1 December to 1 January it also has Christmas decorations at the edges. Choose **Original** under **YouTube look** in the settings to go back.

### Changed
- Changing the theme on YouTube no longer reloads the page. The video plays on and the settings stay open.
- YouTube's ambient mode, the glow around a video, is hidden with the new background.

### Fixed
- The sound no longer cuts out for about half a second when a game covers the player or when you return to it. The switch to 144p caused it and is gone. A hidden 1080p video uses about 50 MB more memory than before.
- The Discord status for a YouTube video no longer replaces the game or app you are using in Serein. It now appears beside it as "Listening to", like YouTube Music.
- On the YouTube Music search page, the search box no longer lies over the service switch.

## 0.2.2 (23 December 2026)

### Fixed
- The Discord status could stay on the previous song when tracks played without a gap.

## 0.2.1 (23 December 2026)

### Changed
- New icon for the app, the shortcuts, and the installer.

## 0.2.0 (23 December 2026)

### Added
- Buttons in the top bar to switch between YouTube and YouTube Music.
- Settings panel for the theme, the shortcuts, and the Discord status.
- Optional Discord status for the current song or video, with the account type (Guest, Free, or Premium). Off by default.

## 0.1.0 (23 December 2026)

First version, modified from [brave-rust 0.3.0](https://github.com/normal88/brave-rust).

### Added
- Switch services with `Ctrl+1` (YouTube) and `Ctrl+2` (YouTube Music). The last one used is remembered.
- Saver mode when the window is minimized or covered by a fullscreen game.
- Video drops to 144p while hidden, then returns to your previous setting.
- AV1 is refused so the GPU can decode video.
- Performance test script and results.

### Changed
- The ad blocker loads YouTube rules only and refreshes them daily.
- Links outside YouTube open in the default browser.

### Removed
- Tabs, address bar, bookmarks, history, downloads, settings, and Brave import.

### Fixed
- Hiding the page is retried if it fails.
- The "Leave site?" dialog no longer blocks `Ctrl+1` while a song plays.
- A saved quality such as 1080p is kept after the window was minimized or covered.
