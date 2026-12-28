# Multiply-blend a flat print (PNG) onto a tracked surface in a video. Usage: comp.py video.mp4 track.json print.png out.mp4 [inset]
import sys, json, subprocess, cv2, numpy as np
vid, tj, prn, out = sys.argv[1:5]; inset = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
d = json.load(open(tj)); Q = np.array(d["frames"], np.float32)
k = 5; P = np.pad(Q, ((k, k), (0, 0), (0, 0)), mode="edge")  # temporal smoothing against jitter
Q = np.stack([P[i:i + 2 * k + 1].mean(0) for i in range(len(Q))])
card = cv2.imread(prn).astype(np.float32) / 255.0
card = 0.12 + 0.88 * card  # ink is never pure black on paper
ch, cw = card.shape[:2]
src = np.array([[0, 0], [cw, 0], [cw, ch], [0, ch]], np.float32)
cap = cv2.VideoCapture(vid); W, H = int(cap.get(3)), int(cap.get(4)); fps = cap.get(5)
ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                       "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
for q in Q:
    ok, f = cap.read()
    if not ok: break
    c = q.mean(0); dst = (c + (q - c) * (1 - inset)).astype(np.float32)
    M = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(card, M, (W, H), flags=cv2.INTER_AREA, borderValue=(1, 1, 1))
    warped = cv2.GaussianBlur(warped, (0, 0), 0.7)
    o = (f.astype(np.float32) * warped).clip(0, 255).astype(np.uint8)
    ff.stdin.write(o.tobytes())
ff.stdin.close(); ff.wait(); print("wrote", out)
