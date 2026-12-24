//! Local-only playback statistics: tracks listening time, play counts, sessions, top songs and artists.
//! Songs (YouTube Music) and videos (YouTube) are stored separately because YouTube "artists" are channels.

use crate::data_dir;
use serde_json::{Map, Value, json};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

/// Minimum active playback seconds before a track counts as a play.
const PLAY_THRESHOLD_SECS: u64 = 30;
/// Gap between active playback moments that starts a new listening session (30 minutes).
const SESSION_GAP_SECS: u64 = 30 * 60;
/// Cap any single elapsed slice so system sleep or clock jumps never inflate totals.
const MAX_STEP_SECS: u64 = 600;

#[derive(Clone, Debug, Default, PartialEq)]
struct Entry {
    title: String,
    artist: String,
    plays: u64,
    seconds: u64,
    /// Address of the cover, empty when unknown.
    art: String,
    /// YouTube's own category. Only videos have a useful one.
    category: String,
}

#[derive(Clone, Debug, Default, PartialEq)]
struct ArtistEntry {
    name: String,
    plays: u64,
    seconds: u64,
    /// None until it was looked up, empty when the catalog does not know the artist.
    genre: Option<String>,
    /// Address of the picture of the artist or channel, empty when unknown.
    art: String,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Bucket {
    pub seconds: u64,
    pub plays: u64,
    pub sessions: u64,
    pub last_active: u64,
    tracks: HashMap<String, Entry>,
    artists: HashMap<String, ArtistEntry>,
}

#[derive(Clone, Debug, PartialEq)]
struct ActiveTrack {
    music: bool,
    play_id: u64,
    title: String,
    artist: String,
    art: String,
    category: String,
    accumulated: u64,
    counted: bool,
    running_since: Option<u64>,
}

#[derive(Clone, Debug, Default)]
pub struct Stats {
    pub music: Bucket,
    pub video: Bucket,
    active: Option<ActiveTrack>,
    dirty: bool,
}

pub fn now_unix() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

fn stats_path() -> PathBuf {
    data_dir().join("stats.json")
}

impl Stats {
    pub fn load() -> Self {
        let Ok(raw) = fs::read_to_string(stats_path()) else { return Self::default() };
        let Ok(v) = serde_json::from_str::<Value>(&raw) else { return Self::default() };
        Self::from_json(&v)
    }

    pub fn save(&mut self) {
        if !self.dirty {
            return;
        }
        let tmp = stats_path().with_extension("tmp");
        if fs::write(&tmp, self.to_storage_json().to_string()).is_ok() {
            let _ = fs::rename(&tmp, stats_path());
            self.dirty = false;
        }
    }

    pub fn clear(&mut self) {
        self.music = Bucket::default();
        self.video = Bucket::default();
        self.active = None;
        self.dirty = false;
        let _ = fs::remove_file(stats_path());
    }

    pub fn on_report(&mut self, playing: &Value, enabled: bool, now: u64) {
        if !enabled {
            self.pause(now);
            return;
        }
        let Some(music) = playing["music"].as_bool() else {
            self.pause(now);
            return;
        };
        let Some(title) = clean_text(playing["title"].as_str()) else {
            self.pause(now);
            return;
        };
        let artist = clean_text(playing["artist"].as_str()).unwrap_or_else(|| "Unknown".into());
        let play_id = playing["playId"].as_u64().unwrap_or(0);
        let art = playing["art"].as_str().filter(|u| valid_art(u)).unwrap_or_default().to_string();
        let category = clean_text(playing["category"].as_str()).filter(|_| !music).unwrap_or_default();

        let same_play = self.active.as_ref().is_some_and(|a| {
            a.music == music && a.title == title && a.artist == artist && (play_id == 0 || a.play_id == play_id)
        });

        if same_play {
            self.settle_active(now);
            if let Some(a) = self.active.as_mut() {
                if a.running_since.is_none() {
                    a.running_since = Some(now);
                }
                // Both can arrive after the first report of a song.
                if !art.is_empty() {
                    a.art = art;
                }
                if !category.is_empty() {
                    a.category = category;
                }
            }
        } else {
            self.settle_active(now);
            self.active = Some(ActiveTrack {
                music,
                play_id,
                title,
                artist,
                art,
                category,
                accumulated: 0,
                counted: false,
                running_since: Some(now),
            });
        }
        self.save();
    }

