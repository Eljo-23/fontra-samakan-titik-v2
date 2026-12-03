// Menyamakan struktur dua path (kontur tertutup, kubik) tanpa mengubah bentuk.
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function toSegments(contour) {
  const pts = contour.points;
  if (!contour.isClosed) throw new Error("ada kontur terbuka");
  if (pts.some((p) => p.type === "quad")) throw new Error("kurva quadratic belum didukung");
  const first = pts.findIndex((p) => !p.type);
  if (first < 0) throw new Error("kontur tanpa titik on-curve");
  const r = [...pts.slice(first), ...pts.slice(0, first)];
  const segs = [];
  let cur = [r[0]];
  for (let i = 1; i <= r.length; i++) {
    const p = r[i % r.length];
    cur.push(p);
    if (!p.type) {
      if (cur.length !== 2 && cur.length !== 4) throw new Error("segmen kubik tidak lengkap");
      segs.push(cur);
      cur = [p];
    }
  }
  return segs;
}

const toCubic = (s) =>
  s.length === 4 ? s : [s[0], lerp(s[0], s[1], 1 / 3), lerp(s[0], s[1], 2 / 3), s[1]];

function point(s, t) {
  let p = s;
  while (p.length > 1) p = p.slice(1).map((q, i) => lerp(p[i], q, t));
  return p[0];
}

function split(s, t) {
  if (s.length === 2) {
    const m = { ...lerp(s[0], s[1], t), smooth: false };
    return [[s[0], m], [m, s[1]]];
  }
  const [a, b, c, d] = s;
  const ab = lerp(a, b, t), bc = lerp(b, c, t), cd = lerp(c, d, t);
  const abc = lerp(ab, bc, t), bcd = lerp(bc, cd, t);
  const m = { ...lerp(abc, bcd, t), smooth: true };
  return [[a, ab, abc, m], [m, bcd, cd, d]];
}

