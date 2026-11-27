// Skylark Run world model: seeded terrain, projection, and canvas helpers.
'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot') || '';
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

function mulberry32(a) {
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(seed * 2654435761);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const deg = (r) => (r * 180 / Math.PI + 360) % 360;
const fmt = (n, d = 0) => Number.isFinite(n) ? n.toFixed(d) : '0';

const WORLD = {
  runway: { x: 0, z: 0, length: 980, width: 74 },
  rings: [
    { x: 0, y: 245, z: -720, r: 105 },
    { x: 680, y: 330, z: -1320, r: 105 },
    { x: 260, y: 430, z: -2180, r: 110 },
    { x: -690, y: 345, z: -1510, r: 105 },
    { x: -260, y: 245, z: -520, r: 100 },
  ],
  peaks: [
    { x: 1500, z: -2100, h: 330, r: 900 }, { x: 2100, z: -900, h: 260, r: 760 },
    { x: -1500, z: -2600, h: 290, r: 850 }, { x: 900, z: -3200, h: 380, r: 1050 },
    { x: -2300, z: -500, h: 210, r: 700 }, { x: 2600, z: 500, h: 230, r: 820 },
  ],
  towns: [
    { x: 620, z: 260, r: 210 }, { x: -760, z: -420, r: 180 },
    { x: 1180, z: -1180, r: 240 }, { x: -520, z: 980, r: 170 },
  ],
  clouds: Array.from({ length: 34 }, (_, i) => ({
    x: (rng() - 0.5) * 6200, y: 520 + rng() * 260, z: -3600 + rng() * 5200,
    s: 90 + rng() * 190, a: 0.35 + rng() * 0.4, id: i,
  })),
};

const plane = {
  x: 0, y: 9, z: 430, heading: 0, pitch: 0, roll: 0,
  speed: 0, throttle: 0, vertical: 0, grounded: true, fuel: 100, damage: 0,
};
const game = {
  state: 'ready', ring: 0, score: 0, time: 0, message: '', messageUntil: 0,
  landed: false, crashed: false, finalScore: 0, startedAt: 0, perfect: 0, warning: '',
};
const input = { keys: new Set(), mouseDown: false, mouseX: 0, mouseY: 0, lastMouseX: 0, lastMouseY: 0 };
let view = { w: 1280, h: 720, dpr: 1, cx: 640, cy: 360, focal: 760 };
let audio = null;

function resize() {
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const w = Math.max(320, window.innerWidth || 1280);
  const h = Math.max(240, window.innerHeight || 720);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = { w, h, dpr, cx: w / 2, cy: h * 0.46, focal: Math.min(w, h) * 1.05 };
}
window.addEventListener('resize', () => { resize(); draw(0); });

function terrainHeight(x, z) {
  const coast = -1900 + Math.sin(z * 0.0011) * 260 + Math.cos(z * 0.00043) * 160;
  if (x < coast) return -6;
  let h = 18 + Math.sin(x * 0.0017) * 12 + Math.cos(z * 0.0013) * 10 + Math.sin((x + z) * 0.0007) * 14;
  for (const p of WORLD.peaks) {
    const dx = x - p.x, dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    h += p.h * Math.exp(-d2 / (p.r * p.r));
  }
  const runwayBlend = clamp(1 - Math.max(Math.abs(x) / 210, Math.abs(z) / 760), 0, 1);
  h = lerp(h, 0, runwayBlend * runwayBlend);
  return clamp(h, 0, 430);
}
function riverDistance(x, z) {
  const riverX = -980 + Math.sin(z * 0.0016) * 330 + Math.cos(z * 0.00051) * 180;
  return Math.abs(x - riverX);
}
function biomeColor(x, z, h) {
  const coast = -1900 + Math.sin(z * 0.0011) * 260 + Math.cos(z * 0.00043) * 160;
  if (x < coast) return '#2477a8';
  if (x < coast + 120) return '#e4cf96';
  if (riverDistance(x, z) < 58 && h < 170) return '#3d91c4';
  if (riverDistance(x, z) < 86 && h < 170) return '#9fc98a';
  if (h > 395) return '#eef3f6';
  if (h > 305) return '#9aa5ad';
  if (h > 215) return '#77876a';
  if (h > 150) return '#6f955f';
  const gx = Math.floor((x + 4000) / 210), gz = Math.floor((z + 4000) / 210);
  const pick = Math.abs((gx * 37 + gz * 91 + ((gx * gz) % 7)) % 7);
  return ['#79a85b', '#8fba62', '#c9b96a', '#6f9e57', '#a8bf6d', '#d6c47c', '#87b06a'][pick];
}
function shadeColor(hex, f) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}
function forwardVec(h = plane.heading) { return { x: Math.sin(h), z: -Math.cos(h) }; }
function rightVec(h = plane.heading) { return { x: Math.cos(h), z: Math.sin(h) }; }
function camera() {
  const f = forwardVec();
  return { x: plane.x - f.x * 48, y: plane.y + 17, z: plane.z - f.z * 48 };
}
function project(x, y, z) {
  const c = camera();
  const dx = x - c.x, dy = y - c.y, dz = z - c.z;
  const f = forwardVec(), r = rightVec();
  let cx = dx * r.x + dz * r.z;
  let cz = dx * f.x + dz * f.z;
  let cy = dy;
  const p = plane.pitch * 0.52;
  const y2 = cy * Math.cos(p) - cz * Math.sin(p);
  const z2 = cy * Math.sin(p) + cz * Math.cos(p);
  cy = y2; cz = z2;
  const roll = plane.roll * 0.34;
  const x3 = cx * Math.cos(roll) - cy * Math.sin(roll);
  const y3 = cx * Math.sin(roll) + cy * Math.cos(roll);
  if (!Number.isFinite(x3 + y3 + cz) || cz < 7) return null;
  const s = view.focal / cz;
  return { x: view.cx + x3 * s, y: view.cy - y3 * s, s, z: cz };
}
function poly(points, fill, stroke) {
  const pts = points.filter(Boolean);
  if (pts.length < 3) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  return true;
}
function line(a, b, color, width = 1) {
  if (!a || !b) return;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function text(str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function roundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