    pub fn pause(&mut self, now: u64) {
        self.settle_active(now);
        if let Some(a) = self.active.as_mut() {
            a.running_since = None;
        }
        self.save();
    }

    pub fn flush(&mut self, now: u64) {
        self.settle_active(now);
        self.save();
    }

    /// Counts playback so far. Called every few seconds while playing, so it leaves saving to the next event.
    pub fn settle_active(&mut self, now: u64) {
        let Some(active) = self.active.as_mut() else { return };
        let Some(since) = active.running_since else { return };
        let delta = now.saturating_sub(since).min(MAX_STEP_SECS);
        active.running_since = Some(now);
        if delta == 0 {
            return;
        }
        let bucket = if active.music { &mut self.music } else { &mut self.video };
        if bucket.sessions == 0 || (bucket.last_active > 0 && since.saturating_sub(bucket.last_active) > SESSION_GAP_SECS) {
            bucket.sessions += 1;
        }
        bucket.seconds += delta;
        bucket.last_active = now;

        let track_key = format!("{}\0{}", active.title, active.artist);
        let track = bucket.tracks.entry(track_key).or_insert_with(|| Entry {
            title: active.title.clone(),
            artist: active.artist.clone(),
            ..Entry::default()
        });
        track.seconds += delta;
        if !active.art.is_empty() {
            track.art.clone_from(&active.art);
        }
        if !active.category.is_empty() {
            track.category.clone_from(&active.category);
        }

        let artist_entry = bucket.artists.entry(active.artist.clone()).or_insert_with(|| ArtistEntry {
            name: active.artist.clone(),
            ..ArtistEntry::default()
        });
        artist_entry.seconds += delta;

        active.accumulated += delta;
        if !active.counted && active.accumulated >= PLAY_THRESHOLD_SECS {
            active.counted = true;
            bucket.plays += 1;
            track.plays += 1;
            artist_entry.plays += 1;
        }
        self.dirty = true;
    }

    pub fn summary_json(&mut self, now: u64) -> Value {
        self.settle_active(now);
        self.save();
        json!({
            "music": self.music.summary_json(),
            "video": self.video.summary_json(),
            "achievements": self.achievements_json(),
        })
    }

    /// The artists heard most that were not looked up yet. Few at a time: the catalog allows about 20 requests a minute.
    pub fn artists_without_genre(&self) -> Vec<String> {
        let mut artists: Vec<_> = self.music.artists.values().filter(|a| a.genre.is_none() && a.seconds >= PLAY_THRESHOLD_SECS).collect();
        artists.sort_by_key(|a| std::cmp::Reverse(a.seconds));
        artists.into_iter().take(8).map(|a| a.name.clone()).collect()
    }

    pub fn set_genres(&mut self, found: Vec<(String, String)>) {
        for (artist, genre) in found {
            if let Some(a) = self.music.artists.get_mut(&artist) {
                a.genre = Some(genre);
                self.dirty = true;
            }
        }
    }

    /// What the page found for songs and videos without a cover, and for artists and channels without a picture.
    pub fn set_pictures(&mut self, found: &Value) {
        for f in found["faces"].as_array().into_iter().flatten() {
            let (Some(name), Some(art)) = (f["name"].as_str(), f["art"].as_str()) else { continue };
            let bucket = if f["music"] == true { &mut self.music } else { &mut self.video };
            if let Some(a) = bucket.artists.get_mut(name).filter(|_| valid_art(art)) {
                a.art = art.into();
                self.dirty = true;
            }
        }
        for c in found["covers"].as_array().into_iter().flatten() {
            let (Some(title), Some(artist), Some(art)) = (c["title"].as_str(), c["artist"].as_str(), c["art"].as_str()) else { continue };
            let bucket = if c["music"] == true { &mut self.music } else { &mut self.video };
            if let Some(t) = bucket.tracks.get_mut(&format!("{title}\0{artist}")).filter(|t| t.art.is_empty() && valid_art(art)) {
                t.art = art.into();
                self.dirty = true;
            }
        }
    }

