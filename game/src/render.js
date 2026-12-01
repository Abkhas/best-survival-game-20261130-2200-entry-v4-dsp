// GREYMAW v4b "THE PACK HUNTS IN 3D" — render.js
// The 3D renderer + the 2D HUD overlay + the four staged shots.
//
// One UI skin for every label: a dark rounded box, a thin gold border, one
// font (Georgia, the same as the title). No parchment panels, no text boxes
// addressed to the reader — labels live ON the world, and the cover carries
// 8–12 text elements, not a wall of text. Creatures are read by SHAPE
// (size + colour + glowing eyes), so only GREYMAW gets a name label.
//
// The 3D scene is the world (world.js) + the pack (creatures.js) + Ash.
// The 2D overlay canvas sits on top of the WebGL canvas and carries the
// HUD: the headline, the countdown, the boss label, the LUNGE!, the choice.
// For a shot, the camera and the wolves are placed deterministically and
// the fire is frozen at a fixed time, so the cover sha is identical
// across runs (cover-freeze).
import { GAME, SAVE, WOLVES, RECIPES, COMPANION, CHOICE, PACK_ROSTER } from './config.js';
import { buildWorld } from './world.js';
import { buildWolf, poseWolf } from './creatures.js';
import { mulberry32 } from './random.js';

const W = 1280;
const H = 800;
const FONT = 'Georgia, serif';
const GOLD = '#c9a227';
const INK = '#e8e2d4';

// --- Ash, seen from behind: a red cloak, a hooded head, a spear held
// low and nearly vertical so it never crosses the fire in the frame.
function buildAsh(THREE) {
  const g = new THREE.Group();
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0xa82822, flatShading: true, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9a184, flatShading: true, roughness: 0.9 });
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 6), cloakMat);
  cloak.position.y = 0.75;
  g.add(cloak);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), skinMat);
  head.position.y = 1.62;
  g.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), cloakMat);
  hood.position.y = 1.78;
  g.add(hood);
  // The spear: a slim shaft at the right side, near-vertical, tip up.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 5), new THREE.MeshStandardMaterial({ color: 0x6a4a28, flatShading: true, roughness: 1 }));
  shaft.position.set(0.55, 1.25, 0.05);
  shaft.rotation.z = -0.08;
  g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 5), new THREE.MeshStandardMaterial({ color: 0xb8b0a0, flatShading: true, roughness: 0.5, metalness: 0.5 }));
  tip.position.set(0.63, 2.35, 0.05);
  tip.rotation.z = -0.08;
  g.add(tip);
  return g;
}

function wolfPos(w) {
  return { x: Math.sin(w.angle) * w.dist, z: Math.cos(w.angle) * w.dist };
}

function faceOrigin(wolf, x, z) {
  // The wolf model faces +X; rotate it to face the fire at the origin.
  wolf.rotation.y = Math.atan2(z, -x);
}

