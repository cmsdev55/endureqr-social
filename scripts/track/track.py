# Track 4 corners of a flat surface through a video with LK optical flow. Usage: track.py video.mp4 out.json x0 y0 x1 y1 x2 y2 x3 y3
import sys, json, cv2, numpy as np
vid, out = sys.argv[1], sys.argv[2]
pts = np.array([float(v) for v in sys.argv[3:11]], np.float32).reshape(4, 1, 2)
cap = cv2.VideoCapture(vid)
ok, f = cap.read(); g0 = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
# snap each guess to the strongest corner nearby
cand = cv2.goodFeaturesToTrack(g0, 400, 0.01, 5)
for i in range(4):
    d = np.linalg.norm(cand[:, 0] - pts[i, 0], axis=1); j = d.argmin()
    if d[j] < 18: pts[i, 0] = cand[j, 0]
frames = [pts.reshape(4, 2).tolist()]
lk = dict(winSize=(51, 51), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
while True:
    ok, f = cap.read()
    if not ok: break
    g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
    nxt, st, err = cv2.calcOpticalFlowPyrLK(g0, g, pts, None, **lk)
    back, st2, _ = cv2.calcOpticalFlowPyrLK(g, g0, nxt, None, **lk)
    fb = np.linalg.norm((back - pts).reshape(4, 2), axis=1)
    bad = (st.ravel() == 0) | (fb > 2)
    if bad.any() and (~bad).sum() >= 2:  # move bad points with the mean similarity motion of good ones
        good = ~bad
        M, _ = cv2.estimateAffinePartial2D(pts[good], nxt[good])
        if M is not None: nxt[bad] = cv2.transform(pts[bad], M)
    pts, g0 = nxt, g
    frames.append(pts.reshape(4, 2).tolist())
json.dump({"w": int(cap.get(3)), "h": int(cap.get(4)), "frames": frames}, open(out, "w"))
print(len(frames), "frames; first", [[round(a) for a in p] for p in frames[0]], "last", [[round(a) for a in p] for p in frames[-1]])
