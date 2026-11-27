// Skylark Run entry point: frame loop, keyboard/mouse input, and screenshot-mode setup.
'use strict';
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotMode) update(dt);
  draw(now);
  if (!shotMode) requestAnimationFrame(frame);
}
window.addEventListener('keydown', (e) => {
  input.keys.add(e.code);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter') startFlight();
  if (e.code === 'KeyR') reset('ready');
  if (e.code === 'KeyP') {
    if (game.state === 'flying') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'flying';
    updateStatus();
  }
  ensureAudio();
});
window.addEventListener('keyup', (e) => input.keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  input.mouseDown = true; input.mouseX = input.lastMouseX = e.clientX; input.mouseY = input.lastMouseY = e.clientY;
  ensureAudio(); if (game.state === 'ready') startFlight();
});
window.addEventListener('pointermove', (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
window.addEventListener('pointerup', () => { input.mouseDown = false; });

resize();
reset(shotMode === 'play' ? 'play' : shotMode === 'end' ? 'end' : shotMode === 'approach' ? 'approach' : 'ready');
draw(performance.now());
if (shotMode) window.__shotReady = true;
else requestAnimationFrame(frame);
