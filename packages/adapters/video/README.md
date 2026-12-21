# Adapter: Video

`@tendline/adapter-video` · Status: **Built**. `ffmpegVideo()` for the worker, and `fakeVideo()` for tests.

## What it does

Turns a video a person filmed into one that plays on every phone, tablet and computer: MP4 with H.264 picture and AAC sound, at most 720 lines and 30 pictures a second, ready to play before it is all loaded. It runs the `ffmpeg` and `ffprobe` programs on our own server, so the video never leaves our network. The worker's image installs them; on a laptop, install ffmpeg 6 or later.

A file that holds no picture is refused as `not_a_video`, one over the longest length as `too_long`, and one ffmpeg cannot read to the end as `broken`.

| | |
| --- | --- |
| Requirements | LMS-06, PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | nothing (the interface lives here; the program is called only here) |
| Touches client data | A training video may show a client who agreed in writing |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
