//! User settings, kept in settings.json and edited from the panel in the page.

use crate::data_dir;
use serde_json::{Value, json};
use std::fs;

const CTRL: u8 = 1;
const ALT: u8 = 2;
const SHIFT: u8 = 4;

/// What a shortcut does, in the order of `Settings::keys`.
pub const ACTIONS: [&str; 3] = ["youtube", "music", "discord"];

/// A Windows virtual key with its modifiers.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Key {
    mods: u8,
    vk: u32,
}

impl Key {
    pub fn new(ctrl: bool, alt: bool, shift: bool, vk: u32) -> Self {
        Key { mods: ctrl as u8 * CTRL | alt as u8 * ALT | shift as u8 * SHIFT, vk }
    }

    fn parse(v: &Value) -> Option<Self> {
        let key = Key { mods: v["mods"].as_u64()? as u8 & 7, vk: v["vk"].as_u64()?.try_into().ok()? };
        key.allowed().then_some(key)
    }

    /// WebView2 only reports function keys and combinations with Ctrl or Alt. Editing keys and Alt+F4 stay free.
    fn allowed(self) -> bool {
        let function = (0x70..=0x87).contains(&self.vk);
        let plain = matches!(self.vk, 0x21..=0x28 | 0x30..=0x39 | 0x41..=0x5A | 0xBA..=0xC0 | 0xDB..=0xDE);
        let editing = self.mods == CTRL && matches!(self.vk, 0x41 | 0x43 | 0x56 | 0x58 | 0x59 | 0x5A);
        let close = self.mods & ALT != 0 && self.vk == 0x73;
        (function || plain && self.mods & (CTRL | ALT) != 0) && !editing && !close
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Settings {
    /// "system", "dark" or "light".
    pub theme: String,
    /// Off until the user asks for it: it shows other people what is being watched.
    pub discord: bool,
    /// Closing the window hides it to the system tray while playback continues.
    pub close_to_tray: bool,
    /// Off by default: fetches skip segments by hash prefix from SponsorBlock.
    pub sponsor_block: bool,
    /// Off by default: sends the title and artist of each song to LRCLIB.
    pub synced_lyrics: bool,
    /// Orders YouTube Music's autoplay list by what was played to the end or skipped.
    pub fresh_autoplay: bool,
    /// Shows comments that name a moment of the song when it gets there.
    pub timed_comments: bool,
    /// Smoothly fades volume in and out on play and pause.
    pub smooth_fade: bool,
    /// "low", "medium" or "high" (high requires YouTube Premium).
    pub audio_quality: String,
    /// Adapts accent and ambient colors to the current cover art.
    pub dynamic_color: bool,
    /// Seasonal theme: "auto", "off", or a specific season/holiday.
    pub season: String,
    /// Readability overlay opacity (40..=90%) over a custom background image.
    pub bg_dim: u8,
    /// Records local listening statistics (can be disabled or cleared anytime).
    pub stats_enabled: bool,
    /// Off by default: sends artist names to the iTunes catalog to find their genres.
    pub genres: bool,
    pub keys: [Key; 3],
}

impl Default for Settings {
    fn default() -> Self {
        let ctrl = |c: char| Key { mods: CTRL, vk: c as u32 };
        Settings {
            theme: "system".into(),
            discord: false,
            close_to_tray: true,
            sponsor_block: false,
            synced_lyrics: false,
            fresh_autoplay: true,
            timed_comments: true,
            smooth_fade: true,
            audio_quality: "medium".into(),
            dynamic_color: true,
            season: "auto".into(),
            bg_dim: 72,
            stats_enabled: true,
            genres: false,
            keys: [ctrl('1'), ctrl('2'), ctrl('D')],
        }
    }
}

impl Settings {
    pub fn load() -> Self {
        let mut s = Self::default();
        if let Some(v) = fs::read_to_string(path()).ok().and_then(|t| serde_json::from_str(&t).ok()) {
            s.change(&v);
        }
        s
    }

    pub fn save(&self) {
        let _ = fs::write(path(), self.to_json().to_string());
    }

    /// Takes over the valid fields of `v`. Two actions never share a key.
    pub fn change(&mut self, v: &Value) {
        if let Some(t @ ("system" | "dark" | "light")) = v["theme"].as_str() {
            self.theme = t.into();
        }
        if let Some(on) = v["discord"].as_bool() {
            self.discord = on;
        }
        if let Some(on) = v["closeToTray"].as_bool() {
            self.close_to_tray = on;
        }
        if let Some(on) = v["sponsorBlock"].as_bool() {
            self.sponsor_block = on;
        }
        if let Some(on) = v["syncedLyrics"].as_bool() {
            self.synced_lyrics = on;
        }
        if let Some(on) = v["freshAutoplay"].as_bool() {
            self.fresh_autoplay = on;
        }
        if let Some(on) = v["timedComments"].as_bool() {
            self.timed_comments = on;
        }
        if let Some(on) = v["smoothFade"].as_bool() {
            self.smooth_fade = on;
        }
        if let Some(q @ ("low" | "medium" | "high")) = v["audioQuality"].as_str() {
            self.audio_quality = q.into();
        }
        if let Some(on) = v["dynamicColor"].as_bool() {
            self.dynamic_color = on;
        }
        if let Some(s @ ("auto" | "off" | "christmas" | "newyear" | "winter" | "spring" | "summer" | "autumn" | "halloween")) = v["season"].as_str() {
            self.season = s.into();
        }
        if let Some(dim) = v["bgDim"].as_u64().filter(|d| (40..=90).contains(d)) {
            self.bg_dim = dim as u8;
        }
        if let Some(on) = v["statsEnabled"].as_bool() {
            self.stats_enabled = on;
        }
        if let Some(on) = v["genres"].as_bool() {
            self.genres = on;
        }
        let mut keys = self.keys;
        for (key, name) in keys.iter_mut().zip(ACTIONS) {
            *key = Key::parse(&v["keys"][name]).unwrap_or(*key);
        }
        if keys[0] != keys[1] && keys[0] != keys[2] && keys[1] != keys[2] {
            self.keys = keys;
        }
    }

    pub fn to_json(&self) -> Value {
        let keys: serde_json::Map<_, _> =
            ACTIONS.iter().zip(self.keys).map(|(n, k)| (n.to_string(), json!({ "mods": k.mods, "vk": k.vk }))).collect();
        json!({ "theme": self.theme, "discord": self.discord, "closeToTray": self.close_to_tray, "sponsorBlock": self.sponsor_block, "syncedLyrics": self.synced_lyrics, "freshAutoplay": self.fresh_autoplay, "timedComments": self.timed_comments, "smoothFade": self.smooth_fade, "audioQuality": self.audio_quality, "dynamicColor": self.dynamic_color, "season": self.season, "bgDim": self.bg_dim, "statsEnabled": self.stats_enabled, "genres": self.genres, "keys": keys })
    }
}

fn path() -> std::path::PathBuf {
    data_dir().join("settings.json")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_valid_changes() {
        let mut s = Settings::default();
        s.change(&json!({ "theme": "pink", "discord": "yes", "keys": { "youtube": { "mods": 0, "vk": 0x41 }, "music": { "mods": 1, "vk": 0x43 } } }));
        assert_eq!(s, Settings::default(), "bad theme, plain letter and Ctrl+C are refused");
        s.change(&json!({ "keys": { "music": { "mods": 1, "vk": 0x31 } } }));
        assert_eq!(s, Settings::default(), "Ctrl+1 is already used");

        s.change(&json!({ "theme": "light", "discord": true, "keys": { "music": { "mods": 0, "vk": 0x72 } } }));
        assert_eq!((s.theme.as_str(), s.discord, s.keys[1]), ("light", true, Key::new(false, false, false, 0x72)));
        let mut again = Settings::default();
        again.change(&s.to_json());
        assert_eq!(again, s);
    }
}
