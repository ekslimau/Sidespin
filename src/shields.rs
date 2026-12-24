//! Ad removal for YouTube, using Brave's adblock-rust engine and uBlock Origin's rules.
//!
//! The engine only runs to turn the YouTube rules into one page script. That script is cached
//! on disk and the engine is dropped, so blocking costs no memory while the player runs.

use crate::data_dir;
use adblock::Engine;
use adblock::lists::{FilterSet, ParseOptions};
use adblock::resources::{PermissionMask, Resource};
use std::fs;
use std::path::PathBuf;
use std::time::Duration;

const LISTS: [&str; 7] = [
    "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt",
    "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/quick-fixes.txt",
    "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/unbreak.txt",
    "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/privacy.txt",
    "https://easylist.to/easylist/easylist.txt",
    "https://raw.githubusercontent.com/brave/adblock-lists/master/brave-lists/brave-specific.txt",
    "https://raw.githubusercontent.com/brave/adblock-lists/master/brave-lists/brave-firstparty.txt",
];
#[cfg(not(target_os = "android"))]
const HOSTS: &[&str] = &["www.youtube.com", "music.youtube.com"];
/// Phones are sent to the mobile site.
#[cfg(target_os = "android")]
const HOSTS: &[&str] = &["m.youtube.com", "www.youtube.com", "music.youtube.com"];

/// uBO scriptlets and Brave resources, built by tools/build-resources.mjs.
const RESOURCES: &str = include_str!("../assets/resources.json");

/// YouTube changes its ads often, so the rules are refreshed daily.
const MAX_AGE: Duration = Duration::from_secs(24 * 3600);

fn cache_path() -> PathBuf {
    data_dir().join(concat!("shields-", env!("CARGO_PKG_VERSION"), ".js"))
}

/// The script to run at document start. A stale one is used as is and refreshed in the
/// background for the next launch; only the very first launch waits for the download.
pub fn page_script() -> String {
    let path = cache_path();
    let Ok(cached) = fs::read_to_string(&path) else { return refresh().unwrap_or_default() };
    let fresh = fs::metadata(&path).and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).is_some_and(|age| age < MAX_AGE);
    if !fresh {
        std::thread::spawn(refresh);
    }
    cached
}

/// Downloads the lists and rebuilds the cached script. Any failed list aborts, so a partial
/// download never replaces a working script.
fn refresh() -> Option<String> {
    let downloads: Vec<_> = LISTS.iter().map(|url| std::thread::spawn(|| download(url))).collect();
    let mut rules = String::new();
    for d in downloads {
        rules.push_str(&youtube_rules(&d.join().ok()??));
    }
    let script = build_script(&rules);
    let tmp = cache_path().with_extension("tmp");
    if fs::write(&tmp, &script).is_ok() {
        let _ = fs::rename(&tmp, cache_path());
    }
    Some(script)
}

fn download(url: &str) -> Option<String> {
    let mut resp = ureq::get(url).config().timeout_global(Some(Duration::from_secs(20))).build().call().ok()?;
    resp.body_mut().with_config().limit(32 * 1024 * 1024).read_to_string().ok()
}

/// Keeps the cosmetic and scriptlet rules (and their exceptions) that name YouTube.
fn youtube_rules(list: &str) -> String {
    list.lines()
        .filter(|l| !l.starts_with('!'))
        .filter(|l| l.split_once("##").or_else(|| l.split_once("#@#")).is_some_and(|(domains, _)| domains.contains("youtube.com")))
        .flat_map(|l| [l, "\n"])
        .collect()
}

fn build_script(rules: &str) -> String {
    let resources: Vec<Resource> = serde_json::from_str(RESOURCES).expect("bundled resources.json is valid");
    // Permission 1 allows uBO's "trusted" scriptlets, as Brave does for these lists.
    let trusted = ParseOptions { permissions: PermissionMask::from_bits(1), ..ParseOptions::default() };
    let mut set = FilterSet::new(false);
    set.add_filter_list(rules.to_string(), trusted);
    let mut engine = Engine::new_with_filter_set(set);
    engine.use_resources(resources);

    HOSTS
        .iter()
        .map(|host| {
            let res = engine.url_cosmetic_resources(&format!("https://{host}/"));
            let css: String = res.hide_selectors.iter().map(|s| format!("{s}{{display:none!important}}\n")).collect();
            format!(
                "if(location.hostname==='{host}'){{(function(){{\
const css={css};\
const add=()=>{{const s=document.createElement('style');s.textContent=css;document.documentElement.appendChild(s);}};\
if(document.documentElement)add();else new MutationObserver((_,o)=>{{if(document.documentElement){{o.disconnect();add();}}}}).observe(document,{{childList:true}});\
try{{\n{scripts}\n}}catch(e){{}}\
}})();}}\n",
                css = serde_json::to_string(&css).expect("a string always serializes"),
                scripts = res.injected_script,
            )
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_youtube_page_rules() {
        let list = "! youtube.com##.comment\n\
                    example.com##.ad\n\
                    ||youtube.com/api^\n\
                    www.youtube.com###masthead-ad\n\
                    youtube.com#@##player-ads\n";
        assert_eq!(youtube_rules(list), "www.youtube.com###masthead-ad\nyoutube.com#@##player-ads\n");
    }

    #[test]
    fn script_has_scriptlets_and_css_per_host() {
        let s = build_script("youtube.com##+js(json-prune, playerResponse.adPlacements)\nyoutube.com##+js(brave-video-bg-play)\nwww.youtube.com###masthead-ad\n");
        let (www, music) = s.split_once("'music.youtube.com'").unwrap();
        assert!(www.contains("playerResponse.adPlacements") && www.contains("visibilitychange") && www.contains("#masthead-ad"));
        assert!(music.contains("playerResponse.adPlacements") && !music.contains("#masthead-ad"));
    }
}
