//! Which addresses open in the player, and how a saved one is reopened. Shared with the Android app.

/// YouTube itself and Google's sign-in pages stay in the app; everything else goes to the
/// default browser, including YouTube's own "leaving YouTube" redirector.
pub fn belongs_in_app(url: &str) -> bool {
    if url == "about:blank" {
        return true;
    }
    let Some(rest) = url.strip_prefix("https://").or_else(|| url.strip_prefix("http://")) else { return false };
    let authority = rest.split(['/', '?', '#', '\\']).next().unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or("").split(':').next().unwrap_or("").to_ascii_lowercase();
    if host == "youtube.com" || host.ends_with(".youtube.com") {
        return !rest[authority.len()..].starts_with("/redirect?");
    }
    matches!(host.as_str(), "youtu.be" | "myaccount.google.com" | "gds.google.com" | "consent.google.com")
        || host.strip_prefix("accounts.google.").is_some_and(is_google_tld)
}

/// "com", "de", "co.id", "com.sg": the endings Google uses for its country sign-in hosts.
fn is_google_tld(tld: &str) -> bool {
    let cc = |s: &str| s.len() == 2 && s.bytes().all(|b| b.is_ascii_lowercase());
    tld == "com" || cc(tld) || tld.strip_prefix("co.").or_else(|| tld.strip_prefix("com.")).is_some_and(cc)
}

/// Rebuilds a saved page address with its position. Anything but a YouTube page is refused.
pub fn build_resume_url(url: &str, pos: u64) -> Option<String> {
    let hosts = ["https://www.youtube.com", "https://music.youtube.com", "https://m.youtube.com"];
    let rest = hosts.iter().find_map(|h| url.strip_prefix(h))?;
    let origin = &url[..url.len() - rest.len()];
    let (path, query) = match rest.split_once('#').map_or(rest, |(before, _)| before).split_once('?') {
        Some((p, q)) => (p, Some(q)),
        None => (rest, None),
    };
    if path == "/" || path.is_empty() {
        return Some(format!("{origin}/"));
    }
    if path == "/watch" {
        let mut params: Vec<String> = query
            .unwrap_or("")
            .split('&')
            .filter(|kv| !kv.is_empty() && !kv.starts_with("t="))
            .map(str::to_string)
            .collect();
        if !params.iter().any(|kv| kv.starts_with("v=") && kv.len() > 2) {
            return None;
        }
        if (5..86400).contains(&pos) {
            params.push(format!("t={pos}"));
        }
        return Some(format!("{origin}/watch?{}", params.join("&")));
    }
    if path.starts_with("/shorts/") && path.len() > "/shorts/".len() {
        return Some(format!("{origin}{path}"));
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn link_policy() {
        for inside in [
            "https://www.youtube.com/watch?v=x",
            "https://music.youtube.com/",
            "https://accounts.youtube.com/accounts/SetSID",
            "https://accounts.google.com/ServiceLogin",
            "https://accounts.google.co.id/accounts/SetSID",
            "https://youtu.be/abc",
        ] {
            assert!(belongs_in_app(inside), "{inside}");
        }
        for outside in [
            "https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com",
            "https://example.com/",
            "https://notyoutube.com/",
            "https://youtube.com.evil.com/",
            "https://youtube.com@evil.com/",
            "https://evil.com\\.youtube.com/",
            "https://accounts.google.evil.com/",
            "file:///C:/Windows/notepad.exe",
        ] {
            assert!(!belongs_in_app(outside), "{outside}");
        }
    }

    #[test]
    fn resume_url_sanitizes_and_sets_position() {
        assert_eq!(
            build_resume_url("https://music.youtube.com/watch?v=abc123&list=RD1&t=12", 95).as_deref(),
            Some("https://music.youtube.com/watch?v=abc123&list=RD1&t=95")
        );
        assert_eq!(
            build_resume_url("https://www.youtube.com/watch?v=abc123&t=40", 2).as_deref(),
            Some("https://www.youtube.com/watch?v=abc123")
        );
        assert_eq!(
            build_resume_url("https://www.youtube.com/shorts/xyz999", 10).as_deref(),
            Some("https://www.youtube.com/shorts/xyz999")
        );
        assert_eq!(
            build_resume_url("https://m.youtube.com/watch?v=abc123", 95).as_deref(),
            Some("https://m.youtube.com/watch?v=abc123&t=95")
        );
        assert!(build_resume_url("https://m.youtube.com.evil.example/watch?v=abc", 10).is_none());
        assert!(build_resume_url("https://evil.example/watch?v=abc", 10).is_none());
        assert!(build_resume_url("https://www.youtube.com/watch", 10).is_none());
    }
}
