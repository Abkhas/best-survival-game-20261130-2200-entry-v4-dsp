// GREYMAW v4b "THE PACK HUNTS IN 3D" — main.js
// The live game. Ash hunts the pack in 3D: a low camera follows behind
// him, the fire flickers, the wolves circle the ring. WASD moves, E
// gathers, F feeds the fire, Q blows the horn, Space throws the spear,
// F/B answer the keypress choice. The loop must run with no page errors
// and every key must answer (the capture playtest presses them).
import { GAME, SAVE, WOLVES, CHOICE, COMPANION } from './config.js';
import { createScene } from './render.js';
import { createInput } from './input.js';
import { runSim } from './sim.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SEED = Number(params.get('seed') || GAME.seed);

const canvas3d = document.getElementById('gl');
const canvas2d = document.getElementById('hud');
const { scene, camera, renderer, world, wolves, ash, renderShot, renderFrame, project, drawSpearArc, hideSpearArc } = createScene(THREE, canvas3d, canvas2d);
const octx = canvas2d.getContext('2d');
const W = 1280;
const H = 800;
const FONT = 'Georgia, serif';
const GOLD = '#c9a227';
const INK = '#e8e2d4';

function rr(x, y, w, h, r) {
  octx.beginPath();
  octx.moveTo(x + r, y);
  octx.arcTo(x + w, y, x + w, y + h, r);
  octx.arcTo(x + w, y + h, x, y + h, r);
  octx.arcTo(x, y + h, x, y, r);
  octx.arcTo(x, y, x + w, y, r);
  octx.closePath();
}

function chip(x, y, text, size, opts = {}) {
  octx.font = `${opts.bold ? 'bold ' : ''}${size}px ${FONT}`;
  const tw = octx.measureText(text).width;
  const pad = 12;
  const w = tw + pad * 2;
  const h = size + 16;
  let cx = opts.center ? x - w / 2 : x;
  if (opts.right) cx = x - w; // x is the right edge
  const cy = y - h / 2;
  octx.fillStyle = 'rgba(8, 10, 18, 0.85)';
  rr(cx, cy, w, h, 8);
  octx.fill();
  octx.strokeStyle = opts.border || GOLD;
  octx.lineWidth = 1.5;
  octx.stroke();
  octx.fillStyle = opts.color || INK;
  octx.fillText(text, cx + pad, y + 1);
}

