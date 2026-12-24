//! Artist genres from the iTunes catalog, for Your Stats. Off until the user asks for it, because artist names are sent there.

use crate::UserEvent;
use serde_json::Value;
use std::time::Duration;
use tao::event_loop::EventLoopProxy;

/// Answers with a genre for each artist, empty when the catalog does not know them. Artists whose request failed are left out.
pub fn lookup_async(artists: Vec<String>, proxy: EventLoopProxy<UserEvent>) {
    if artists.is_empty() {
        return;
    }
    std::thread::spawn(move || {
        let found: Vec<_> = artists.into_iter().filter_map(|a| Some((genre(&search(&a)?, &a), a))).map(|(g, a)| (a, g)).collect();
        if !found.is_empty() {
            let _ = proxy.send_event(UserEvent::Genres(found));
        }
    });
}

fn search(artist: &str) -> Option<Value> {
    let url = format!("https://itunes.apple.com/search?entity=musicArtist&limit=5&term={}", crate::lyrics::encode(artist));
    let mut resp = ureq::get(url)
        .header("User-Agent", concat!("Sidespin/", env!("CARGO_PKG_VERSION")))
        .config()
        .timeout_global(Some(Duration::from_secs(8)))
        .build()
        .call()
        .ok()?;
    let body = resp.body_mut().with_config().limit(256 * 1024).read_to_string().ok()?;
    serde_json::from_str::<Value>(&body).ok().filter(|v| v["results"].is_array())
}

/// The same name wins. Otherwise the first name of a group, as in "Artist, Guest" or "Artist & Guest".
fn genre(found: &Value, artist: &str) -> String {
    let wanted = artist.to_lowercase();
    let names = || found["results"].as_array().into_iter().flatten().filter_map(|r| Some((r["artistName"].as_str()?.to_lowercase(), r["primaryGenreName"].as_str()?)));
    names()
        .find(|(n, _)| *n == wanted)
        .or_else(|| names().find(|(n, _)| [", ", " & ", " feat"].iter().any(|sep| wanted.starts_with(&format!("{n}{sep}")))))
        .map_or(String::new(), |(_, g)| g.chars().take(40).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn takes_the_genre_of_the_named_artist_only() {
        let found = json!({ "results": [
            { "artistName": "Kai Tribute Band", "primaryGenreName": "Karaoke" },
            { "artistName": "KAI", "primaryGenreName": "K-Pop" }
        ] });
        assert_eq!(genre(&found, "Kai"), "K-Pop");
        assert_eq!(genre(&found, "Kai & Mina"), "K-Pop");
        assert_eq!(genre(&found, "Kaiser"), "");
    }
}
