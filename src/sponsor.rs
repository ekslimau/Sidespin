//! Privacy-preserving SponsorBlock client: sends only a 4-hex SHA-256 prefix of the video ID.
//! Data and API by SponsorBlock (https://sponsor.ajay.app/), licensed under CC BY-NC-SA 4.0.

use crate::UserEvent;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tao::event_loop::EventLoopProxy;

const API_BASE: &str = "https://sponsor.ajay.app/api/skipSegments/";
/// `["sponsor","music_offtopic"]`, percent-encoded because ureq rejects raw quotes and brackets.
const CATEGORIES: &str = "categories=%5B%22sponsor%22,%22music_offtopic%22%5D";
const MAX_CACHE: usize = 64;

/// Start, end and category. Reaches the page as `[start, end, "category"]`.
pub type Segment = (f64, f64, String);

fn cache() -> &'static Mutex<HashMap<String, Vec<Segment>>> {
    static CACHE: OnceLock<Mutex<HashMap<String, Vec<Segment>>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn is_valid_video_id(id: &str) -> bool {
    id.len() == 11 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

pub fn lookup_async(video_id: String, proxy: EventLoopProxy<UserEvent>) {
    if !is_valid_video_id(&video_id) {
        return;
    }
    if let Ok(map) = cache().lock() {
        if let Some(segs) = map.get(&video_id) {
            let _ = proxy.send_event(UserEvent::Sponsor { video_id, segments: Some(segs.clone()) });
            return;
        }
    }
    std::thread::spawn(move || {
        let segments = fetch_segments(&video_id);
        // A failed request is not cached, so the page can ask again.
        if let (Some(segments), Ok(mut map)) = (&segments, cache().lock()) {
            if map.len() >= MAX_CACHE {
                map.clear();
            }
            map.insert(video_id.clone(), segments.clone());
        }
        let _ = proxy.send_event(UserEvent::Sponsor { video_id, segments });
    });
}

fn segments_url(video_id: &str) -> String {
    format!("{API_BASE}{}?{CATEGORIES}", hash_prefix(video_id))
}

/// None when the request failed, an empty list when the video has no segments.
fn fetch_segments(video_id: &str) -> Option<Vec<Segment>> {
    let resp = ureq::get(segments_url(video_id))
        .header("User-Agent", concat!("YouTube-Player/", env!("CARGO_PKG_VERSION")))
        .config()
        .timeout_global(Some(Duration::from_secs(6)))
        .build()
        .call();
    let mut resp = match resp {
        Err(ureq::Error::StatusCode(404)) => return Some(Vec::new()),
        other => other.ok()?,
    };
    let body = resp.body_mut().with_config().limit(512 * 1024).read_to_string().ok()?;
    Some(parse_segments(&body, video_id))
}

fn parse_segments(body: &str, video_id: &str) -> Vec<Segment> {
    let Ok(Value::Array(entries)) = serde_json::from_str::<Value>(body) else { return Vec::new() };
    let mut out = Vec::new();
    for entry in entries {
        if entry["videoID"].as_str() != Some(video_id) {
            continue;
        }
        if let Some(segs) = entry["segments"].as_array() {
            for seg in segs {
                let action = seg["actionType"].as_str().unwrap_or("skip");
                if action != "skip" {
                    continue;
                }
                if let Some(pair) = seg["segment"].as_array() {
                    if let (Some(a), Some(b)) = (pair.first().and_then(Value::as_f64), pair.get(1).and_then(Value::as_f64)) {
                        if a.is_finite() && b.is_finite() && a >= 0.0 && b > a + 0.5 {
                            out.push((a, b, seg["category"].as_str().unwrap_or("sponsor").to_string()));
                        }
                    }
                }
            }
        }
    }
    out.sort_by(|x, y| x.0.total_cmp(&y.0));
    out
}

/// First 4 lowercase hex characters of SHA-256(video_id).
pub fn hash_prefix(video_id: &str) -> String {
    let digest = sha256(video_id.as_bytes());
    format!("{:02x}{:02x}", digest[0], digest[1])
}

/// Minimal FIPS 180-4 SHA-256 so SponsorBlock needs no extra crate dependency.
fn sha256(msg: &[u8]) -> [u8; 32] {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let bit_len = (msg.len() as u64).wrapping_mul(8);
    let mut buf = msg.to_vec();
    buf.push(0x80);
    while buf.len() % 64 != 56 {
        buf.push(0);
    }
    buf.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in buf.chunks_exact(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([chunk[4 * i], chunk[4 * i + 1], chunk[4 * i + 2], chunk[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        for (slot, delta) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
            *slot = slot.wrapping_add(delta);
        }
    }
    let mut out = [0u8; 32];
    for (i, word) in h.iter().enumerate() {
        out[4 * i..4 * i + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_matches_standard_vector() {
        let hex: String = sha256(b"abc").iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(hash_prefix("abc"), "ba78");
    }

    #[test]
    fn request_url_is_valid() {
        assert!(ureq::http::Uri::try_from(segments_url("aqz-KE-bpKQ")).is_ok());
    }

    #[test]
    fn parses_only_matching_skip_segments() {
        let body = r#"[
            {"videoID":"other123456","segments":[{"segment":[1.0,5.0],"actionType":"skip"}]},
            {"videoID":"aqz-KE-bpKQ","segments":[
                {"segment":[40.5,62.0],"actionType":"skip","category":"music_offtopic"},
                {"segment":[10.0,15.0],"actionType":"mute"},
                {"segment":[12.0,22.5],"actionType":"skip"}
            ]}
        ]"#;
        assert_eq!(parse_segments(body, "aqz-KE-bpKQ"), vec![(12.0, 22.5, "sponsor".to_string()), (40.5, 62.0, "music_offtopic".to_string())]);
        assert!(is_valid_video_id("aqz-KE-bpKQ"));
        assert!(!is_valid_video_id("short"));
        assert!(!is_valid_video_id("../etc/pass"));
    }
}
