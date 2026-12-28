# Putting a real QR code on a sign in a Flow video

Flow can't draw a QR code that scans, so the videos show a **blank** sign and these scripts print a real code on it.
Needs Python with `opencv-python-headless` and `numpy`, plus ffmpeg.

1. `node card.mjs print.png "<url>" "<top text>" "<bottom text>"`: the printed face (600×900) with a real QR code.
2. Find the sign's 4 corners (top-left, top-right, bottom-right, bottom-left, in video pixels) on a frame where it's clear.
3. Track them through the video:
   - `python seg.py video.mp4 track.json <frame> x0 y0 x1 y1 x2 y2 x3 y3`: for a plain white board (finds the board in every frame). Best.
   - `python track.py video.mp4 track.json x0 y0 … x3 y3`: optical flow from frame 0, for a slow push-in.
4. `python comp.py video.mp4 track.json print.png out.mp4 [inset]`: multiply-blends the print onto the sign, so the
   video's light and shadows stay on it.

Check a few frames with the outline before using it. Used for `assets/flow/v-cafe-qr.mp4` and `v-estate-qr.mp4`.
