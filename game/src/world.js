// GREYMAW v4b "THE PACK HUNTS IN 3D" — world.js
// The painted 3D world. The world comes FIRST, before any label: gradient
// sky, faceted pines, textured ground, fog, and a campfire that actually
// glows. Shape + depth + light do the work that text used to do.
//
// Everything is deterministic from the seeded rng, so the cover is frozen
// and the dossier matches across runs. No Math.random, no network.
import { range } from './random.js';

export function buildWorld(THREE, rng) {
  const group = new THREE.Group();

  // --- Gradient sky: a big sphere, dark indigo at the top, ember orange
  // at the horizon where the last light dies. BackSide, no fog on it.
  const skyGeo = new THREE.SphereGeometry(140, 24, 16);
  const skyPos = skyGeo.attributes.position;
  const skyCol = new Float32Array(skyPos.count * 3);
  const top = [0.05, 0.06, 0.16];
  const mid = [0.16, 0.12, 0.28];
  const hor = [0.55, 0.28, 0.12];
  for (let i = 0; i < skyPos.count; i++) {
    const y = skyPos.getY(i) / 140; // -1..1
    let c;
    if (y > 0.25) {
      const t = (y - 0.25) / 0.75;
      c = [top[0] + (mid[0] - top[0]) * (1 - t), top[1] + (mid[1] - top[1]) * (1 - t), top[2] + (mid[2] - top[2]) * (1 - t)];
    } else {
      const t = Math.max(0, (y + 0.15) / 0.4);
      c = [hor[0] + (mid[0] - hor[0]) * t, hor[1] + (mid[1] - hor[1]) * t, hor[2] + (mid[2] - hor[2]) * t];
    }
    skyCol[i * 3] = c[0]; skyCol[i * 3 + 1] = c[1]; skyCol[i * 3 + 2] = c[2];
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCol, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  group.add(sky);

  // --- A low moon: a pale disc high in the sky, the only cold light.
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(6, 24),
    new THREE.MeshBasicMaterial({ color: 0xd8dcec, fog: false })
  );
  moon.position.set(-55, 62, -95);
  moon.lookAt(0, 0, 0);
  group.add(moon);

  // --- Ground: a big circle, vertex-coloured so it reads as textured dark
  // earth — a dirt clearing at the camp, moss and pine-needle patches
  // further out, gentle undulation everywhere except the camp itself.
  const groundGeo = new THREE.CircleGeometry(70, 56, 0, Math.PI * 2);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  const gCol = new Float32Array(gPos.count * 3);
  const dirt = [0.34, 0.22, 0.13]; // redder, so it reads as earth under firelight
  const earth = [0.1, 0.12, 0.09];
  const moss = [0.1, 0.22, 0.08]; // greener, so the patches read
  const pine = [0.08, 0.1, 0.12];
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const d = Math.sqrt(x * x + z * z);
    const n = rng();
    // Gentle undulation, flat near the camp (d < 12).
    const h = d < 12 ? 0 : Math.sin(x * 0.12) * 0.35 + Math.cos(z * 0.1) * 0.35 + (rng() - 0.5) * 0.3;
    gPos.setY(i, h);
    let c;
    // Patches reach into the clearing too, so the foreground is not one
    // flat colour under the firelight.
    if (d < 9) c = n < 0.15 ? moss : n < 0.28 ? earth : dirt;
    else if (n < 0.3) c = moss;
    else if (n < 0.55) c = pine;
    else c = earth;
    // Darken with distance so the treeline swallows the ground.
    const fade = Math.max(0.35, 1 - d / 90);
    const v = 0.75 + rng() * 0.5;
    gCol[i * 3] = c[0] * fade * v; gCol[i * 3 + 1] = c[1] * fade * v; gCol[i * 3 + 2] = c[2] * fade * v;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  group.add(ground);

  // --- The lake: a dark blue disc to the west, catching the moon.
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.MeshStandardMaterial({ color: 0x1a2e4a, roughness: 0.25, metalness: 0.4, flatShading: true })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-34, 0.06, -18);
  group.add(lake);

  // --- Faceted pines: trunk + 3 stacked cones, dark blue-green, in a ring
  // beyond the camp and scattered to the treeline. Each is one individual:
  // its own height, lean and shade from the rng.
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, flatShading: true, roughness: 1 });
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: 0x14301e, flatShading: true, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x1a3a24, flatShading: true, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x0f2418, flatShading: true, roughness: 1 }),
  ];
  const trees = [];
  // Keep the sightlines clear: no tree within 8m of either staged camera
  // (the cover camera behind Ash, the night camera to the west), and no
  // tree in the central corridor from the camp to the treeline, so no
  // trunk blocks the pack.
  const clearSpots = [[-2.2, -10.5], [-8, -6]];
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const d = 20 + rng() * 42;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    let blocked = false;
    for (const [cx, cz] of clearSpots) {
      if (Math.hypot(x - cx, z - cz) < 8) { blocked = true; break; }
    }
    if (Math.abs(x) < 8 && z > -2 && z < 16) blocked = true;
    if (blocked) continue;
    const h = 6 + rng() * 7;
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, h * 0.35, 5), trunkMat);
    trunk.position.y = h * 0.17;
    t.add(trunk);
    const mat = pineMats[Math.floor(rng() * pineMats.length)];
    const tiers = [[h * 0.62, h * 0.55], [h * 0.42, h * 0.75], [h * 0.26, h * 0.95]];
    for (const [r, y] of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h * 0.42, 6), mat);
      cone.position.y = y;
      t.add(cone);
    }
    t.position.set(x, 0, z);
    t.rotation.y = rng() * Math.PI * 2;
    t.rotation.z = (rng() - 0.5) * 0.06;
    group.add(t);
    trees.push(t);
  }

  // --- The campfire at the origin: a ring of stones, crossed logs, flame
  // cones with emissive material, a point light, smoke and embers.
  const fire = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a6a66, flatShading: true, roughness: 1 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.4), stoneMat);
    st.position.set(Math.cos(a) * 0.85, 0.16, Math.sin(a) * 0.85);
    st.rotation.y = a;
    fire.add(st);
  }
  const logMat = new THREE.MeshStandardMaterial({ color: 0x4a2e14, flatShading: true, roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 5), logMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 5) * Math.PI;
    log.position.y = 0.16;
    fire.add(log);
  }
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff6a00, emissiveIntensity: 2.4, flatShading: true });
  const flameMat2 = new THREE.MeshStandardMaterial({ color: 0xffd23d, emissive: 0xffb800, emissiveIntensity: 2.8, flatShading: true });
  const flames = [];
  const flameDefs = [[0.55, 1.5, 0], [0.38, 1.1, 0.2], [0.3, 0.9, -0.25]];
  for (const [r, h, x] of flameDefs) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), flameMat);
    f.position.set(x, 0.4 + h / 2, 0);
    fire.add(f);
    flames.push(f);
  }
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 6), flameMat2);
  core.position.set(0, 0.7, 0);
  fire.add(core);
  flames.push(core);
  // The firelight: a warm point light + a thin glowing ring on the ground.
  // Kept modest so the ground's texture reads instead of washing orange.
  const fireLight = new THREE.PointLight(0xff8c2a, 38, 24, 1.6);
  fireLight.position.set(0, 1.6, 0);
  fire.add(fireLight);
  const ringGeo = new THREE.RingGeometry(8.95, 9.05, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
  const fireRing = new THREE.Mesh(ringGeo, ringMat);
  fireRing.position.y = 0.05;
  fire.add(fireRing);
  // Named for the dawn shot, which banks the fire.
  fire.userData.flames = flames;
  fire.userData.fireLight = fireLight;
  fire.userData.ring = fireRing;
  // Smoke: small transparent grey spheres that rise and fade.
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0x8a8a92, transparent: true, opacity: 0.35, flatShading: true });
  const smoke = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.35 + rng() * 0.4, 6, 5), smokeMat.clone());
    s.position.set((rng() - 0.5) * 0.6, 1.5 + i * 0.55, (rng() - 0.5) * 0.6);
    s.userData.phase = rng() * Math.PI * 2;
    fire.add(s);
    smoke.push(s);
  }
  // Embers: tiny orange points rising from the fire.
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(24 * 3);
  for (let i = 0; i < 24; i++) {
    emberPos[i * 3] = (rng() - 0.5) * 1.2;
    emberPos[i * 3 + 1] = rng() * 2.5;
    emberPos[i * 3 + 2] = (rng() - 0.5) * 1.2;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffb03d, size: 0.14 }));
  fire.add(embers);
  group.add(fire);

  // --- The rune stone circle: 7 standing stones in a ring.
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x7a7a72, flatShading: true, roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6 + rng() * 0.8, 0.5), runeMat);
    st.position.set(Math.cos(a) * 6.5, 0.9, Math.sin(a) * 6.5 - 2);
    st.rotation.y = a;
    st.rotation.z = (rng() - 0.5) * 0.12;
    group.add(st);
  }

  // --- The ruined cabin: brown walls, a broken slanted roof, dark doorway.
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x5a4026, flatShading: true, roughness: 1 });
  const cabin = new THREE.Group();
  const wallGeo = new THREE.BoxGeometry(3.2, 2.2, 0.35);
  const w1 = new THREE.Mesh(wallGeo, cabinMat); w1.position.set(0, 1.1, -1.4); cabin.add(w1);
  const w2 = new THREE.Mesh(wallGeo, cabinMat); w2.position.set(0, 1.1, 1.4); cabin.add(w2);
  const sideGeo = new THREE.BoxGeometry(0.35, 2.2, 2.8);
  const w3 = new THREE.Mesh(sideGeo, cabinMat); w3.position.set(-1.6, 1.1, 0); cabin.add(w3);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 3.4), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, flatShading: true, roughness: 1 }));
  roof.position.set(0.3, 2.5, 0); roof.rotation.z = 0.22; cabin.add(roof);
  cabin.position.set(14, 0, -10);
  cabin.rotation.y = 0.7;
  group.add(cabin);

  // --- The beacon tower: four legs, a platform, an unlit brazier.
  const tower = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4a3520, flatShading: true, roughness: 1 });
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.5, 5), legMat);
    leg.position.set(x, 2.75, z);
    leg.rotation.z = -x * 0.06;
    leg.rotation.x = z * 0.06;
    tower.add(leg);
  }
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), legMat);
  platform.position.y = 5.5;
  tower.add(platform);
  const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, flatShading: true, roughness: 0.8, metalness: 0.4 }));
  brazier.position.y = 5.9;
  tower.add(brazier);
  tower.position.set(-13, 0, 8);
  group.add(tower);

  // --- The palisade arc: pointed stakes on the north side.
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x6a4a28, flatShading: true, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = -0.9 + (i / 9) * 1.8;
    const stake = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 5), stakeMat);
    stake.position.set(Math.sin(a) * 13, 1.3, -Math.cos(a) * 13);
    stake.rotation.x = 0.12;
    group.add(stake);
  }

  // --- Spike traps: small wooden frames with spikes, near the ring.
  const trapMat = new THREE.MeshStandardMaterial({ color: 0x7a5a34, flatShading: true, roughness: 1 });
  for (const [x, z, ry] of [[5.5, 4.5, 0.4], [-6, -3.5, 1.2], [3, -6.5, 2.1]]) {
    const trap = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 1.6), trapMat);
    frame.position.y = 0.09;
    trap.add(frame);
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0xb8b0a0, flatShading: true, roughness: 0.6 }));
      spike.position.set((i % 2 === 0 ? -0.4 : 0.4), 0.45, (i < 2 ? -0.4 : 0.4));
      trap.add(spike);
    }
    trap.position.set(x, 0, z);
    trap.rotation.y = ry;
    group.add(trap);
  }

  // --- The woodpile: stacked logs by the fire.
  const pile = new THREE.Group();
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 4 - r; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.22 + r * 0.42, (i - (3 - r) / 2) * 0.5);
      pile.add(log);
    }
  }
  pile.position.set(4.5, 0, 3.5);
  pile.rotation.y = 0.5;
  group.add(pile);

  // --- Fog: the dark that swallows the treeline.
  const fog = new THREE.FogExp2(0x0a0d1e, 0.028);

  function updateFire(t) {
    const flick = 0.85 + Math.sin(t * 7.3) * 0.1 + Math.sin(t * 13.7) * 0.05;
    fireLight.intensity = 38 * flick;
    for (let i = 0; i < flames.length; i++) {
      flames[i].scale.y = 0.92 + Math.sin(t * 9 + i * 1.7) * 0.1;
      flames[i].rotation.y = t * 0.6 + i;
    }
    for (const s of smoke) {
      const ph = s.userData.phase;
      s.position.y = 1.5 + ((t * 0.5 + ph) % 5.5);
      s.material.opacity = 0.35 * (1 - (s.position.y - 1.5) / 5.5);
    }
    const pos = emberGeo.attributes.position;
    for (let i = 0; i < 24; i++) {
      let y = pos.getY(i) + 0.02;
      if (y > 2.8) y = 0.2;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  return { group, fire, fireLight, fireRing, firePos: new THREE.Vector3(0, 0, 0), trees, groundY: 0, fog, updateFire };
}
