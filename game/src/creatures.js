// GREYMAW v4b "THE PACK HUNTS IN 3D" — creatures.js
// The pack, built from boxes and cones. In 3D the wolves are read by SHAPE:
// size + colour + glowing eyes + posture do the differentiating, not name
// labels. Only GREYMAW gets a label on the sheet. Each wolf is one
// individual: its own size, colour, markings and pose.
//
// A wolf is a low-poly silhouette: big chest, sloped back, pointed ears,
// bushy tail, four legs. From the side at a distance it must read as a
// wolf, not a box — the chest is deep, the back slopes down to the tail,
// the head is carried low when it stalks and high when it howls.
export function buildWolf(THREE, spec) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: spec.colour, flatShading: true, roughness: 0.9 });
  // GREYMAW is near-white: a faint emissive so the giant white alpha
  // reads as white in the dark instead of a grey silhouette.
  if (spec.id === 'greymaw') {
    bodyMat.emissive = new THREE.Color(0x35352e);
    bodyMat.emissiveIntensity = 0.7;
  }
  const bellyMat = new THREE.MeshStandardMaterial({ color: spec.belly, flatShading: true, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#14100c', flatShading: true, roughness: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: spec.eyes, emissive: spec.eyes, emissiveIntensity: 2.2 });

  const s = spec.size;
  // Body: a long box, deep chest, sloped back (a second smaller box).
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5 * s, 0.62 * s, 0.55 * s), bodyMat);
  body.position.set(0, 0.78 * s, 0);
  g.add(body);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.72 * s, 0.6 * s), bodyMat);
  chest.position.set(0.62 * s, 0.8 * s, 0);
  g.add(chest);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 0.3 * s, 0.5 * s), bellyMat);
  belly.position.set(-0.05 * s, 0.55 * s, 0);
  g.add(belly);
  // Head: a box carried forward, a snout box, two ear cones.
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.45 * s, 0.42 * s), bodyMat);
  head.position.set(1.05 * s, 1.05 * s, 0);
  g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.22 * s, 0.26 * s), bellyMat);
  snout.position.set(1.42 * s, 0.95 * s, 0);
  g.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.12 * s, 0.14 * s), darkMat);
  nose.position.set(1.64 * s, 0.96 * s, 0);
  g.add(nose);
  const earGeo = new THREE.ConeGeometry(0.11 * s, 0.3 * s, 4);
  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(0.95 * s, 1.36 * s, 0.14 * s);
  g.add(earL);
  const earR = new THREE.Mesh(earGeo, bodyMat);
  earR.position.set(0.95 * s, 1.36 * s, -0.14 * s);
  g.add(earR);
  // Glowing eyes: two small spheres on the head, facing forward.
  const eyeGeo = new THREE.SphereGeometry(0.055 * s, 8, 6);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(1.28 * s, 1.12 * s, 0.16 * s);
  g.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(1.28 * s, 1.12 * s, -0.16 * s);
  g.add(eyeR);
  // Tail: a tapered box angled down from the rear.
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.16 * s, 0.16 * s), bodyMat);
  tail.position.set(-0.95 * s, 0.85 * s, 0);
  tail.rotation.z = -0.5;
  g.add(tail);
  // Four legs: thin boxes, front pair slightly forward.
  const legGeo = new THREE.BoxGeometry(0.14 * s, 0.72 * s, 0.14 * s);
  const legPos = [
    [0.55 * s, 0.36 * s, 0.18 * s], [0.55 * s, 0.36 * s, -0.18 * s],
    [-0.6 * s, 0.36 * s, 0.18 * s], [-0.6 * s, 0.36 * s, -0.18 * s],
  ];
  const legs = [];
  for (const [x, y, z] of legPos) {
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.position.set(x, y, z);
    g.add(leg);
    legs.push(leg);
  }
  // Markings: the one thing that makes this wolf an individual.
  if (spec.mark === 'scar') {
    const scar = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.3 * s, 0.44 * s), darkMat);
    scar.position.set(1.02 * s, 1.05 * s, 0);
    scar.rotation.x = 0.5;
    g.add(scar);
  } else if (spec.mark === 'blaze') {
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.3 * s, 0.2 * s), bellyMat);
    blaze.position.set(1.08 * s, 1.2 * s, 0);
    g.add(blaze);
  } else if (spec.mark === 'frost muzzle') {
    const frost = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.18 * s, 0.28 * s), bellyMat);
    frost.position.set(1.4 * s, 0.92 * s, 0);
    g.add(frost);
  } else if (spec.mark === 'raised hackles') {
    for (let i = 0; i < 3; i++) {
      const hackle = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.28 * s, 4), darkMat);
      hackle.position.set((0.3 - i * 0.35) * s, 1.18 * s, 0);
      g.add(hackle);
    }
  } else if (spec.mark === 'pale stripe') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.2 * s, 0.08 * s, 0.2 * s), bellyMat);
    stripe.position.set(0, 1.1 * s, 0);
    g.add(stripe);
  } else if (spec.mark === 'white chest') {
    const chestMark = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.4 * s, 0.5 * s), bellyMat);
    chestMark.position.set(0.6 * s, 0.75 * s, 0);
    g.add(chestMark);
  }
  g.userData.legs = legs;
  g.userData.head = head;
  g.userData.body = body;
  g.userData.spec = spec;
  return g;
}

// Pose the wolf: lunge (front legs extended, body tilted forward),
// prowl (body low), stalk (crouched), howl (head up), retreat (turned away).
export function poseWolf(group, pose) {
  const legs = group.userData.legs;
  const head = group.userData.head;
  const body = group.userData.body;
  if (pose === 'lunge') {
    group.rotation.z = 0.12;
    body.rotation.z = 0.1;
    head.position.y += 0.05;
    legs[0].rotation.z = -0.7; legs[1].rotation.z = -0.7;
    legs[2].rotation.z = 0.5; legs[3].rotation.z = 0.5;
  } else if (pose === 'prowl') {
    group.position.y -= 0.12;
    body.rotation.z = -0.04;
    head.position.y -= 0.08;
  } else if (pose === 'stalk') {
    group.position.y -= 0.2;
    body.rotation.z = -0.08;
    head.position.y -= 0.14;
  } else if (pose === 'howl') {
    head.position.y += 0.18;
    head.rotation.z = -0.35;
  } else if (pose === 'retreat') {
    group.rotation.y = Math.PI;
  }
}
