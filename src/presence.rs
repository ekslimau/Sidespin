//! Discord Rich Presence over the local `discord-ipc` pipe, which other clients such as
//! Serein and Vesktop provide as well. The thread sleeps until the page reports a change.

use serde_json::{Value, json};
use std::fs::{File, OpenOptions};
use std::io::{self, Read, Write};
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender, channel};
use std::time::{Duration, Instant};

/// Public id of the Discord application whose name is shown, not a secret.
const CLIENT_ID: &str = "1585241327212302438";

/// Discord accepts five updates per 20 seconds.
const MIN_GAP: Duration = Duration::from_secs(4);
/// How often to look for a client while something plays and none is running.
const RETRY: Duration = Duration::from_secs(30);

const HANDSHAKE: u32 = 0;
const FRAME: u32 = 1;
const PING: u32 = 3;
const PONG: u32 = 4;

/// Starts the thread. Send an activity to show it, or None to clear it.
pub fn start() -> Sender<Option<Value>> {
    let (tx, rx) = channel();
    std::thread::spawn(move || run(&rx));
    tx
}

fn run(rx: &Receiver<Option<Value>>) {
    let mut pipe: Option<File> = None;
    let mut wanted: Option<Value> = None;
    let mut waiting = false;
    let mut last = None::<Instant>;
    loop {
        match if waiting { rx.recv_timeout(RETRY) } else { rx.recv().map_err(|_| RecvTimeoutError::Disconnected) } {
            Ok(v) => wanted = v,
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        if let Some(wait) = last.and_then(|t| MIN_GAP.checked_sub(t.elapsed())) {
            std::thread::sleep(wait);
        }
        while let Ok(v) = rx.try_recv() {
            wanted = v;
        }
        // The client may have been restarted since the last update, so a dead pipe is reopened once.
        let mut sent = pipe.as_mut().is_some_and(|p| set_activity(p, &wanted).is_ok());
        if !sent {
            pipe = wanted.as_ref().and_then(|_| connect());
            sent = pipe.as_mut().is_some_and(|p| set_activity(p, &wanted).is_ok());
        }
        last = sent.then(Instant::now);
        waiting = !sent && wanted.is_some();
    }
}

fn connect() -> Option<File> {
    (0..10).find_map(|i| {
        let mut pipe = OpenOptions::new().read(true).write(true).open(format!(r"\\.\pipe\discord-ipc-{i}")).ok()?;
        write_frame(&mut pipe, HANDSHAKE, &json!({ "v": 1, "client_id": CLIENT_ID })).ok()?;
        read_reply(&mut pipe).ok()?;
        Some(pipe)
    })
}

fn set_activity(pipe: &mut (impl Read + Write), activity: &Option<Value>) -> io::Result<()> {
    let args = json!({ "pid": std::process::id(), "activity": activity });
    write_frame(pipe, FRAME, &json!({ "cmd": "SET_ACTIVITY", "nonce": "1", "args": args }))?;
    read_reply(pipe)
}

fn write_frame(pipe: &mut impl Write, op: u32, body: &Value) -> io::Result<()> {
    write_raw(pipe, op, body.to_string().as_bytes())
}

/// One write per frame: some clients read the header and the body from a single message.
fn write_raw(pipe: &mut impl Write, op: u32, body: &[u8]) -> io::Result<()> {
    let mut frame = Vec::with_capacity(8 + body.len());
    frame.extend(op.to_le_bytes());
    frame.extend((body.len() as u32).to_le_bytes());
    frame.extend(body);
    pipe.write_all(&frame)
}

fn read_reply(pipe: &mut (impl Read + Write)) -> io::Result<()> {
    loop {
        let mut head = [0; 8];
        pipe.read_exact(&mut head)?;
        let op = u32::from_le_bytes([head[0], head[1], head[2], head[3]]);
        let len = u32::from_le_bytes([head[4], head[5], head[6], head[7]]);
        if len > 64 * 1024 {
            return Err(io::ErrorKind::InvalidData.into());
        }
        let mut body = vec![0; len as usize];
        pipe.read_exact(&mut body)?;
        match op {
            FRAME => return Ok(()),
            PING => write_raw(pipe, PONG, &body)?,
            _ => return Err(io::ErrorKind::ConnectionAborted.into()),
        }
    }
}

/// Turns the page's report into an activity. None when nothing is playing.
pub fn activity(v: &Value) -> Option<Value> {
    let title = text(&v["title"])?;
    let music = v["music"].as_bool()?;
    // Type 2 is "Listening to". Videos use it too: Serein shows it beside a game, while "Watching" (3) replaces the game.
    // Display type 2 puts the title in the member list.
    let mut a = json!({ "type": 2, "status_display_type": 2, "details": title });
    if let Some(artist) = text(&v["artist"]) {
        a["state"] = artist.into();
    }
    if let Some(start) = v["start"].as_u64() {
        a["timestamps"] = json!({ "start": start });
        if let Some(end) = v["end"].as_u64().filter(|end| *end > start) {
            a["timestamps"]["end"] = end.into();
        }
    }
    if let Some(art) = v["art"].as_str().filter(|u| u.starts_with("https://") && u.len() <= 256) {
        let mut label = if music { "YouTube Music" } else { "YouTube" }.to_string();
        if let Some(account @ ("Guest" | "Free" | "Premium")) = v["account"].as_str() {
            label = format!("{label} · {account}");
        }
        a["assets"] = json!({ "large_image": art, "large_text": label });
    }
    Some(a)
}

/// Clients accept 2 to 128 characters; Serein counts bytes.
fn text(v: &Value) -> Option<String> {
    let clean: String = v.as_str()?.chars().filter(|c| !c.is_control()).collect();
    let mut s = clean.trim().to_string();
    if s.is_empty() {
        return None;
    }
    if s.len() > 128 {
        let cut = (0..=125).rev().find(|i| s.is_char_boundary(*i)).unwrap_or(0);
        s.truncate(cut);
        s.push('…');
    }
    if s.chars().count() < 2 {
        s.push('\u{200b}');
    }
    Some(s)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_activity_within_limits() {
        let long = "é".repeat(200);
        let report = json!({ "music": true, "account": "Premium", "title": long, "artist": "A", "start": 1000, "end": 5000, "art": "https://i.ytimg.com/a.jpg" });
        let a = activity(&report).unwrap();
        assert_eq!((a["type"].as_u64(), a["timestamps"]["end"].as_u64()), (Some(2), Some(5000)));
        assert_eq!(a["assets"]["large_text"], "YouTube Music · Premium");
        assert!(a["details"].as_str().unwrap().len() <= 128);
        assert_eq!(a["state"].as_str().unwrap().chars().count(), 2);

        let live = activity(&json!({ "music": false, "title": "Live", "start": 1000, "end": null, "art": "http://x/a.jpg" })).unwrap();
        assert!(live["type"] == 2 && live["timestamps"].get("end").is_none() && live.get("assets").is_none());
        assert!(activity(&Value::Null).is_none() && activity(&json!({ "music": true })).is_none());
    }

    struct Fake(io::Cursor<Vec<u8>>, Vec<u8>);
    impl Read for Fake {
        fn read(&mut self, b: &mut [u8]) -> io::Result<usize> {
            self.0.read(b)
        }
    }
    impl Write for Fake {
        fn write(&mut self, b: &[u8]) -> io::Result<usize> {
            self.1.write(b)
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    #[test]
    fn answers_pings_and_reports_a_closed_client() {
        let mut input = Vec::new();
        write_raw(&mut input, PING, b"{}").unwrap();
        write_raw(&mut input, FRAME, b"{}").unwrap();
        write_raw(&mut input, 2, b"{}").unwrap();
        let mut pipe = Fake(io::Cursor::new(input), Vec::new());
        assert!(read_reply(&mut pipe).is_ok());
        assert_eq!(pipe.1, [4, 0, 0, 0, 2, 0, 0, 0, b'{', b'}']);
        assert!(read_reply(&mut pipe).is_err());
    }
}
