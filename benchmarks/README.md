# Performance tests

`results.csv` holds the results from 23 December 2026.

| Column | Meaning |
|---|---|
| `private_mb` | Memory the app has reserved, including parts not currently in RAM |
| `task_manager_mb` | Memory shown in Task Manager, used for the chart in the README |
| `gpu_3d_percent` | GPU load for drawing |
| `gpu_video_percent` | GPU load for decoding video |
| `playback_seconds` | How far playback moved during a 12 second wait (visible) or a 2 second wait (minimized) |

All child processes are included. The `minimized` state is measured 12 seconds after the window is minimized. CPU load is left out because it varied too much between runs.

One Brave music run was discarded because Brave was still drawing during the minimized measurement. It was replaced by two runs in which the window was confirmed to be minimized.

- Music: `https://music.youtube.com/watch?v=kJQP7kiw5Fk`
- Video: `https://www.youtube.com/watch?v=aqz-KE-bpKQ` (Big Buck Bunny)

## Repeat the test

The results came from an automated script. `measure.ps1` counts memory and GPU load the same way. Play the same song or video during the setup time.

```powershell
.\benchmarks\measure.ps1 -Exe .\target\release\youtube-player.exe
```

## Frames while hidden

On YouTube Music, `requestAnimationFrame` ran 289 times in 2 seconds with the window visible and 0 times when minimized.