    pub fn achievements_json(&self) -> Value {
        let total_secs = self.music.seconds + self.video.seconds;
        let total_plays = self.music.plays + self.video.plays;
        let total_sessions = self.music.sessions + self.video.sessions;
        let unique_artists = self.music.artists.values().filter(|a| a.plays > 0).count() as u64;
        let max_track_plays = self.music.tracks.values().map(|t| t.plays).max().unwrap_or(0);

        let item = |id: &str, title: &str, desc: &str, current: u64, target: u64, unit: &str| {
            json!({
                "id": id,
                "title": title,
                "desc": desc,
                "current": current.min(target),
                "target": target,
                "unlocked": current >= target,
                "unit": unit,
            })
        };
        json!([
            item("first_play", "First Track", "Finish your first 30-second play", total_plays, 1, "plays"),
            item("hours_1", "1 Hour", "Listen or watch for 1 hour", total_secs, 3600, "hours"),
            item("hours_10", "10 Hours", "Reach 10 hours of playback", total_secs, 36000, "hours"),
            item("hours_50", "50 Hours", "Reach 50 hours of playback", total_secs, 180000, "hours"),
            item("hours_100", "100 Hours", "Reach 100 hours of playback", total_secs, 360000, "hours"),
            item("hours_500", "500 Hours", "Reach 500 hours of playback", total_secs, 1800000, "hours"),
            item("plays_100", "100 Plays", "Play 100 tracks or videos", total_plays, 100, "plays"),
            item("plays_1000", "1,000 Plays", "Play 1,000 tracks or videos", total_plays, 1000, "plays"),
            item("artists_25", "25 Artists", "Listen to 25 different music artists", unique_artists, 25, "artists"),
            item("repeat_10", "On Repeat", "Play a single song 10 times", max_track_plays, 10, "plays"),
            item("sessions_20", "Regular", "Complete 20 listening sessions", total_sessions, 20, "sessions"),
        ])
    }

    fn to_storage_json(&self) -> Value {
        json!({
            "music": self.music.to_storage_json(),
            "video": self.video.to_storage_json(),
        })
    }