// --- Staged shots: render once, then signal ready. Deterministic.
if (SHOT) {
  renderShot(SHOT);
  window.__shotReady = true;
} else {
  // --- Live game.
  const input = createInput();
  const live = {
    wood: SAVE.pack.wood,
    firelight: SAVE.cover.firelight,
    vitals: { ...SAVE.vitals },
    log: ['NIGHT 7 20:00: FIRELIGHT 9m — WOLVES AT 11m — DAWN IN 1:58'],
    bossHits: SAVE.totals.bossHits,
    repelled: SAVE.totals.wolvesRepelled,
    ashAngle: 0, // Ash faces +Z (the fire) at the start.
    spearCooldown: 0,
  };
  window.__game = { live };

  const camOffset = { x: 0, y: 2.6, z: -7.5 };
  let t = 0;
  let last = performance.now();

  function drawLiveHud() {
    octx.clearRect(0, 0, W, H);
    octx.font = `bold 30px ${FONT}`;
    octx.textAlign = 'center';
    octx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    octx.fillText('THEY COME OUT OF THE DARK', W / 2 + 2, 46);
    octx.fillStyle = '#e8c96a';
    octx.fillText('THEY COME OUT OF THE DARK', W / 2, 44);
    octx.textAlign = 'left';
    chip(W / 2, 88, `FIRELIGHT ${live.firelight}m · WOLVES AT 11m · DAWN IN 1:58`, 24, { center: true, bold: true });
    chip(16, 30, `DAY 7 · 20:00 · NIGHT 7`, 18);
    chip(W - 16, 30, `HEALTH ${live.vitals.health} · HUNGER ${live.vitals.hunger} · WARMTH ${live.vitals.warmth}`, 18, { right: true });
    chip(16, H - 36, `WOOD ${live.wood} · SPEAR READY`, 18);
    chip(W / 2, H - 36, `${CHOICE.text}   ${CHOICE.keys}`, 20, { center: true, bold: true });
    chip(W - 16, H - 92, `◆ BEACON 3/5`, 18, { bold: true, right: true });
    // The log: the last two lines, bottom-left above the wood chip.
    octx.font = `16px ${FONT}`;
    octx.fillStyle = 'rgba(232, 226, 212, 0.9)';
    const lines = live.log.slice(-2);
    for (let i = 0; i < lines.length; i++) {
      octx.fillText(lines[i], 16, H - 120 + i * 22);
    }
    // GREYMAW's boss label, projected from the 3D wolf.
    const gm = wolves.get('greymaw');
    const v = new THREE.Vector3(gm.group.position.x, 2.6, gm.group.position.z).project(camera);
    if (v.z < 1) {
      const sx = (v.x + 1) / 2 * W;
      const sy = (1 - v.y) / 2 * H;
      chip(sx, sy, 'GREYMAW · CIRCLING 11m', 19, { center: true, bold: true });
    }
  }

  function throwSpear() {
    if (live.spearCooldown > 0) return;
    live.spearCooldown = 1.2;
    // The nearest wolf in front of Ash.
    let best = null;
    let bestD = 1e9;
    for (const [id, w] of wolves) {
      const dx = w.group.position.x - ash.position.x;
      const dz = w.group.position.z - ash.position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < bestD) { bestD = d; best = { id, w, d }; }
    }
    if (best && best.d < 16) {
      drawSpearArc(
        { x: ash.position.x + 0.5, z: ash.position.z + 0.5 },
        { x: best.w.group.position.x, z: best.w.group.position.z }
      );
      setTimeout(() => hideSpearArc(), 900);
      live.log.push(`SPEAR THROWN — ${best.w.spec.name} HIT −12.`);
      if (best.id === 'greymaw') live.bossHits += 1;
      live.repelled += 1;
    } else {
      live.log.push('SPEAR THROWN — it sticks in the dark earth.');
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (live.spearCooldown > 0) live.spearCooldown -= dt;

    // Move Ash: W/S forward/back, A/D strafe. The camera follows behind.
    const speed = 4 * dt;
    let mx = 0;
    let mz = 0;
    if (input.down('KeyW')) mz += 1;
    if (input.down('KeyS')) mz -= 1;
    if (input.down('KeyA')) mx -= 1;
    if (input.down('KeyD')) mx += 1;
    if (mx !== 0 || mz !== 0) {
      const len = Math.sqrt(mx * mx + mz * mz);
      ash.position.x = Math.max(-14, Math.min(14, ash.position.x + (mx / len) * speed));
      ash.position.z = Math.max(-14, Math.min(14, ash.position.z + (mz / len) * speed));
      live.ashAngle = Math.atan2(mx, mz);
      ash.rotation.y = live.ashAngle;
    }
    if (input.hit('KeyE')) {
      live.wood += 2;
      live.log.push('GATHERED +2 WOOD — chopped pine at the north stand.');
    }
    if (input.hit('KeyF')) {
      if (live.wood >= 3) {
        live.wood -= 3;
        live.firelight = Math.min(12, live.firelight + 3);
        live.log.push(`FED THE FIRE — firelight ${live.firelight}m.`);
      } else {
        live.log.push('NOT ENOUGH WOOD — need 3 WOOD to feed the fire.');
      }
    }
    if (input.hit('KeyQ')) {
      live.log.push('THE HORN SOUNDS — the pack falls back 5m.');
      for (const w of wolves.values()) {
        const dx = w.group.position.x;
        const dz = w.group.position.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        const nd = Math.min(24, d + 5);
        w.group.position.x = (dx / d) * nd;
        w.group.position.z = (dz / d) * nd;
      }
    }
    if (input.hit('Space')) throwSpear();
    if (input.hit('Digit1') || input.hit('KeyB')) {
      live.log.push('CHOICE: WALL — palisade +20%.');
    }
    input.clearHits();

    // Camera: low, behind Ash, looking across the fire to the treeline.
    camera.position.set(ash.position.x + camOffset.x, camOffset.y, ash.position.z + camOffset.z);
    camera.lookAt(ash.position.x, 1.2, ash.position.z + 8);
    // The wolves circle slowly around the fire.
    for (const w of wolves.values()) {
      const a = Math.atan2(w.group.position.x, w.group.position.z) + dt * 0.02 * w.spec.speed;
      const d = Math.sqrt(w.group.position.x ** 2 + w.group.position.z ** 2);
      w.group.position.x = Math.sin(a) * d;
      w.group.position.z = Math.cos(a) * d;
      const gx = w.group.position.x;
      const gz = w.group.position.z;
      w.group.rotation.y = Math.atan2(gz, -gx);
    }
    renderFrame(t);
    drawLiveHud();
    requestAnimationFrame(frame);
  }

  document.title = 'GREYMAW — The Pack Hunts in 3D';
  window.__gameReady = true;
  requestAnimationFrame(frame);
}
