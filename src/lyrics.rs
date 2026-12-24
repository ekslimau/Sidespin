//! Time-synced lyrics from LRCLIB (https://lrclib.net), a free and open database. Off until the user asks for it,
//! because the title and artist of each song are sent there.

use crate::UserEvent;
use serde_json::Value;
use std::time::Duration;
use tao::event_loop::EventLoopProxy;

const API: &str = "https://lrclib.net/api/";
/// A version of the song with another length would run out of step.
const MAX_DRIFT: f64 = 3.0;

/// Answers with the lyrics in LRC format, or the plain text when no version has times, or neither.
/// `names` holds up to three ways to write the title and artist; the first one that has timed lyrics wins.
pub fn lookup_async(song: &Value, proxy: EventLoopProxy<UserEvent>) {
    let text = |v: &Value| v.as_str().filter(|s| !s.is_empty() && s.len() <= 300).map(str::to_string);
    let Some(id) = text(&song["id"]) else { return };
    let Some(seconds) = song["duration"].as_f64().filter(|d| (1.0..=3600.0).contains(d)) else { return };
    let names: Vec<_> = song["names"].as_array().into_iter().flatten().take(3).filter_map(|n| Some((text(&n[0])?, text(&n[1])?))).collect();
    std::thread::spawn(move || {
        let (mut lrc, mut plain) = (None, None);
        for (title, artist) in &names {
            let Some(found) = search(title, artist) else { continue };
            lrc = best(&found, "syncedLyrics", seconds);
            plain = plain.or_else(|| best(&found, "plainLyrics", seconds));
            if lrc.is_some() {
                break;
            }
        }
        let _ = proxy.send_event(UserEvent::Lyrics { id, lrc, plain });
    });
}

fn search_url(title: &str, artist: &str) -> String {
    format!("{API}search?track_name={}&artist_name={}", encode(title), encode(artist))
}

fn search(title: &str, artist: &str) -> Option<Value> {
    let mut resp = ureq::get(search_url(title, artist))
        .header("User-Agent", concat!("YouTube-Player/", env!("CARGO_PKG_VERSION")))
        .config()
        .timeout_global(Some(Duration::from_secs(12)))
        .build()
        .call()
        .ok()?;
    let body = resp.body_mut().with_config().limit(2 * 1024 * 1024).read_to_string().ok()?;
    serde_json::from_str(&body).ok()
}

/// The lyrics of this `kind` whose song length is closest to `seconds`.
fn best(found: &Value, kind: &str, seconds: f64) -> Option<String> {
    found
        .as_array()?
        .iter()
        .filter_map(|r| Some(((r["duration"].as_f64()? - seconds).abs(), r[kind].as_str().filter(|l| !l.is_empty())?)))
        .filter(|(drift, _)| *drift <= MAX_DRIFT)
        .min_by(|a, b| a.0.total_cmp(&b.0))
        .map(|(_, lrc)| lrc.to_string())
}

fn encode(s: &str) -> String {
    s.bytes()
        .map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn takes_the_synced_version_with_the_closest_length() {
        let found = json!([
            { "duration": 200.0, "syncedLyrics": null, "plainLyrics": "words" },
            { "duration": 260.0, "syncedLyrics": "[00:01.00] live" },
            { "duration": 202.5, "syncedLyrics": "[00:01.00] near" },
            { "duration": 200.5, "syncedLyrics": "[00:01.00] nearest" }
        ]);
        assert_eq!(best(&found, "syncedLyrics", 200.0).as_deref(), Some("[00:01.00] nearest"));
        assert_eq!(best(&found, "syncedLyrics", 100.0), None);
        assert_eq!(best(&found, "plainLyrics", 200.0).as_deref(), Some("words"));
        assert_eq!(best(&json!({ "message": "error" }), "syncedLyrics", 200.0), None);
    }

    #[test]
    fn search_url_is_valid_for_any_title() {
        assert_eq!(encode("ROSÉ & co"), "ROS%C3%89%20%26%20co");
        assert!(ureq::http::Uri::try_from(search_url("What's \"up\"?", "4 Non Blondes")).is_ok());
    }
}
