# Changelog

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
