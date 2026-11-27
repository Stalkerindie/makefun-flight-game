// Skylark Run flight model: input, physics, fuel/damage, rings, landing, and status text.
'use strict';
function reset(mode = 'ready') {
  plane.x = 0; plane.y = 9; plane.z = 430; plane.heading = 0; plane.pitch = 0; plane.roll = 0;
  plane.speed = 0; plane.throttle = 0; plane.vertical = 0; plane.grounded = true; plane.fuel = 100; plane.damage = 0;
  game.state = 'ready'; game.ring = 0; game.score = 0; game.time = 0; game.message = ''; game.landed = false; game.crashed = false; game.finalScore = 0; game.perfect = 0; game.warning = '';
  if (mode === 'approach') {
    plane.x = 24; plane.y = 104; plane.z = 715; plane.heading = -0.03; plane.pitch = -0.04; plane.roll = 0.02;
    plane.speed = 54; plane.throttle = 0.32; plane.vertical = -2.1; plane.grounded = false; plane.fuel = 17; plane.damage = 46;
    game.state = 'flying'; game.ring = WORLD.rings.length; game.score = 5250; game.time = 104; game.perfect = 2;
    game.message = 'Final approach — runway ahead'; game.messageUntil = performance.now() + 999999; game.warning = 'LOW FUEL — head home';
  }
  if (mode === 'play') {
    plane.x = -80; plane.y = 305; plane.z = -690; plane.heading = 0.66; plane.pitch = 0.03; plane.roll = -0.2;
    plane.speed = 88; plane.throttle = 0.78; plane.vertical = 2.4; plane.grounded = false; plane.fuel = 64; plane.damage = 12;
    game.state = 'flying'; game.ring = 1; game.score = 1250; game.time = 43;
  }
  if (mode === 'end') {
    plane.x = 0; plane.y = 9; plane.z = 360; plane.heading = 0; plane.pitch = 0.01; plane.roll = 0;
    plane.speed = 17; plane.throttle = 0.12; plane.vertical = 0; plane.grounded = true; plane.fuel = 24; plane.damage = 18;
    game.state = 'landed'; game.ring = WORLD.rings.length; game.score = 5350; game.time = 118; game.landed = true; game.finalScore = 5350; game.perfect = 2;
  }
  updateStatus();
}
function startFlight() {
  if (game.state === 'ready') { game.state = 'flying'; game.startedAt = performance.now(); ensureAudio(); }
  if (game.state === 'crashed' || game.state === 'landed') reset('ready');
}
function ensureAudio() {
  if (audio || shotMode) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const osc = ac.createOscillator(); const gain = ac.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = 72; gain.gain.value = 0.0;
    osc.connect(gain); gain.connect(ac.destination); osc.start();
    audio = { ac, osc, gain };
  } catch { audio = null; }
}
function beep(freq = 880, dur = 0.12, vol = 0.05) {
  if (!audio) return;
  try {
    const o = audio.ac.createOscillator(); const g = audio.ac.createGain();
    o.frequency.value = freq; g.gain.setValueAtTime(vol, audio.ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.ac.currentTime + dur);
    o.connect(g); g.connect(audio.ac.destination); o.start(); o.stop(audio.ac.currentTime + dur);
  } catch { /* sound is decorative */ }
}
function objective() {
  if (game.ring < WORLD.rings.length) {
    const r = WORLD.rings[game.ring];
    return { label: `Ring ${game.ring + 1} of ${WORLD.rings.length}`, x: r.x, y: r.y, z: r.z };
  }
  return { label: 'Land on the runway', x: 0, y: 25, z: 180 };
}
function update(dt) {
  if (game.state !== 'flying') return;
  game.time += dt;
  const k = input.keys;
  if (k.has('KeyW')) plane.throttle += dt * 0.55;
  if (k.has('KeyS')) plane.throttle -= dt * 0.55;
  plane.throttle = clamp(plane.throttle, 0.05, 1);
  let pitchIn = 0, rollIn = 0, yawIn = 0;
  if (k.has('ArrowDown')) pitchIn += 1;
  if (k.has('ArrowUp')) pitchIn -= 1;
  if (k.has('ArrowRight')) rollIn += 1;
  if (k.has('ArrowLeft')) rollIn -= 1;
  if (k.has('KeyD')) yawIn += 1;
  if (k.has('KeyA')) yawIn -= 1;
  if (input.mouseDown) {
    rollIn += clamp((input.mouseX - input.lastMouseX) * 0.01, -0.8, 0.8);
    pitchIn += clamp((input.mouseY - input.lastMouseY) * 0.008, -0.7, 0.7);
    input.lastMouseX = input.mouseX; input.lastMouseY = input.mouseY;
  }
  if (plane.grounded) {
    const groundBoost = k.has('ShiftLeft') || k.has('ShiftRight') ? 12 : 0;
    const groundBrake = k.has('Space') ? 34 : 0;
    plane.fuel = clamp(plane.fuel - dt * (0.05 + plane.throttle * 0.3), 0, 100);
    const groundThrottle = plane.fuel > 0 ? plane.throttle : 0;
    plane.speed = lerp(plane.speed, clamp(groundThrottle * 96 + (plane.fuel > 0 ? groundBoost : 0) - groundBrake, 0, 112), dt * 1.15);
    plane.heading = wrapPi(plane.heading + yawIn * dt * 0.22 * clamp(plane.speed / 45, 0, 1.4));
    plane.roll = lerp(plane.roll, 0, dt * 5);
    plane.pitch = lerp(plane.pitch, pitchIn > 0 && plane.speed > 34 ? 0.12 : 0, dt * 4);
    const gf = forwardVec();
    plane.x += gf.x * plane.speed * dt;
    plane.z += gf.z * plane.speed * dt;
    plane.y = terrainHeight(plane.x, plane.z) + 7;
    plane.vertical = 0;
    if (audio) {
      audio.osc.frequency.value = 52 + plane.throttle * 66 + plane.speed * 0.1;
      audio.gain.gain.value = 0.014 + plane.throttle * 0.024;
    }
    if (plane.speed >= 42 && pitchIn > 0) {
      plane.grounded = false;
      plane.pitch = 0.16;
      plane.vertical = 7;
      game.message = 'Airborne — climb to Ring 1';
      game.messageUntil = performance.now() + 2200;
      beep(740, 0.12, 0.05);
    } else if ((plane.z < -510 || Math.abs(plane.x) > 95) && plane.speed > 18) {
      game.state = 'crashed'; game.crashed = true; plane.damage = 100;
      game.message = 'Runway overrun — throttle up, then pitch up to lift';
      if (audio) audio.gain.gain.value = 0;
      beep(120, 0.35, 0.08);
    }
    updateStatus();
    return;
  }
  const controlAuthority = plane.damage >= 60 ? 0.7 : 1;
  plane.pitch = clamp(plane.pitch + pitchIn * dt * 0.85 * controlAuthority, -0.48, 0.55);
  plane.roll = clamp(plane.roll + rollIn * dt * 2.4 * controlAuthority, -0.95, 0.95);
  if (!rollIn) plane.roll = lerp(plane.roll, 0, dt * 1.8);
  if (!pitchIn) plane.pitch = lerp(plane.pitch, 0.01, dt * 0.7);
  const boosting = k.has('ShiftLeft') || k.has('ShiftRight');
  const boost = boosting ? 18 : 0;
  const brake = k.has('Space') ? 26 : 0;
  plane.fuel = clamp(plane.fuel - dt * (0.18 + plane.throttle * 0.62 + (boosting ? 0.35 : 0)), 0, 100);
  const targetSpeed = plane.fuel > 0
    ? clamp(22 + plane.throttle * 92 + boost - brake, 14, 132)
    : clamp(34 - plane.pitch * 40 - brake, 22, 78);
  plane.speed = lerp(plane.speed, targetSpeed, dt * 0.9);
  if (plane.speed > 125) plane.damage = clamp(plane.damage + dt * 2.2, 0, 100);
  if (plane.damage >= 100) {
    game.state = 'crashed'; game.crashed = true; plane.grounded = true;
    game.message = 'Airframe failure — damage reached 100%';
    if (audio) audio.gain.gain.value = 0;
    beep(120, 0.35, 0.08);
    updateStatus();
    return;
  }
  plane.heading = wrapPi(plane.heading + (plane.roll * 0.62 + yawIn * 0.38) * dt * clamp(plane.speed / 72, 0.45, 1.5));
  const f = forwardVec();
  plane.x += f.x * plane.speed * dt;
  plane.z += f.z * plane.speed * dt;
  plane.vertical = Math.sin(plane.pitch) * plane.speed - (plane.speed < 38 ? (38 - plane.speed) * 0.22 : 0);
  plane.y += plane.vertical * dt;
  plane.y = clamp(plane.y, -20, 950);
  if (audio) {
    audio.osc.frequency.value = 58 + plane.throttle * 74 + plane.speed * 0.12;
    audio.gain.gain.value = game.state === 'flying' ? 0.018 + plane.throttle * 0.026 : 0;
  }
  const ring = WORLD.rings[game.ring];
  if (ring) {
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r + 18) {
      const perfect = d < ring.r * 0.45;
      const clipped = !perfect && d > ring.r * 0.82;
      if (clipped) plane.damage = clamp(plane.damage + 8, 0, 100);
      game.ring += 1; game.score += perfect ? 1250 : 1000; if (perfect) game.perfect += 1;
      game.message = game.ring >= WORLD.rings.length ? 'All rings clear — land on the runway' : (clipped ? `Ring ${game.ring} clipped — airframe +8% damage` : (perfect ? `Perfect ring ${game.ring} +250` : `Ring ${game.ring} clear`));
      game.messageUntil = performance.now() + 2400; beep(perfect ? 1180 : 920, 0.14, 0.06);
    }
  }
  const groundAhead = terrainHeight(plane.x, plane.z);
  game.warning = plane.fuel <= 0 ? 'FUEL EMPTY — glide to the runway'
    : (plane.speed < 38 ? 'STALL — add throttle'
    : (plane.y < groundAhead + 55 && game.ring < WORLD.rings.length ? 'TERRAIN — climb'
    : (plane.fuel < 20 ? 'LOW FUEL — head home'
    : (plane.damage >= 60 ? 'AIRFRAME DAMAGE — fly gently'
    : (plane.speed > 125 ? 'OVERSPEED — airframe stress' : '')))));
  const ground = terrainHeight(plane.x, plane.z);
  if (plane.y <= ground + 7) {
    const onRunway = Math.abs(plane.x) < 46 && plane.z > -470 && plane.z < 470;
    const aligned = Math.abs(wrapPi(plane.heading)) < 0.28 || Math.abs(Math.abs(wrapPi(plane.heading)) - Math.PI) < 0.28;
    const gentle = plane.speed < 60 && Math.abs(plane.pitch) < 0.2 && Math.abs(plane.roll) < 0.38 && plane.vertical > -9;
    plane.y = ground + 7;
    if (onRunway && aligned && gentle && game.ring >= WORLD.rings.length) {
      game.state = 'landed'; game.landed = true; plane.grounded = true;
      if (plane.vertical < -6 || plane.speed > 52) plane.damage = clamp(plane.damage + 15, 0, 100);
      game.finalScore = game.score + 1500 + Math.max(0, Math.round(900 - game.time * 3)) - Math.round(plane.damage * 4);
      game.score = game.finalScore; beep(660, 0.18, 0.06); setTimeout(() => beep(990, 0.2, 0.05), 130);
    } else {
      game.state = 'crashed'; game.crashed = true; plane.grounded = true; plane.damage = 100;
      game.message = onRunway && game.ring < WORLD.rings.length ? 'Touchdown before the rings were clear' : (onRunway ? 'Rough arrival — too fast or not aligned' : 'Terrain strike');
      beep(120, 0.35, 0.08);
    }
    if (audio) audio.gain.gain.value = 0;
  }
  updateStatus();
}
function updateStatus() {
  const obj = objective();
  statusEl.textContent = `Skylark Run. ${game.state}. Altitude ${Math.round(plane.y)} metres, speed ${Math.round(plane.speed)} knots, heading ${Math.round(deg(plane.heading))} degrees. Fuel ${Math.round(plane.fuel)} percent, damage ${Math.round(plane.damage)} percent. Objective: ${obj.label}. Score ${game.score}.`;
}
