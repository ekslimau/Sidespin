//! Checks GitHub Releases at the start and then once a day, and installs a newer version when the user asks for it.

use crate::UserEvent;
use serde_json::Value;
use std::time::Duration;
use tao::event_loop::EventLoopProxy;

const LATEST_API: &str = "https://api.github.com/repos/ekslimau/Sidespin/releases/latest";
const RELEASES_PREFIX: &str = "https://github.com/ekslimau/Sidespin/releases/";
/// The file of a release that belongs to this system.
const ASSET: &str = if cfg!(windows) { "Sidespin-Setup.exe" } else { "Sidespin.apk" };
const CHECK_EVERY: Duration = Duration::from_secs(24 * 60 * 60);
const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone, Debug, PartialEq)]
pub struct Release {
    pub version: String,
    /// The page of the release.
    pub url: String,
    /// The installer itself.
    pub file: String,
    pub size: u64,
}

pub fn check_async(proxy: EventLoopProxy<UserEvent>) {
    std::thread::spawn(move || {
        loop {
            if let Some(release) = fetch_latest(CURRENT_VERSION) {
                let _ = proxy.send_event(UserEvent::Update(release));
            }
            std::thread::sleep(CHECK_EVERY);
        }
    });
}

/// Downloads the installer and starts it. It closes this app, replaces it, and opens the new version.
#[cfg(windows)]
pub fn install_async(release: Release, proxy: EventLoopProxy<UserEvent>) {
    std::thread::spawn(move || {
        let started = download(&release).is_some_and(|path| {
            std::process::Command::new(path).args(["/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/RELAUNCH=1"]).spawn().is_ok()
        });
        let _ = proxy.send_event(UserEvent::UpdateStarted(started));
    });
}

#[cfg(windows)]
fn download(release: &Release) -> Option<std::path::PathBuf> {
    let mut resp = ureq::get(&release.file)
        .header("User-Agent", concat!("Sidespin/", env!("CARGO_PKG_VERSION")))
        .config()
        .https_only(true)
        .timeout_global(Some(Duration::from_secs(300)))
        .build()
        .call()
        .ok()?;
    let bytes = resp.body_mut().with_config().limit(100 * 1024 * 1024).read_to_vec().ok()?;
    if bytes.len() as u64 != release.size {
        return None;
    }
    let path = std::env::temp_dir().join(format!("Sidespin-Setup-{}.exe", release.version));
    std::fs::write(&path, bytes).ok()?;
    Some(path)
}

pub fn is_valid_release_url(url: &str) -> bool {
    url.starts_with(RELEASES_PREFIX)
}

fn fetch_latest(current: &str) -> Option<Release> {
    let mut resp = ureq::get(LATEST_API)
        .header("User-Agent", concat!("Sidespin/", env!("CARGO_PKG_VERSION")))
        .header("Accept", "application/vnd.github+json")
        .config()
        .timeout_global(Some(Duration::from_secs(10)))
        .build()
        .call()
        .ok()?;
    let body = resp.body_mut().with_config().limit(256 * 1024).read_to_string().ok()?;
    parse_release(&body, current)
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
    let asset = v["assets"].as_array()?.iter().find(|a| a["name"] == ASSET)?;
    let file = asset["browser_download_url"].as_str().filter(|u| is_valid_release_url(u))?;
    Some(Release { version: version.to_string(), url: url.to_string(), file: file.to_string(), size: asset["size"].as_u64()? })
}

/// A hotfix has a fourth number. Cargo only takes it as "0.6.1+1", a release is called "0.6.1.1".
fn parse_version(s: &str) -> Option<(u32, u32, u32, u32)> {
    let mut parts = s.split(['.', '+']);
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next()?.parse().ok()?;
    let patch = parts.next()?.parse().ok()?;
    let hotfix = parts.next().map_or(Some(0), |n| n.parse().ok())?;
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch, hotfix))
}

fn is_newer(remote: &str, current: &str) -> bool {
    match (parse_version(remote), parse_version(current)) {
        (Some(r), Some(c)) => r > c,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn release(tag: &str, page: &str, file: &str) -> String {
        serde_json::json!({ "tag_name": tag, "html_url": page, "assets": [
            { "name": "notes.txt", "browser_download_url": "https://evil.example/notes.txt", "size": 1 },
            { "name": ASSET, "browser_download_url": file, "size": 9 },
        ] })
        .to_string()
    }

    #[test]
    fn detects_newer_release_and_rejects_bad_urls() {
        let page = "https://github.com/ekslimau/Sidespin/releases/tag/v0.5.0";
        let file = "https://github.com/ekslimau/Sidespin/releases/download/v0.5.0/Sidespin-Setup.exe";
        let rel = parse_release(&release("v0.5.0", page, file), "0.4.0").unwrap();
        assert_eq!((rel.version.as_str(), rel.file.as_str(), rel.size), ("0.5.0", file, 9));
        assert!(is_valid_release_url(&rel.url));

        assert!(parse_release(&release("v0.4.0", page, file), "0.4.0").is_none());
        assert!(parse_release(&release("0.3.9", page, file), "0.4.0").is_none());
        assert!(parse_release(&release("v0.9.0", "https://evil.example/Sidespin", file), "0.4.0").is_none());
        assert!(parse_release(&release("v0.9.0", page, "https://evil.example/Sidespin-Setup.exe"), "0.4.0").is_none());

        let mut prerelease: Value = serde_json::from_str(&release("v0.5.0", page, file)).unwrap();
        prerelease["prerelease"] = true.into();
        assert!(parse_release(&prerelease.to_string(), "0.4.0").is_none());
        // A release is public for a moment before its files are uploaded.
        prerelease["prerelease"] = false.into();
        prerelease["assets"] = serde_json::json!([]);
        assert!(parse_release(&prerelease.to_string(), "0.4.0").is_none());
    }

    #[test]
    fn a_hotfix_lies_between_two_versions() {
        assert!(is_newer("0.6.1.1", "0.6.1"));
        assert!(is_newer("0.6.1.2", "0.6.1+1"));
        assert!(is_newer("0.6.2", "0.6.1+1"));
        assert!(!is_newer("0.6.1.1", "0.6.1+1"));
        assert!(!is_newer("0.6.1", "0.6.1+1"));
        assert!(!is_newer("0.6.1.x", "0.6.1"));
        assert!(!is_newer("0.6.1.1.1", "0.6.1"));
    }

    /// Needs the network: cargo test -- --ignored
    #[test]
    #[ignore]
    fn downloads_the_latest_installer() {
        let rel = fetch_latest("0.0.1").expect("a release");
        let path = download(&rel).expect("the installer");
        let bytes = std::fs::read(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        assert_eq!(bytes.len() as u64, rel.size);
        assert!(bytes.starts_with(b"MZ"));
    }
}
