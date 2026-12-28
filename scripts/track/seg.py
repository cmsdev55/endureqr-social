# Per-frame segmentation of a white board, seeded from the previous quad; fits 4 corners to the contour hull.
import sys, json, cv2, numpy as np
vid, out, key = sys.argv[1], sys.argv[2], int(sys.argv[3])
p0 = np.array([float(v) for v in sys.argv[4:12]], np.float32).reshape(4, 2)
cap = cv2.VideoCapture(vid); F = []
while True:
    ok, f = cap.read()
    if not ok: break
    F.append(f)
def quad_from(f, q):
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    c = q.mean(0); big = (c + (q - c) * 1.25).astype(np.int32)
    roi = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(roi, big, 255)
    inner = np.zeros_like(roi); cv2.fillConvexPoly(inner, (c + (q - c) * 0.6).astype(np.int32), 255)
    v = hsv[..., 2][inner > 0]; s = hsv[..., 1][inner > 0]
    vt, st = np.percentile(v, 5) - 18, np.percentile(s, 95) + 18
    m = ((hsv[..., 2] > vt) & (hsv[..., 1] < st) & (roi > 0)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    if n < 2: return None
    j = 1 + stats[1:, cv2.CC_STAT_AREA].argmax()
    cnt, _ = cv2.findContours((lab == j).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    hull = cv2.convexHull(cnt[0]).reshape(-1, 2).astype(np.float32)
    # each new corner = hull point closest to the corresponding old corner direction (extreme along diagonal)
    new = []
    for k in range(4):
        d = q[k] - c; d /= np.linalg.norm(d) + 1e-6
        new.append(hull[(hull @ d).argmax()])
    new = np.array(new, np.float32)
    area0 = cv2.contourArea(q); area1 = cv2.contourArea(new)
    if not (0.6 < area1 / area0 < 1.6): return None
    return new
res = [None] * len(F); res[key] = p0.tolist()
for step in (1, -1):
    q = p0.copy(); i = key
    while 0 <= i + step < len(F):
        i += step; nq = quad_from(F[i], q)
        if nq is None: print("lost at", i); break
        q = nq; res[i] = q.tolist()
json.dump({"w": F[0].shape[1], "h": F[0].shape[0], "frames": res}, open(out, "w"))