function length(s, t = 1) {
  let total = 0, prev = s[0];
  for (let i = 1; i <= 40; i++) {
    const p = point(s, (t * i) / 40);
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return total;
}

function tAtLength(s, target) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (length(s, mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// posisi tiap titik on-curve sebagai pecahan keliling (0..1)
function fractions(segs) {
  const lens = segs.map((s) => length(s));
  const total = lens.reduce((a, b) => a + b, 0);
  let acc = 0;
  return lens.map((l) => { const f = acc / total; acc += l; return f; });
}

// Pasangkan tiap titik di sisi kecil ke satu titik di sisi besar, berurutan.
function match(small, big) {
  const n = small.length, m = big.length;
  const cost = Array.from({ length: n }, () => Array(m).fill(Infinity));
  const back = Array.from({ length: n }, () => Array(m).fill(-1));
  cost[0][0] = 0;
  for (let i = 1; i < n; i++) {
    let best = Infinity, arg = -1;
    for (let j = 1; j < m; j++) {
      if (cost[i - 1][j - 1] < best) { best = cost[i - 1][j - 1]; arg = j - 1; }
      cost[i][j] = best + (small[i] - big[j]) ** 2;
      back[i][j] = arg;
    }
  }
  let j = 0;
  if (n > 1) j = cost[n - 1].indexOf(Math.min(...cost[n - 1]));
  const result = Array(n).fill(0);
  for (let i = n - 1; i > 0; i--) { result[i] = j; j = back[i][j]; }
  return result;
}

function addPoints(segs, targetFractions) {
  const own = fractions(segs);
  const idx = match(own, targetFractions);
  const m = targetFractions.length;
  const out = [];
  segs.forEach((seg, i) => {
    const from = idx[i], to = i + 1 < idx.length ? idx[i + 1] : m;
    const a = targetFractions[from], b = to < m ? targetFractions[to] : 1;
    const total = length(seg);
    let rest = seg, done = 0;
    for (let j = from + 1; j < to; j++) {
      const wanted = ((targetFractions[j] - a) / (b - a)) * total;
      const t = tAtLength(rest, wanted - done);
      const [left, right] = split(rest, t);
      out.push(left);
      done = wanted;
      rest = right;
    }
    out.push(rest);
  });
  return out;
}

const area = (segs) =>
  segs.flat().reduce((s, p, i, all) => {
    const q = all[(i + 1) % all.length];
    return s + p.x * q.y - q.x * p.y;
  }, 0);

const reverse = (segs) => segs.map((s) => [...s].reverse()).reverse();

function toContour(segs) {
  const points = [];
  for (const s of segs) {
    points.push({ x: s[0].x, y: s[0].y, smooth: !!s[0].smooth });
    if (s.length === 4)
      for (const h of [s[1], s[2]]) points.push({ x: h.x, y: h.y, type: "cubic" });
  }
  return { points, isClosed: true };
}

export function matchContours(contourA, contourB) {
  let a = toSegments(contourA), b = toSegments(contourB);
  if (area(a) * area(b) < 0) b = reverse(b);
  if (a.length < b.length) a = addPoints(a, fractions(b));
  else if (b.length < a.length) b = addPoints(b, fractions(a));
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) { a[i] = toCubic(a[i]); b[i] = toCubic(b[i]); }
  }
  return [toContour(a), toContour(b)];
}

// Buat versi "tegas" dari kontur organik: struktur titik tetap sama.
export function flattenContour(contour, tolerance, snap) {
  const segs = toSegments(contour);
  const nodes = segs.map((s) => s[0]);
  const n = nodes.length;
  const dist = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  };
  const keep = new Set();
  // sudut = titik terjauh satu sama lain, lalu Ramer-Douglas-Peucker
  const farthest = (i) =>
    nodes.reduce((best, p, j) =>
      Math.hypot(p.x - nodes[i].x, p.y - nodes[i].y) >
      Math.hypot(nodes[best].x - nodes[i].x, nodes[best].y - nodes[i].y) ? j : best, i);
  const s = farthest(0), e = farthest(s);
  keep.add(s).add(e);
  const rdp = (from, to) => {
    let worst = -1, max = tolerance;
    for (let k = (from + 1) % n; k !== to; k = (k + 1) % n) {
      const d = dist(nodes[k], nodes[from], nodes[to]);
      if (d > max) { max = d; worst = k; }
    }
    if (worst >= 0) { keep.add(worst); rdp(from, worst); rdp(worst, to); }
  };
  rdp(s, e);
  rdp(e, s);
  const corners = [...keep].sort((a, b) => a - b);
  const pos = new Map(corners.map((i) => [i, { x: nodes[i].x, y: nodes[i].y }]));
  if (snap) {
    const slope = Math.tan((15 * Math.PI) / 180);
    corners.forEach((i, c) => {
      const p = pos.get(i), q = pos.get(corners[(c + 1) % corners.length]);
      const dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y);
      if (dy <= dx * slope) p.y = q.y = Math.round((p.y + q.y) / 2);
      else if (dx <= dy * slope) p.x = q.x = Math.round((p.x + q.x) / 2);
    });
  }
  const lens = segs.map((seg) => length(seg));
  const placed = Array(n);
  corners.forEach((from, c) => {
    const to = corners[(c + 1) % corners.length];
    const run = [];
    let k = from;
    do { run.push(k); k = (k + 1) % n; } while (k !== to);
    const total = run.reduce((sum, i) => sum + lens[i], 0);
    let acc = 0;
    for (const i of run) {
      placed[i] = { ...lerp(pos.get(from), pos.get(to), total ? acc / total : 0), smooth: false };
      acc += lens[i];
    }
  });
  return toContour(segs.map((seg, i) => {
    const a = placed[i], b = placed[(i + 1) % n];
    return seg.length === 2 ? [a, b] : toCubic([a, b]);
  }));
}
