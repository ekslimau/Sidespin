//! Checks GitHub Releases once in the background to let the user know when a newer version is out.

use crate::UserEvent;
use serde_json::Value;
use std::time::Duration;
use tao::event_loop::EventLoopProxy;

const LATEST_API: &str = "https://api.github.com/repos/ekslimau/YouTube-Player/releases/latest";
const RELEASES_PREFIX: &str = "https://github.com/ekslimau/YouTube-Player/releases/";
const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone, Debug, PartialEq)]
pub struct Release {
    pub version: String,
    pub url: String,
}

pub fn check_async(proxy: EventLoopProxy<UserEvent>) {
    std::thread::spawn(move || {
        if let Some(release) = fetch_latest() {
            let _ = proxy.send_event(UserEvent::Update(release));
        }
    });
}

pub fn is_valid_release_url(url: &str) -> bool {
    url.starts_with(RELEASES_PREFIX)
}

fn fetch_latest() -> Option<Release> {
    let mut resp = ureq::get(LATEST_API)
        .header("User-Agent", concat!("YouTube-Player/", env!("CARGO_PKG_VERSION")))
        .header("Accept", "application/vnd.github+json")
        .config()
        .timeout_global(Some(Duration::from_secs(10)))
        .build()
        .call()
        .ok()?;
    let body = resp.body_mut().with_config().limit(256 * 1024).read_to_string().ok()?;
    parse_release(&body, CURRENT_VERSION)
}

fn parse_release(body: &str, current: &str) -> Option<Release> {
    let v: Value = serde_json::from_str(body).ok()?;
    if v["draft"].as_bool() == Some(true) || v["prerelease"].as_bool() == Some(true) {
        return None;
    }
    let tag = v["tag_name"].as_str()?.trim();
    let version = tag.strip_prefix('v').or_else(|| tag.strip_prefix('V')).unwrap_or(tag);
    if !is_newer(version, current) {
        return None;
    }
    let url = v["html_url"].as_str()?.trim();
    if !is_valid_release_url(url) {
        return None;
    }
    Some(Release { version: version.to_string(), url: url.to_string() })
}

fn parse_semver(s: &str) -> Option<(u32, u32, u32)> {
    let mut parts = s.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next()?.parse().ok()?;
    let patch = parts.next()?.parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch))
}

fn is_newer(remote: &str, current: &str) -> bool {
    match (parse_semver(remote), parse_semver(current)) {
        (Some(r), Some(c)) => r > c,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_newer_release_and_rejects_bad_urls() {
        let newer = r#"{"tag_name":"v0.5.0","html_url":"https://github.com/ekslimau/YouTube-Player/releases/tag/v0.5.0"}"#;
        let rel = parse_release(newer, "0.4.0").unwrap();
        assert_eq!(rel.version, "0.5.0");
        assert!(is_valid_release_url(&rel.url));

        let same = r#"{"tag_name":"v0.4.0","html_url":"https://github.com/ekslimau/YouTube-Player/releases/tag/v0.4.0"}"#;
        assert!(parse_release(same, "0.4.0").is_none());

        let older = r#"{"tag_name":"0.3.9","html_url":"https://github.com/ekslimau/YouTube-Player/releases/tag/v0.3.9"}"#;
        assert!(parse_release(older, "0.4.0").is_none());

        let prerelease = r#"{"tag_name":"v0.5.0","prerelease":true,"html_url":"https://github.com/ekslimau/YouTube-Player/releases/tag/v0.5.0"}"#;
        assert!(parse_release(prerelease, "0.4.0").is_none());

        let evil = r#"{"tag_name":"v0.9.0","html_url":"https://evil.example/YouTube-Player"}"#;
        assert!(parse_release(evil, "0.4.0").is_none());
    }
}
