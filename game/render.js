// Skylark Run renderer: sky, terrain, runway, rings, aircraft, HUD panels, and overlays.
'use strict';
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, '#6fc3f5'); g.addColorStop(0.42, '#bfe7ff'); g.addColorStop(0.66, '#ffe9b8'); g.addColorStop(0.78, '#a8c98a'); g.addColorStop(1, '#6f9e57');
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  const sun = project(plane.x + 1800, 760, plane.z - 4200) || { x: view.w * 0.78, y: view.h * 0.16, s: 1 };
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 92, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,244,180,0.16)'; ctx.fill();
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 58, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,244,180,0.24)'; ctx.fill();
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,244,180,0.96)'; ctx.fill();
  for (const c of WORLD.clouds) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.x < -220 || p.x > view.w + 220 || p.y < -90 || p.y > view.h * 0.64) continue;
    const w = clamp(c.s * p.s * 0.08, 20, 210), h = w * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${c.a})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w, h, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x - w * 0.38, p.y + h * 0.22, w * 0.58, h * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + w * 0.34, p.y + h * 0.12, w * 0.5, h * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x - w * 0.08, p.y - h * 0.28, w * 0.46, h * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawGroundBase() {
  const horizon = clamp(view.cy + plane.pitch * 130 + 18, view.h * 0.3, view.h * 0.72);
  const g = ctx.createLinearGradient(0, horizon, 0, view.h);
  g.addColorStop(0, '#9fc98a'); g.addColorStop(0.35, '#7fae62'); g.addColorStop(1, '#5d8f4c');
  ctx.fillStyle = g; ctx.fillRect(0, horizon, view.w, view.h - horizon);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const y = horizon + (view.h - horizon) * (i / 6) ** 1.7;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(view.w, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(46,94,52,0.16)';
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath(); ctx.moveTo(view.cx + i * 18, horizon); ctx.lineTo(view.cx + i * view.w * 0.16, view.h); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(214,196,124,0.16)';
  ctx.beginPath(); ctx.moveTo(0, horizon + (view.h - horizon) * 0.42); ctx.lineTo(view.w * 0.34, horizon + (view.h - horizon) * 0.42); ctx.lineTo(view.w * 0.22, view.h); ctx.lineTo(0, view.h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(view.w * 0.68, horizon + (view.h - horizon) * 0.36); ctx.lineTo(view.w, horizon + (view.h - horizon) * 0.36); ctx.lineTo(view.w, view.h); ctx.lineTo(view.w * 0.82, view.h); ctx.closePath(); ctx.fill();
}
function drawTerrain() {
  drawGroundBase();
  const spacing = 140, range = 15;
  const baseX = Math.floor(plane.x / spacing) * spacing;
  const baseZ = Math.floor(plane.z / spacing) * spacing;
  const quads = [];
  for (let ix = -range; ix < range; ix++) {
    for (let iz = -range; iz < range; iz++) {
      const x0 = baseX + ix * spacing, z0 = baseZ + iz * spacing;
      const x1 = x0 + spacing, z1 = z0 + spacing;
      const pts = [
        project(x0, terrainHeight(x0, z0), z0), project(x1, terrainHeight(x1, z0), z0),
        project(x1, terrainHeight(x1, z1), z1), project(x0, terrainHeight(x0, z1), z1),
      ];
      if (pts.some((p) => !p)) continue;
      const zAvg = pts.reduce((s, p) => s + p.z, 0) / 4;
      const h = terrainHeight(x0 + spacing / 2, z0 + spacing / 2);
      const slope = clamp(1 + (terrainHeight(x0, z0) - terrainHeight(x1, z1)) * 0.0016, 0.82, 1.16);
      const hash = ((Math.abs(ix * 41 + iz * 67) % 9) - 4) * 0.018;
      quads.push({ pts, zAvg, color: shadeColor(biomeColor(x0 + spacing / 2, z0 + spacing / 2, h), slope + hash), x: x0, z: z0, h });
    }
  }
  quads.sort((a, b) => b.zAvg - a.zAvg);
  for (const q of quads) {
    poly(q.pts, q.color, 'rgba(40,70,45,0.10)');
    if (q.h > 150 && q.zAvg < 2600) {
      const p = project(q.x + 85, q.h + 18, q.z + 85);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(5 * p.s * 0.05, 1, 5), 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill(); }
    }
  }
  drawSetDressing(baseX, baseZ, spacing, range);
}
function drawSetDressing(baseX, baseZ, spacing, range) {
  for (let ix = -range; ix < range; ix++) {
    for (let iz = -range; iz < range; iz++) {
      const x = baseX + ix * spacing + ((ix * 53 + iz * 29) % 70);
      const z = baseZ + iz * spacing + ((ix * 31 + iz * 47) % 70);
      const h = terrainHeight(x, z);
      if (h < 2 || h > 230 || Math.abs(x) < 130 && Math.abs(z) < 680) continue;
      const p = project(x, h, z);
      if (!p || p.z > 2600 || p.x < -40 || p.x > view.w + 40 || p.y < -40 || p.y > view.h + 40) continue;
      const s = clamp(p.s * 0.055, 0.7, 7);
      const inTown = WORLD.towns.some((t) => Math.hypot(x - t.x, z - t.z) < t.r);
      if (inTown || (ix + iz) % 11 === 0) {
        ctx.fillStyle = '#efe3cb'; ctx.fillRect(p.x - 3.4 * s, p.y - 3.2 * s, 6.8 * s, 3.2 * s);
        ctx.fillStyle = '#9b4f3d'; ctx.beginPath(); ctx.moveTo(p.x - 4.4 * s, p.y - 3.2 * s); ctx.lineTo(p.x, p.y - 6.4 * s); ctx.lineTo(p.x + 4.4 * s, p.y - 3.2 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe98a'; ctx.fillRect(p.x - 1.6 * s, p.y - 2.1 * s, 1.1 * s, 1.1 * s); ctx.fillRect(p.x + 0.8 * s, p.y - 2.1 * s, 1.1 * s, 1.1 * s);
      } else if ((ix * 3 + iz) % 5 === 0) {
        ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, s * 0.5); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 4 * s); ctx.stroke();
        ctx.fillStyle = '#2f6b35'; ctx.beginPath(); ctx.arc(p.x, p.y - 6 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#2f6b35'; ctx.beginPath(); ctx.moveTo(p.x, p.y - 8 * s); ctx.lineTo(p.x - 3 * s, p.y); ctx.lineTo(p.x + 3 * s, p.y); ctx.closePath(); ctx.fill();
      }
    }
  }
  drawAirfieldBuildings();
}
function drawAirfieldBuildings() {
  const hangars = [
    { x: -150, z: 260, w: 92, d: 58 }, { x: 158, z: 120, w: 84, d: 52 }, { x: 170, z: -260, w: 76, d: 48 },
  ];
  for (const b of hangars) {
    const p = project(b.x, 2, b.z);
    if (!p || p.z > 2200) continue;
    const s = clamp(p.s * 0.055, 0.8, 8);
    ctx.fillStyle = '#dfe8ef'; ctx.fillRect(p.x - b.w * s * 0.09, p.y - b.d * s * 0.12, b.w * s * 0.18, b.d * s * 0.12);
    ctx.fillStyle = '#527a9e'; ctx.beginPath(); ctx.moveTo(p.x - b.w * s * 0.11, p.y - b.d * s * 0.12); ctx.lineTo(p.x, p.y - b.d * s * 0.24); ctx.lineTo(p.x + b.w * s * 0.11, p.y - b.d * s * 0.12); ctx.closePath(); ctx.fill();
  }
  const tower = project(132, 2, 330);
  if (tower && tower.z < 2200) {
    const s = clamp(tower.s * 0.055, 0.8, 8);
    ctx.fillStyle = '#eef3f6'; ctx.fillRect(tower.x - 2 * s, tower.y - 14 * s, 4 * s, 14 * s);
    ctx.fillStyle = '#20324a'; ctx.fillRect(tower.x - 4 * s, tower.y - 18 * s, 8 * s, 4 * s);
    ctx.fillStyle = '#54c8ff'; ctx.fillRect(tower.x - 3 * s, tower.y - 17.4 * s, 6 * s, 2.2 * s);
  }
  const sock = project(-86, 3, 520);
  if (sock && sock.z < 2200) {
    const s = clamp(sock.s * 0.055, 0.8, 8);
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = Math.max(1, s * 0.6); ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - 10 * s); ctx.stroke();
    ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.moveTo(sock.x, sock.y - 10 * s); ctx.lineTo(sock.x + 9 * s, sock.y - 8 * s); ctx.lineTo(sock.x, sock.y - 6 * s); ctx.closePath(); ctx.fill();
  }
}
function drawRunway() {
  const r = WORLD.runway;
  const halfW = r.width / 2, halfL = r.length / 2, segment = 70;
  for (let z = -halfL; z < halfL; z += segment) {
    const z2 = Math.min(halfL, z + segment);
    const a = project(r.x - halfW, 1, z), b = project(r.x + halfW, 1, z);
    const c = project(r.x + halfW, 1, z2), d = project(r.x - halfW, 1, z2);
    if (a && b && c && d) poly([a, b, c, d], '#30343b', 'rgba(255,255,255,0.22)');
  }
  for (let i = -4; i <= 4; i++) {
    const z = i * 105;
    line(project(-3, 2, z - 28), project(-3, 2, z + 28), 'rgba(255,255,255,0.9)', 3);
    line(project(3, 2, z - 28), project(3, 2, z + 28), 'rgba(255,255,255,0.9)', 3);
  }
  for (const endZ of [-halfL + 18, halfL - 18]) {
    for (let x = -28; x <= 28; x += 14) {
      line(project(x, 2, endZ - 22), project(x, 2, endZ + 22), 'rgba(255,255,255,0.95)', 4);
    }
  }
  for (let z = halfL + 55; z <= halfL + 430; z += 62) {
    const p = project(0, 5, z);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.s * 0.05, 1, 5), 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    line(project(-18, 3, z), project(18, 3, z), 'rgba(255,255,255,0.55)', 2);
  }
  for (let i = 0; i < 4; i++) {
    const p = project(-r.width / 2 - 18, 6, halfL - 70 - i * 24);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3.2 * p.s * 0.05, 1, 5), 0, Math.PI * 2); ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5964'; ctx.fill(); }
  }
  for (const sx of [-r.width / 2 - 8, r.width / 2 + 8]) {
    for (let z = -r.length / 2; z <= r.length / 2; z += 90) {
      const p = project(sx, 4, z);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.4 * p.s * 0.05, 1, 4), 0, Math.PI * 2); ctx.fillStyle = '#ffe98a'; ctx.fill(); }
    }
  }
  const label = project(0, 8, r.z + r.length / 2 + 70);
  if (label) text('SKYLARK FIELD', label.x, label.y, clamp(15 * label.s * 0.05, 8, 18), '#ffffff', 'center', 800);
}
function drawRings(now) {
  WORLD.rings.forEach((ring, i) => {
    const p = project(ring.x, ring.y, ring.z);
    if (!p) return;
    const active = i === game.ring && game.state !== 'landed';
    const done = i < game.ring;
    const pulse = active ? 1 + Math.sin(now * 0.006) * 0.05 : 1;
    const rx = clamp(ring.r * p.s * pulse, 8, 260), ry = rx * 0.72;
    if (active) {
      const top = project(ring.x, ring.y + 260, ring.z);
      const bottom = project(ring.x, terrainHeight(ring.x, ring.z) + 4, ring.z);
      if (top && bottom) line(top, bottom, 'rgba(255,216,77,0.28)', Math.max(2, rx * 0.05));
      ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(255,216,77,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(view.cx, view.cy + view.h * 0.1); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-plane.roll * 0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = done ? 'rgba(120,255,170,0.55)' : active ? '#ffd84d' : 'rgba(90,220,255,0.75)';
    ctx.lineWidth = active ? 7 : 4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.strokeStyle = active ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    text(done ? '✓' : String(i + 1), p.x, p.y - ry - 12, clamp(18 * p.s * 0.05, 10, 22), active ? '#ffd84d' : '#eaf7ff', 'center', 900);
  });
}
function drawPlane(now) {
  const ground = project(plane.x, terrainHeight(plane.x, plane.z) + 2, plane.z);
  if (ground && plane.y < 260) {
    ctx.beginPath(); ctx.ellipse(ground.x, ground.y, clamp(42 * ground.s * 0.05, 8, 52), clamp(10 * ground.s * 0.05, 3, 14), 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.fill();
  }
  const cx = view.cx, cy = view.cy + view.h * 0.17 - plane.pitch * 42;
  const s = Math.min(view.w, view.h) / 720;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.72); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(20,35,55,0.22)'; ctx.beginPath(); ctx.ellipse(0, 58, 150, 18, 0, 0, Math.PI * 2); ctx.fill();
  if (!plane.grounded && plane.speed > 62) {
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-172, 34); ctx.quadraticCurveTo(-205, 92, -150, 150); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(172, 34); ctx.quadraticCurveTo(205, 92, 150, 150); ctx.stroke();
  }
  if (plane.damage > 40 && !plane.grounded) {
    ctx.fillStyle = 'rgba(70,80,92,0.35)';
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      ctx.beginPath(); ctx.ellipse(Math.sin(now * 0.01 + i) * 8, 96 + t * 120, 10 + t * 26, 7 + t * 16, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  const wingGrad = ctx.createLinearGradient(-190, 0, 190, 48);
  wingGrad.addColorStop(0, '#dbe9f6'); wingGrad.addColorStop(0.5, '#ffffff'); wingGrad.addColorStop(1, '#c9d9ea');
  ctx.fillStyle = wingGrad; ctx.strokeStyle = '#20324a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-190, 18); ctx.lineTo(-42, -6); ctx.lineTo(42, -6); ctx.lineTo(190, 18); ctx.lineTo(168, 42); ctx.lineTo(38, 24); ctx.lineTo(-38, 24); ctx.lineTo(-168, 42); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(32,50,74,0.28)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-150, 24); ctx.lineTo(-48, 8); ctx.moveTo(150, 24); ctx.lineTo(48, 8); ctx.stroke();
  const bodyGrad = ctx.createLinearGradient(-46, -60, 46, 96);
  bodyGrad.addColorStop(0, '#ffffff'); bodyGrad.addColorStop(0.55, '#d7e6f5'); bodyGrad.addColorStop(1, '#a9c4de');
  ctx.fillStyle = bodyGrad; ctx.strokeStyle = '#20324a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 18, 46, 78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffcf4d'; ctx.beginPath(); ctx.moveTo(-42, 78); ctx.lineTo(42, 78); ctx.lineTo(24, 104); ctx.lineTo(-24, 104); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#20324a'; ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(10, 92); ctx.lineTo(-10, 92); ctx.closePath(); ctx.fill();
  const glass = ctx.createLinearGradient(-24, -44, 24, 20);
  glass.addColorStop(0, '#bdf1ff'); glass.addColorStop(0.55, '#54c8ff'); glass.addColorStop(1, '#2477a8');
  ctx.fillStyle = glass; ctx.beginPath(); ctx.ellipse(0, -12, 27, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.beginPath(); ctx.ellipse(-8, -24, 9, 15, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,55,0.55)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -76, 58, 10, Math.sin(now * 0.05) * 0.08, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff5964'; ctx.beginPath(); ctx.arc(-176, 28, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#59ffa0'; ctx.beginPath(); ctx.arc(176, 28, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,89,100,0.22)'; ctx.beginPath(); ctx.arc(-176, 28, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(89,255,160,0.22)'; ctx.beginPath(); ctx.arc(176, 28, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20324a'; ctx.fillRect(-34, 34, 68, 10);
  ctx.fillStyle = '#ffd84d'; ctx.fillRect(-28, 37, 12, 4); ctx.fillRect(-8, 37, 12, 4); ctx.fillRect(12, 37, 12, 4);
  ctx.restore();
}
function drawGaugeHorizon(x, y, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-plane.roll); ctx.translate(0, plane.pitch * r * 0.9);
  ctx.fillStyle = '#69b7ff'; ctx.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 1.5);
  ctx.fillStyle = '#7a5a35'; ctx.fillRect(-r * 1.5, 0, r * 3, r * 1.5);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.strokeStyle = '#d9f3ff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x, y + r * 0.14); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.55, y); ctx.stroke();
}
function drawCompass(obj) {
  const w = Math.min(360, view.w * 0.34), x = view.cx - w / 2, y = 14;
  roundRect(x, y, w, 34, 12, 'rgba(6,18,32,0.72)', 'rgba(190,230,255,0.35)');
  const hdg = deg(plane.heading);
  const bearing = deg(Math.atan2(obj.x - plane.x, -(obj.z - plane.z)));
  for (let d = -60; d <= 60; d += 15) {
    const val = Math.round((hdg + d + 360) % 360);
    const px = view.cx + d * (w / 120);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, y + 22); ctx.lineTo(px, y + 30); ctx.stroke();
    if (d % 30 === 0) text(String(val).padStart(3, '0'), px, y + 13, 9, '#d9f3ff', 'center', 800);
  }
  const rel = clamp(wrapPi((bearing - hdg) * Math.PI / 180), -1.05, 1.05);
  const bx = view.cx + rel * (w / 2 - 14);
  ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.moveTo(bx, y + 28); ctx.lineTo(bx - 6, y + 18); ctx.lineTo(bx + 6, y + 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(view.cx, y + 31); ctx.lineTo(view.cx - 5, y + 22); ctx.lineTo(view.cx + 5, y + 22); ctx.closePath(); ctx.fill();
}
function drawDial(x, y, r, label, value, min, max, unit) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  ctx.strokeStyle = 'rgba(217,243,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); ctx.stroke();
  }
  const t = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  text(label, x, y + r + 9, 8, '#9fd8ff', 'center', 800);
  text(`${Math.round(value)}${unit}`, x, y + r * 0.42, 10, '#ffffff', 'center', 900);
}
function drawBar(x, y, w, label, value, color) {
  text(label, x, y + 7, 10, '#9fd8ff', 'left', 800);
  text(`${Math.round(value)}%`, x + w, y + 7, 11, '#ffffff', 'right', 900);
  roundRect(x, y + 16, w, 10, 5, 'rgba(255,255,255,0.12)');
  roundRect(x, y + 16, Math.max(4, w * clamp(value, 0, 100) / 100), 10, 5, color);
}
function drawPanel(now) {
  const w = view.w, h = view.h;
  roundRect(14, 14, Math.min(430, w - 28), 92, 16, 'rgba(6,18,32,0.72)', 'rgba(190,230,255,0.35)');
  const obj = objective();
  const dist = Math.round(Math.hypot(plane.x - obj.x, plane.y - obj.y, plane.z - obj.z));
  const bearing = String(Math.round(deg(Math.atan2(obj.x - plane.x, -(obj.z - plane.z))))).padStart(3, '0');
  text('SKYLARK RUN', 30, 38, 22, '#ffffff', 'left', 900);
  text(`${obj.label} · ${dist} m · BRG ${bearing}°`, 30, 66, 16, '#ffe98a', 'left', 800);
  text(`SCORE ${game.score}  TIME ${fmt(game.time, 0)}s  PERFECT ${game.perfect}  FUEL ${Math.round(plane.fuel)}%  DMG ${Math.round(plane.damage)}%`, 30, 88, 12, '#bfe7ff', 'left', 700);
  drawCompass(obj);
  const stats = [
    ['ALT', `${Math.round(plane.y)} m`], ['SPD', `${Math.round(plane.speed)} kt`], ['HDG', `${String(Math.round(deg(plane.heading))).padStart(3, '0')}°`],
  ];
  stats.forEach((s, i) => {
    const x = w - 330 + i * 108;
    roundRect(x, 14, 96, 58, 12, 'rgba(6,18,32,0.72)', 'rgba(190,230,255,0.35)');
    text(s[0], x + 48, 32, 12, '#9fd8ff', 'center', 800);
    text(s[1], x + 48, 55, 19, '#ffffff', 'center', 900);
  });
  drawMinimap(w - 158, 86, 132);
  const py = h - 118;
  roundRect(14, py, w - 28, 104, 18, 'rgba(5,14,24,0.78)', 'rgba(190,230,255,0.32)');
  drawGaugeHorizon(74, py + 52, 38);
  text('ATTITUDE', 74, py + 96, 10, '#9fd8ff', 'center', 800);
  const gauges = [
    ['ALTITUDE', `${Math.round(plane.y)} m`], ['AIRSPEED', `${Math.round(plane.speed)} kt`],
    ['HEADING', `${String(Math.round(deg(plane.heading))).padStart(3, '0')}°`], ['V/S', `${plane.vertical >= 0 ? '+' : ''}${fmt(plane.vertical, 1)} m/s`],
  ];
  gauges.forEach((g, i) => {
    const x = 150 + i * 128;
    roundRect(x, py + 16, 112, 54, 10, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.14)');
    text(g[0], x + 56, py + 31, 10, '#9fd8ff', 'center', 800);
    text(g[1], x + 56, py + 54, 18, '#ffffff', 'center', 900);
  });
  const tx = Math.min(w - 210, 690);
  text('THROTTLE', tx + 70, py + 25, 11, '#9fd8ff', 'center', 800);
  roundRect(tx, py + 40, 140, 16, 8, 'rgba(255,255,255,0.12)');
  roundRect(tx, py + 40, 140 * plane.throttle, 16, 8, '#ffd84d');
  text(`${Math.round(plane.throttle * 100)}%`, tx + 70, py + 76, 15, '#ffffff', 'center', 900);
  const dialX = Math.min(w - 96, tx + 190);
  drawDial(dialX, py + 42, 27, 'SPEED', plane.speed, 0, 140, '');
  drawDial(dialX + 62, py + 42, 27, 'ALT', plane.y, 0, 600, '');
  const barX = dialX + 118;
  if (barX + 118 <= w - 20) {
    drawBar(barX, py + 20, 118, 'FUEL', plane.fuel, plane.fuel < 20 ? '#ff5964' : '#59ffa0');
    drawBar(barX, py + 56, 118, 'DAMAGE', plane.damage, plane.damage >= 60 ? '#ff5964' : '#ffb84d');
  }
  if (game.warning && game.state === 'flying') {
    roundRect(view.cx - 150, 56, 300, 34, 12, 'rgba(90,10,18,0.82)', 'rgba(255,179,186,0.65)');
    text(game.warning, view.cx, 73, 15, '#ffd7dc', 'center', 950);
  }
  if (game.message && now < game.messageUntil) {
    roundRect(view.cx - 220, 122, 440, 42, 14, 'rgba(6,18,32,0.78)', 'rgba(255,216,77,0.55)');
    text(game.message, view.cx, 143, 17, '#ffe98a', 'center', 900);
  }
  drawObjectiveArrow(obj);
}
function drawMinimap(x, y, size) {
  roundRect(x, y, size, size, 14, 'rgba(6,18,32,0.72)', 'rgba(190,230,255,0.35)');
  const cx = x + size / 2, cy = y + size / 2, scale = size / 5200;
  const map = (wx, wz) => ({ x: cx + (wx - plane.x) * scale, y: cy + (wz - plane.z) * scale });
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, size - 8, size - 8); ctx.clip();
  ctx.strokeStyle = 'rgba(61,145,196,0.8)'; ctx.lineWidth = 4; ctx.beginPath();
  for (let z = -2600; z <= 2600; z += 260) {
    const rx = -980 + Math.sin(z * 0.0016) * 330 + Math.cos(z * 0.00051) * 180;
    const p = map(rx, z);
    if (z === -2600) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,233,138,0.5)';
  for (const t of WORLD.towns) { const p = map(t.x, t.z); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, t.r * scale), 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 3;
  const r1 = map(-37, -490), r2 = map(37, 490); ctx.beginPath(); ctx.moveTo(r1.x, r1.y); ctx.lineTo(r2.x, r2.y); ctx.stroke();
  WORLD.rings.forEach((r, i) => {
    const p = map(r.x, r.z);
    ctx.beginPath(); ctx.arc(clamp(p.x, x + 8, x + size - 8), clamp(p.y, y + 8, y + size - 8), i === game.ring ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = i < game.ring ? '#59ffa0' : i === game.ring ? '#ffd84d' : '#54c8ff'; ctx.fill();
  });
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(plane.heading);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.restore();
  text('MAP', x + 12, y + 14, 10, '#9fd8ff', 'left', 800);
}
function drawObjectiveArrow(obj) {
  const p = project(obj.x, obj.y, obj.z);
  const dx = obj.x - plane.x, dz = obj.z - plane.z;
  const bearing = Math.atan2(dx, -dz);
  const rel = wrapPi(bearing - plane.heading);
  if (p && p.x > 30 && p.x < view.w - 30 && p.y > 30 && p.y < view.h - 140) return;
  const x = view.cx + Math.sin(rel) * Math.min(view.w * 0.34, 330);
  const y = 150 + Math.cos(rel) * 8;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rel);
  ctx.fillStyle = '#ffd84d'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.restore();
  text(obj.label, x, y + 30, 12, '#ffe98a', 'center', 800);
}
function drawOverlay() {
  if (game.state === 'flying') return;
  const w = view.w, h = view.h;
  const boxW = Math.min(500, w - 36), boxH = game.state === 'ready' ? 206 : 150;
  const x = (w - boxW) / 2, y = h * 0.105;
  roundRect(x, y, boxW, boxH, 20, 'rgba(5,16,28,0.78)', 'rgba(255,216,77,0.45)');
  if (game.state === 'ready') {
    text('SKYLARK RUN', view.cx, y + 34, 31, '#ffffff', 'center', 950);
    text('Thread five rings, then land at Skylark Field.', view.cx, y + 64, 16, '#ffe98a', 'center', 800);
    text('W/S throttle · Arrows pitch & roll · A/D yaw · Space brake', view.cx, y + 94, 13, '#d9f3ff', 'center', 700);
    text('Shift boost · Mouse hold steers · P pause · R restart', view.cx, y + 116, 13, '#d9f3ff', 'center', 700);
    text('Watch fuel & airframe — boost burns fuel, rough flying adds damage', view.cx, y + 136, 12, '#ffe98a', 'center', 700);
    roundRect(view.cx - 118, y + 150, 236, 42, 14, '#ffd84d');
    text('PRESS ENTER TO FLY', view.cx, y + 171, 16, '#172033', 'center', 950);
  } else if (game.state === 'paused') {
    text('PAUSED', view.cx, y + 48, 30, '#ffffff', 'center', 950);
    text('Press P to resume · R to restart', view.cx, y + 92, 16, '#d9f3ff', 'center', 800);
  } else if (game.state === 'landed') {
    text('MISSION COMPLETE', view.cx, y + 40, 29, '#ffffff', 'center', 950);
    text(`Clean landing · Score ${game.finalScore} · Time ${fmt(game.time, 0)}s`, view.cx, y + 78, 16, '#ffe98a', 'center', 850);
    text('Press Enter or R to fly again', view.cx, y + 112, 15, '#d9f3ff', 'center', 750);
  } else if (game.state === 'crashed') {
    text('FLIGHT ENDED', view.cx, y + 40, 29, '#ffffff', 'center', 950);
    text(game.message || 'The Skylark came down hard.', view.cx, y + 78, 15, '#ffb3ba', 'center', 850);
    text(`Rings ${game.ring}/${WORLD.rings.length} · Score ${game.score} · Press R`, view.cx, y + 112, 15, '#d9f3ff', 'center', 750);
  }
}
function drawSpeedStreaks() {
  if (plane.grounded || plane.speed < 72) return;
  const a = clamp((plane.speed - 72) / 90, 0, 0.5);
  ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = view.h * (0.12 + (i * 37 % 70) / 100);
    const x = view.cx + side * view.w * (0.3 + (i * 23 % 18) / 100);
    const len = 26 + (i * 13 % 40);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + side * len, y + len * 0.24); ctx.stroke();
  }
}
function draw(now) {
  drawSky();
  drawTerrain();
  drawRunway();
  drawRings(now);
  drawSpeedStreaks();
  drawPlane(now);
  drawPanel(now);
  drawOverlay();
  if (shotMode) window.__shotReady = true;
}