    fn from_json(v: &Value) -> Self {
        Self {
            music: Bucket::from_json(&v["music"]),
            video: Bucket::from_json(&v["video"]),
            active: None,
            dirty: false,
        }
    }
}

impl Bucket {
    fn summary_json(&self) -> Value {
        let mut tracks: Vec<&Entry> = self.tracks.values().filter(|t| t.plays > 0 || t.seconds >= PLAY_THRESHOLD_SECS).collect();
        tracks.sort_by(|a, b| b.plays.cmp(&a.plays).then(b.seconds.cmp(&a.seconds)));
        tracks.truncate(5);

        let mut artists: Vec<&ArtistEntry> = self.artists.values().filter(|a| a.plays > 0 || a.seconds >= PLAY_THRESHOLD_SECS).collect();
        artists.sort_by(|a, b| b.plays.cmp(&a.plays).then(b.seconds.cmp(&a.seconds)));
        artists.truncate(5);

        let mut genres: HashMap<&str, u64> = HashMap::new();
        for (name, seconds) in self
            .artists
            .values()
            .filter_map(|a| Some((a.genre.as_deref()?, a.seconds)))
            .chain(self.tracks.values().map(|t| (t.category.as_str(), t.seconds)))
            .filter(|(name, _)| !name.is_empty())
        {
            *genres.entry(name).or_default() += seconds;
        }
        let mut genres: Vec<_> = genres.into_iter().collect();
        genres.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
        // Stands in for the picture of an artist, and leads to the picture of a channel.
        let artist_art = |name: &str| {
            self.tracks.values().filter(|t| t.artist == name && !t.art.is_empty()).max_by_key(|t| (t.plays, t.seconds)).map_or("", |t| t.art.as_str())
        };

        // What the panel shows without a cover. Version 0.5.0 did not record them.
        let mut coverless: Vec<&Entry> = tracks.iter().copied().filter(|t| t.art.is_empty()).collect();
        for a in artists.iter().filter(|a| artist_art(&a.name).is_empty()) {
            let best = self.tracks.values().filter(|t| t.artist == a.name).max_by_key(|t| (t.plays, t.seconds));
            coverless.extend(best.filter(|b| !tracks.contains(b)));
        }

        let avg_session = if self.sessions > 0 { self.seconds / self.sessions } else { 0 };
        json!({
            "seconds": self.seconds,
            "plays": self.plays,
            "sessions": self.sessions,
            "avgSession": avg_session,
            "coverless": coverless.iter().map(|t| json!({ "title": t.title, "artist": t.artist })).collect::<Vec<_>>(),
            "topTracks": tracks.iter().map(|t| json!({
                "title": t.title, "artist": t.artist, "plays": t.plays, "seconds": t.seconds, "art": t.art
            })).collect::<Vec<_>>(),
            "topArtists": artists.iter().map(|a| json!({
                "name": a.name, "plays": a.plays, "seconds": a.seconds, "art": a.art, "cover": artist_art(&a.name)
            })).collect::<Vec<_>>(),
            "genres": genres.iter().map(|(name, seconds)| json!({ "name": name, "seconds": seconds })).collect::<Vec<_>>(),
        })
    }

    fn to_storage_json(&self) -> Value {
        let tracks: Map<String, Value> = self
            .tracks
            .iter()
            .map(|(k, t)| (k.clone(), json!({ "title": t.title, "artist": t.artist, "plays": t.plays, "seconds": t.seconds, "art": t.art, "category": t.category })))
            .collect();
        let artists: Map<String, Value> = self
            .artists
            .iter()
            .map(|(k, a)| (k.clone(), json!({ "name": a.name, "plays": a.plays, "seconds": a.seconds, "genre": a.genre, "art": a.art })))
            .collect();
        json!({
            "seconds": self.seconds,
            "plays": self.plays,
            "sessions": self.sessions,
            "lastActive": self.last_active,
            "tracks": tracks,
            "artists": artists,
        })
    }