export function createScene(THREE, canvas3d, canvas2d) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 400);

  const rng = mulberry32(GAME.seed);
  const world = buildWorld(THREE, rng);
  scene.add(world.group);
  scene.fog = world.fog;

  // Cold moonlight + a dim ambient so the dark reads as night, not black.
  const moonLight = new THREE.DirectionalLight(0x8a9ac8, 0.5);
  moonLight.position.set(-30, 40, -20);
  scene.add(moonLight);
  scene.add(new THREE.AmbientLight(0x1a2038, 1.1));
  // A dim fill from behind the camera so the wolves' camera-facing sides
  // read as shapes, not black cutouts.
  const fillLight = new THREE.DirectionalLight(0x9aa8c8, 0.35);
  fillLight.position.set(0, 8, -30);
  scene.add(fillLight);

  // Ash, standing behind the camera's start, facing the fire.
  const ash = buildAsh(THREE);
  ash.position.set(-3.2, 0, -6);
  scene.add(ash);

  // The pack: one wolf per named wolf, placed by angle + distance.
  const wolves = new Map();
  for (const spec of WOLVES) {
    const wolf = buildWolf(THREE, spec);
    const p = wolfPos(spec);
    wolf.position.set(p.x, 0, p.z);
    faceOrigin(wolf, p.x, p.z);
    const pose = spec.state === 'LUNGING' ? 'lunge' : spec.state === 'PROWLING' ? 'prowl' : spec.state === 'STALKING' ? 'stalk' : spec.state === 'HOWLING' ? 'howl' : spec.state === 'BRISTLING' ? 'prowl' : 'prowl';
    poseWolf(wolf, pose);
    scene.add(wolf);
    wolves.set(spec.id, { group: wolf, spec });
  }

  // The 2D overlay canvas for the HUD.
  const octx = canvas2d.getContext('2d');
  octx.textBaseline = 'middle';

  function project(v3) {
    const v = v3.clone().project(camera);
    return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, behind: v.z > 1 };
  }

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
    const pad = opts.pad !== undefined ? opts.pad : 12;
    const w = tw + pad * 2;
    const h = size + 16;
    const cx = opts.center ? x - w / 2 : x;
    const cy = y - h / 2;
    octx.fillStyle = 'rgba(8, 10, 18, 0.85)';
    rr(cx, cy, w, h, 8);
    octx.fill();
    octx.strokeStyle = opts.border || GOLD;
    octx.lineWidth = 1.5;
    octx.stroke();
    octx.fillStyle = opts.color || INK;
    octx.fillText(text, cx + pad, y + 1);
    return w;
  }

  function bigText(x, y, text, size, color, center = true) {
    octx.font = `bold ${size}px ${FONT}`;
    octx.textAlign = center ? 'center' : 'left';
    octx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    octx.fillText(text, x + 3, y + 3);
    octx.fillStyle = color;
    octx.fillText(text, x, y);
    octx.textAlign = 'left';
  }

  function clearOverlay() {
    octx.clearRect(0, 0, W, H);
  }

  function drawCountdown(y) {
    const s = SAVE.cover;
    chip(W / 2, y, `FIRELIGHT ${s.firelight}m · WOLVES AT ${s.wolvesAt}m · DAWN IN ${s.dawnIn}`, 28, { center: true, bold: true });
  }

  function drawVitals(x, y, vitals) {
    // Right-aligned: measure first so the chip never runs off the edge.
    const text = `HEALTH ${vitals.health} · HUNGER ${vitals.hunger} · WARMTH ${vitals.warmth}`;
    octx.font = `19px ${FONT}`;
    const w = octx.measureText(text).width + 24;
    chip(x - w, y, text, 19);
  }

  function drawChoice(y) {
    chip(W / 2, y, `${CHOICE.text}   ${CHOICE.keys}`, 22, { center: true, bold: true });
  }

  function drawCompanion(x, y) {
    chip(x, y, `${COMPANION.name}: ${COMPANION.line}`, 17);
  }

  function drawBeacon(x, y) {
    // Right-aligned like the vitals chip.
    const text = `◆ BEACON ${SAVE.totals.beacon}/${SAVE.totals.beaconMax}`;
    octx.font = `bold 19px ${FONT}`;
    const w = octx.measureText(text).width + 24;
    chip(x - w, y, text, 19, { bold: true });
  }

  function drawDayTime(x, y, time, day) {
    chip(x, y, `DAY ${day} · ${time} · NIGHT ${SAVE.night}`, 19);
  }

  // ONE dashed red path on the ground: the real-time telegraph.
  let dashLine = null;
  function drawDashedPath(from, to) {
    if (dashLine) { scene.remove(dashLine); dashLine.geometry.dispose(); }
    const pts = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push(new THREE.Vector3(from.x + (to.x - from.x) * t, 0.09, from.z + (to.z - from.z) * t));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    dashLine = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0xff3d2e, dashSize: 0.7, gapSize: 0.45 }));
    dashLine.computeLineDistances();
    scene.add(dashLine);
  }

  function hideDashedPath() {
    if (dashLine) { scene.remove(dashLine); dashLine = null; }
  }

  // The spear arc for the night shot: a parabolic 3D arc + a spear mid-flight.
  let spearArc = null;
  let spearMesh = null;
  function drawSpearArc(from, to) {
    if (spearArc) { scene.remove(spearArc); }
    if (spearMesh) { scene.remove(spearMesh); }
    const pts = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      const y = 1.6 + Math.sin(t * Math.PI) * 3.2 - t * 0.4;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    spearArc = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd23d }));
    scene.add(spearArc);
    const mid = pts[10];
    const next = pts[11];
    spearMesh = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), new THREE.MeshStandardMaterial({ color: 0x6a4a28, flatShading: true }));
    spearMesh.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.35, 5), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, flatShading: true, metalness: 0.5, roughness: 0.4 }));
    tip.position.y = 0.95;
    spearMesh.add(tip);
    spearMesh.position.copy(mid);
    const dir = next.clone().sub(mid).normalize();
    spearMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(spearMesh);
  }

  function hideSpearArc() {
    if (spearArc) { scene.remove(spearArc); spearArc = null; }
    if (spearMesh) { scene.remove(spearMesh); spearMesh = null; }
  }

  function placeCamera(px, py, pz, lx, ly, lz) {
    camera.position.set(px, py, pz);
    camera.lookAt(lx, ly, lz);
  }

  function setWolfPose(id, pose, dist, angle) {
    const w = wolves.get(id);
    if (!w) return;
    const p = { x: Math.sin(angle) * dist, z: Math.cos(angle) * dist };
    w.group.position.set(p.x, 0, p.z);
    w.group.rotation.set(0, 0, 0);
    faceOrigin(w.group, p.x, p.z);
    poseWolf(w.group, pose);
  }

  function renderFrame(t) {
    world.updateFire(t);
    renderer.render(scene, camera);
  }

  // --- The four shots. Each is deterministic: fixed camera, fixed wolf
  // positions, the fire frozen at a fixed time, so the cover sha is stable.
  function renderShot(name) {
    clearOverlay();
    hideSpearArc();
    const T = 1.0; // frozen fire time for every shot
    if (name === 'cover') {
      // Low camera behind Ash, across the fire to the dark treeline.
      // Closer now, so the pack reads as big silhouettes, not small shapes.
      placeCamera(-1.5, 2.4, -8, 1, 1.0, 10);
      ash.position.set(-2.5, 0, -5);
      ash.visible = true;
      // The pack as placed in config; SABLE lunges at the ring's edge.
      for (const spec of WOLVES) {
        const w = wolves.get(spec.id);
        const p = wolfPos(spec);
        w.group.position.set(p.x, 0, p.z);
        w.group.rotation.set(0, 0, 0);
        faceOrigin(w.group, p.x, p.z);
        const pose = spec.state === 'LUNGING' ? 'lunge' : spec.state === 'PROWLING' ? 'prowl' : spec.state === 'STALKING' ? 'stalk' : spec.state === 'HOWLING' ? 'howl' : 'prowl';
        poseWolf(w.group, pose);
        // Only the five nearest read on the cover; the rest are distant
        // silhouettes at the treeline (still in the scene, eyes glowing).
        w.group.visible = true;
      }
      // GREYMAW circles in profile, closer and clear of the rune stones,
      // so the giant white alpha reads as a long white shape, not a
      // head-on blob. rotation.y = the wolf's angle faces it tangentially.
      setWolfPose('greymaw', 'prowl', 10, 0.75);
      wolves.get('greymaw').group.rotation.y = 0.75;
      // ONE dashed path: from SABLE toward the fire.
      const sable = wolves.get('sable');
      drawDashedPath(
        { x: sable.group.position.x, z: sable.group.position.z },
        { x: sable.group.position.x * 0.35, z: sable.group.position.z * 0.35 }
      );
      renderFrame(T);
      // HUD: 10 text elements.
      bigText(W / 2, 66, GAME.quote, 54, '#e8c96a');
      drawCountdown(128);
      drawDayTime(16, 30, SAVE.cover.time, SAVE.day);
      drawVitals(W - 16, 30, SAVE.vitals);
      const gm = wolves.get('greymaw');
      const gp = project(new THREE.Vector3(gm.group.position.x, 2.6, gm.group.position.z));
      chip(gp.x, gp.y, 'GREYMAW · CIRCLING 11m', 21, { center: true, bold: true });
      const sp = project(new THREE.Vector3(sable.group.position.x, 2.2, sable.group.position.z));
      bigText(sp.x, sp.y - 34, 'LUNGE!', 34, '#ff5a3d');
      bigText(sp.x, sp.y - 2, '−12', 26, '#ffd23d');
      drawChoice(H - 36);
      drawCompanion(16, H - 92);
      drawBeacon(W - 16, H - 92);
    } else if (name === 'night') {
      // Wider, from the west: the spear in flight, GREYMAW lunging.
      placeCamera(-8, 3.0, -6, 5, 1.2, 10);
      ash.position.set(-3.2, 0, -6);
      ash.visible = true;
      setWolfPose('greymaw', 'lunge', 9.5, 0.3);
      setWolfPose('sable', 'prowl', 11, -0.2);
      setWolfPose('rust', 'prowl', 12, -0.7);
      setWolfPose('frost', 'stalk', 13, 0.9);
      setWolfPose('bristle', 'prowl', 12, -1.2);
      setWolfPose('ashen', 'howl', 16, 1.4);
      setWolfPose('kraa', 'prowl', 13, -1.6);
      setWolfPose('viper', 'stalk', 10, 1.9);
      // The spear arc: from Ash's hand to GREYMAW.
      const gm = wolves.get('greymaw');
      drawSpearArc({ x: -1.5, z: -5.5 }, { x: gm.group.position.x, z: gm.group.position.z });
      renderFrame(T);
      bigText(W / 2, 62, 'THE SPEAR FLIES TRUE', 46, '#e8c96a');
      drawCountdown(120);
      drawDayTime(16, 30, SAVE.nightState.time, SAVE.day);
      drawVitals(W - 16, 30, SAVE.vitals);
      const gp = project(new THREE.Vector3(gm.group.position.x, 2.8, gm.group.position.z));
      chip(gp.x, gp.y, 'GREYMAW · LUNGING 9.5m', 21, { center: true, bold: true });
      bigText(gp.x, gp.y - 36, '−12', 30, '#ffd23d');
      drawChoice(H - 36);
      drawCompanion(16, H - 92);
      drawBeacon(W - 16, H - 92);
    } else if (name === 'ledger') {
      // The proof screen: the camp from high above, dimmed, with the hunt
      // ledger in the game's own skin on top. Big numbers, 42 recipes,
      // the pack roster, the hunt totals.
      placeCamera(0, 26, -14, 0, 0, 4);
      ash.visible = false;
      for (const w of wolves.values()) w.group.visible = true;
      renderFrame(T);
      octx.fillStyle = 'rgba(6, 8, 14, 0.88)';
      octx.fillRect(0, 0, W, H);
      const t = SAVE.totals;
      bigText(W / 2, 52, 'GREYMAW — THE HUNT LEDGER', 38, '#e8c96a');
      chip(W / 2, 96, `DAY 7 · 20:00 · NIGHT 7 · FIRELIGHT 9m`, 20, { center: true });
      // Big-number banner.
      const banner = [
        ['7', 'NIGHTS'], ['118', 'WOOD'], ['42', 'RECIPES'], ['8', 'WOLVES'],
        ['12', 'REPELLED'], ['3', 'BOSS HITS'], ['3/5', 'BEACON'],
      ];
      const bw = W / banner.length;
      for (let i = 0; i < banner.length; i++) {
        const cx = bw * i + bw / 2;
        bigText(cx, 168, banner[i][0], 52, '#ffd23d');
        octx.font = `bold 17px ${FONT}`;
        octx.textAlign = 'center';
        octx.fillStyle = INK;
        octx.fillText(banner[i][1], cx, 202);
        octx.textAlign = 'left';
      }
      // Hunt totals line.
      chip(W / 2, 238, `WOLVES REPELLED 12 · BOSS HITS 3 · TRAPS SPRUNG 4 · STEPS 1680 · EVENTS 57`, 19, { center: true });
      // The 42 recipes in four columns. 13px + the "+" dropped from the
      // cost so the longest line fits its 300px column without overlap.
      const kinds = ['TOOLS', 'STRUCTURES', 'FOOD', 'GEAR'];
      const colW = 300;
      const startX = 24;
      let y = 292;
      for (let k = 0; k < kinds.length; k++) {
        const list = RECIPES.filter((r) => r.kind === kinds[k]);
        const x = startX + k * colW;
        octx.font = `bold 18px ${FONT}`;
        octx.fillStyle = GOLD;
        octx.fillText(`${kinds[k]} · ${list.length}`, x, y);
        octx.font = `12px ${FONT}`;
        octx.fillStyle = INK;
        for (let i = 0; i < list.length; i++) {
          let line = `${list[i].name} — ${list[i].cost.replaceAll(' + ', ' ')}`;
          while (octx.measureText(line).width > colW - 8 && line.length > 12) {
            line = line.slice(0, -4) + '…';
          }
          octx.fillText(line, x, y + 24 + i * 22);
        }
      }
      // The pack roster: two per row so no entry overlaps its neighbour.
      const ry = 292 + 24 + 12 * 22 + 18;
      octx.font = `bold 18px ${FONT}`;
      octx.fillStyle = GOLD;
      octx.fillText('THE PACK — 8 NAMED WOLVES', 24, ry);
      octx.font = `15px ${FONT}`;
      octx.fillStyle = INK;
      for (let i = 0; i < PACK_ROSTER.length; i++) {
        const r = PACK_ROSTER[i];
        const x = 24 + (i % 2) * 620;
        const yy = ry + 26 + Math.floor(i / 2) * 24;
        octx.fillText(`${r.name} · ${r.state} · REPELLED ${r.repelled} · HITS ${r.hits}`, x, yy);
      }
      // Totals line.
      chip(W / 2, H - 30, `WOOD 118 · STONE 74 · BERRIES 63 · HERBS 31 · FISH 24 · MEAT 18 · CRAFTED 14`, 18, { center: true });
    } else if (name === 'dawn') {
      // DAY 8 06:00: the fire banked at 3m, the pack retreating to the
      // treeline, a warm dawn washing over the camp. The beacon is lit.
      // Same low camera as the cover, a touch further back so the beacon
      // tower's lit top stays in frame.
      placeCamera(-2.2, 3.0, -11.5, 1.5, 1.0, 10);
      ash.position.set(-3.2, 0, -6);
      ash.visible = true;
      // Warm dawn light.
      const dawnLight = new THREE.DirectionalLight(0xffb36a, 1.1);
      dawnLight.position.set(30, 18, -10);
      scene.add(dawnLight);
      // The fire is banked: shrink the ring to 3m, the flames to half,
      // and the firelight down.
      world.fireRing.scale.set(3 / 9, 3 / 9, 1);
      world.fire.userData.flames.forEach((f) => f.scale.set(0.45, 0.45, 0.45));
      world.fireLight.intensity = 12;
      // The beacon is lit on its tower.
      const beaconFlame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffc23d }));
      beaconFlame.position.set(-13, 7.2, 8);
      scene.add(beaconFlame);
      const beaconLight = new THREE.PointLight(0xffa03d, 18, 16, 1.6);
      beaconLight.position.set(-13, 7.0, 8);
      scene.add(beaconLight);
      // All eight wolves retreat: turned away, toward the treeline, close
      // enough to read as eight retreating shapes.
      for (const spec of WOLVES) {
        const w = wolves.get(spec.id);
        const p = { x: Math.sin(spec.angle) * (spec.dist + 1.5), z: Math.cos(spec.angle) * (spec.dist + 1.5) };
        w.group.position.set(p.x, 0, p.z);
        w.group.rotation.set(0, 0, 0);
        w.group.rotation.y = Math.atan2(p.x, p.z); // facing away from the fire
        w.group.visible = true;
      }
      scene.fog.color.setHex(0x3a2430);
      renderFrame(T);
      // A warm dawn wash over the whole frame, strongest at the top.
      const grad = octx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(255, 150, 80, 0.30)');
      grad.addColorStop(0.55, 'rgba(255, 120, 80, 0.12)');
      grad.addColorStop(1, 'rgba(255, 120, 80, 0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, W, H);
      bigText(W / 2, 66, 'GREYMAW — DAY 8 DAWNS', 48, '#ffd9a0');
      chip(W / 2, 124, 'NIGHTS SURVIVED 7 · THE PACK RETREATS · BEACON LIT', 22, { center: true, bold: true });
      drawDayTime(16, 30, SAVE.dawn.time, 8);
      drawVitals(W - 16, 30, SAVE.dawnVitals);
      drawBeacon(W - 16, H - 92);
      drawCompanion(16, H - 92);
      scene.remove(dawnLight);
      scene.remove(beaconFlame);
      scene.remove(beaconLight);
      // Restore the ring for later shots.
      world.fireRing.scale.set(1, 1, 1);
      world.fireLight.intensity = 38;
    }
    return true;
  }

  return {
    scene, camera, renderer, world, wolves, ash,
    renderShot, renderFrame, project,
    drawDashedPath, hideDashedPath, drawSpearArc, hideSpearArc,
    canvas2d, octx,
  };
}
