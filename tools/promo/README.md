# Promo video

Makes `iloveassignments-promo.mp4` (30 s, 1080p, original soundtrack).
Needs the dev server on :3123, Chrome, ffmpeg and `tools/fontkit` deps.

```bash
node capture.mjs "$PWD/assets"                       # fresh screenshots
node soundtrack.mjs soundtrack.wav                     # original music + sfx
node render.mjs "$PWD/promo.html" silent.mp4 30 30     # frames -> video
./master.sh silent.mp4 soundtrack.wav ../../iloveassignments-promo.mp4
```

Scene timings live in `SCENES` in promo.html; sound cues in soundtrack.mjs use the same seconds.

master.sh: limits transients first, then a measured two-pass loudnorm to
-14 LUFS (streaming standard). Result: about -14 LUFS, peak about -0.7 dBTP.
`STEM=music|sfx node soundtrack.mjs x.wav` renders one bus alone for checking levels.