    fn from_json(v: &Value) -> Self {
        let mut b = Bucket {
            seconds: v["seconds"].as_u64().unwrap_or(0),
            plays: v["plays"].as_u64().unwrap_or(0),
            sessions: v["sessions"].as_u64().unwrap_or(0),
            last_active: v["lastActive"].as_u64().unwrap_or(0),
            tracks: HashMap::new(),
            artists: HashMap::new(),
        };
        if let Some(obj) = v["tracks"].as_object() {
            for (k, t) in obj {
                if let (Some(title), Some(artist)) = (t["title"].as_str(), t["artist"].as_str()) {
                    b.tracks.insert(
                        k.clone(),
                        Entry {
                            title: title.into(),
                            artist: artist.into(),
                            plays: t["plays"].as_u64().unwrap_or(0),
                            seconds: t["seconds"].as_u64().unwrap_or(0),
                            art: t["art"].as_str().filter(|u| valid_art(u)).unwrap_or_default().into(),
                            category: t["category"].as_str().unwrap_or_default().into(),
                        },
                    );
                }
            }
        }
        if let Some(obj) = v["artists"].as_object() {
            for (k, a) in obj {
                if let Some(name) = a["name"].as_str() {
                    b.artists.insert(
                        k.clone(),
                        ArtistEntry {
                            name: name.into(),
                            plays: a["plays"].as_u64().unwrap_or(0),
                            seconds: a["seconds"].as_u64().unwrap_or(0),
                            genre: a["genre"].as_str().map(str::to_string),
                            art: a["art"].as_str().filter(|u| valid_art(u)).unwrap_or_default().into(),
                        },
                    );
                }
            }
        }
        b
    }
}

/// Covers come from YouTube's own picture servers.
fn valid_art(url: &str) -> bool {
    let host = url.strip_prefix("https://").and_then(|u| u.split('/').next()).unwrap_or_default();
    url.len() <= 300 && [".ytimg.com", ".googleusercontent.com", ".ggpht.com"].iter().any(|h| host.ends_with(h))
}

fn clean_text(raw: Option<&str>) -> Option<String> {
    let s: String = raw?.chars().filter(|c| !c.is_control()).collect();
    let trimmed = s.trim();
    if trimmed.is_empty() { None } else { Some(trimmed.chars().take(160).collect()) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_play_after_30s_ignores_pause_and_handles_repeat() {
        let mut s = Stats::default();
        let track1 = json!({ "music": true, "title": "Blue", "artist": "Kai", "playId": 1 });
        s.on_report(&track1, true, 1000);
        // Pause after 20s: not counted as a play yet.
        s.on_report(&Value::Null, true, 1020);
        assert_eq!((s.music.seconds, s.music.plays, s.music.sessions), (20, 0, 1));

        // 5 minutes paused must not add listening time or start a new session.
        s.on_report(&track1, true, 1320);
        s.on_report(&Value::Null, true, 1335);
        assert_eq!((s.music.seconds, s.music.plays, s.music.sessions), (35, 1, 1));

        // Repeating the same song with a new playId counts a second play after 30s.
        let repeat = json!({ "music": true, "title": "Blue", "artist": "Kai", "playId": 2 });
        s.on_report(&repeat, true, 1340);
        s.on_report(&Value::Null, true, 1380);
        assert_eq!((s.music.seconds, s.music.plays, s.music.sessions), (75, 2, 1));

        // Gap > 30 minutes starts session #2.
        let later = json!({ "music": true, "title": "Other", "artist": "Mina", "playId": 3 });
        s.on_report(&later, true, 3500);
        s.on_report(&Value::Null, true, 3545);
        assert_eq!((s.music.seconds, s.music.plays, s.music.sessions), (120, 3, 2));

        // YouTube videos stay separated from music.
        let vid = json!({ "music": false, "title": "Tutorial", "artist": "DevChannel", "playId": 4 });
        s.on_report(&vid, true, 3600);
        s.on_report(&Value::Null, true, 3650);
        assert_eq!((s.video.seconds, s.video.plays, s.video.sessions), (50, 1, 1));
        assert_eq!(s.music.plays, 3);

        // Round-trip serialization preserves buckets.
        let restored = Stats::from_json(&s.to_storage_json());
        assert_eq!(restored.music, s.music);
        assert_eq!(restored.video, s.video);
    }

    #[test]
    fn fills_in_missing_covers_only() {
        let mut s = Stats::default();
        s.on_report(&json!({ "music": true, "title": "Old", "artist": "Kai", "playId": 1 }), true, 1000);
        s.on_report(&json!({ "music": true, "title": "New", "artist": "Mina", "playId": 2, "art": "https://yt3.googleusercontent.com/new" }), true, 1040);
        s.on_report(&Value::Null, true, 1080);
        assert_eq!(s.music.summary_json()["coverless"], json!([{ "title": "Old", "artist": "Kai" }]));
        s.set_pictures(&json!({ "covers": [
            { "music": true, "title": "Old", "artist": "Kai", "art": "https://example.com/x.jpg" },
            { "music": true, "title": "New", "artist": "Mina", "art": "https://yt3.googleusercontent.com/other" },
            { "music": true, "title": "Unknown", "artist": "Kai", "art": "https://yt3.googleusercontent.com/x" },
        ], "faces": [{ "music": true, "name": "Kai", "art": "https://yt3.ggpht.com/kai" }, { "music": true, "name": "Nobody", "art": "https://yt3.ggpht.com/x" }] }));
        assert_eq!((s.music.artists["Kai"].art.as_str(), s.music.artists.len()), ("https://yt3.ggpht.com/kai", 2));
        assert_eq!(Stats::from_json(&s.to_storage_json()).music, s.music);
        assert_eq!(s.music.summary_json()["coverless"].as_array().unwrap().len(), 1);
        s.set_pictures(&json!({ "covers": [{ "music": true, "title": "Old", "artist": "Kai", "art": "https://yt3.googleusercontent.com/old" }] }));
        assert_eq!(s.music.summary_json()["coverless"], json!([]));
        assert_eq!(s.music.tracks["New\0Mina"].art, "https://yt3.googleusercontent.com/new");
        assert_eq!(s.music.tracks.len(), 2);
    }

    #[test]
    fn keeps_covers_and_adds_up_genres() {
        let mut s = Stats::default();
        let song = |title: &str, art: &str| json!({ "music": true, "title": title, "artist": "Kai", "art": art, "category": "Music", "playId": 1 });
        s.on_report(&song("Blue", "https://lh3.googleusercontent.com/a=w544-h544"), true, 1000);
        s.on_report(&song("Red", "https://evil.example/a.jpg"), true, 1040);
        s.on_report(&json!({ "music": false, "title": "Clip", "artist": "Kai", "category": "Gaming", "playId": 2 }), true, 1100);
        s.on_report(&Value::Null, true, 1150);
        assert_eq!(s.artists_without_genre(), ["Kai"]);
        s.set_genres(vec![("Kai".into(), "K-Pop".into())]);
        assert!(s.artists_without_genre().is_empty());
        let v = Stats::from_json(&s.to_storage_json()).summary_json(1150);
        assert_eq!(v["music"]["topTracks"][0]["art"], "");
        assert_eq!(v["music"]["topArtists"][0]["cover"], "https://lh3.googleusercontent.com/a=w544-h544");
        assert_eq!(v["music"]["genres"], json!([{ "name": "K-Pop", "seconds": 100 }]));
        assert_eq!(v["video"]["genres"], json!([{ "name": "Gaming", "seconds": 50 }]));
    }

    #[test]
    fn long_playback_without_events_counts_fully() {
        let mut s = Stats::default();
        s.on_report(&json!({ "music": false, "title": "Mix", "artist": "Channel", "playId": 1 }), true, 1000);
        for t in (1010..=4600).step_by(10) {
            s.settle_active(t);
        }
        assert_eq!((s.video.seconds, s.video.plays, s.video.sessions), (3600, 1, 1));
    }

    #[test]
    fn disabled_tracking_records_nothing() {
        let mut s = Stats::default();
        let track = json!({ "music": true, "title": "Song", "artist": "Artist", "playId": 1 });
        s.on_report(&track, false, 1000);
        s.on_report(&Value::Null, false, 1100);
        assert_eq!((s.music.seconds, s.music.plays), (0, 0));
    }

    #[test]
    fn unlocks_100_hours_and_repeat_achievements() {
        let mut s = Stats::default();
        s.music.seconds = 360_000;
        s.music.plays = 120;
        s.music.sessions = 20;
        s.music.tracks.insert("Fav\0Band".into(), Entry { title: "Fav".into(), artist: "Band".into(), plays: 10, seconds: 2400, ..Entry::default() });
        let list = s.achievements_json();
        let arr = list.as_array().unwrap();
        let by_id = |id: &str| arr.iter().find(|a| a["id"] == id).unwrap();
        assert_eq!(by_id("hours_100")["unlocked"], true);
        assert_eq!(by_id("hours_500")["unlocked"], false);
        assert_eq!(by_id("repeat_10")["unlocked"], true);
        assert_eq!(by_id("sessions_20")["unlocked"], true);
    }
}
