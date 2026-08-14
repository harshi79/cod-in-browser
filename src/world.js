import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 *  Alpine bunker complex — procedural terrain, concrete fortification,
 *  pine forest, sandbags, crates, god-ray style sun lighting.
 * ------------------------------------------------------------------ */

const rand = (a, b) => a + Math.random() * (b - a);

// deterministic-ish value noise for terrain
function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
export function terrainHeight(x, z) {
  // flat combat plateau in the middle, rising ridges outward
  const r = Math.hypot(x, z);
  let h = 0;
  h += vnoise(x * 0.012, z * 0.012) * 14;
  h += vnoise(x * 0.035, z * 0.035) * 4.5;
  h += vnoise(x * 0.09, z * 0.09) * 1.1;
  const plateau = THREE.MathUtils.smoothstep(r, 26, 78); // 0 inside, 1 outside
  const bowl = Math.max(0, (r - 84)) * 0.55;             // outer mountains
  return h * plateau + bowl * plateau;
}

function makeGroundTexture() {
  const s = 1024;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4b3a'; g.fillRect(0, 0, s, s);
  // patchy dirt / grass mottling
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = Math.random() * 70 + 8;
    const t = Math.random();
    const col = t < 0.34 ? 'rgba(86,92,58,0.20)' : t < 0.68 ? 'rgba(58,54,40,0.22)' : 'rgba(112,104,76,0.16)';
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // gravel speckle
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const v = Math.random();
    g.fillStyle = v > 0.5 ? 'rgba(190,182,158,0.20)' : 'rgba(20,20,16,0.28)';
    g.fillRect(x, y, 1.4, 1.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeConcreteTexture(base = '#8d8d86', dark = '#5c5c56') {
  const s = 512;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = Math.random() * 40 + 5;
    g.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 12000; i++) {
    g.fillStyle = Math.random() > .5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  // form-work seams + streaks
  g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * s;
    const grd = g.createLinearGradient(x, 0, x, s);
    grd.addColorStop(0, 'rgba(40,38,32,0.0)'); grd.addColorStop(1, 'rgba(40,38,32,0.22)');
    g.fillStyle = grd; g.fillRect(x, 0, rand(3, 14), s);
  }
  g.fillStyle = dark;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  return tex;
}

function makeSkyTexture() {
  const w = 32, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0.00, '#2a4a7a');
  grd.addColorStop(0.35, '#6d93b8');
  grd.addColorStop(0.62, '#c9c1a6');
  grd.addColorStop(0.80, '#e8b877');
  grd.addColorStop(1.00, '#8a6a49');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWorld(scene, renderer) {
  const colliders = [];  // {type:'box', box:THREE.Box3} axis-aligned world boxes
  const addBoxCollider = (mesh, shrink = 0) => {
    mesh.updateWorldMatrix(true, false);
    const b = new THREE.Box3().setFromObject(mesh);
    if (shrink) b.expandByScalar(-shrink);
    colliders.push(b);
  };

  /* ---------------- sky & atmosphere ---------------- */
  scene.background = makeSkyTexture();
  scene.fog = new THREE.FogExp2(0xb0b8b4, 0.0052);

  /* ---------------- lighting ---------------- */
  const SUN_DIR = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  const sun = new THREE.DirectionalLight(0xffd7a0, 3.1);
  sun.position.copy(SUN_DIR).multiplyScalar(120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.near = 1; sc.far = 320; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0x9fc4ff, 0x40402e, 0.85);
  scene.add(hemi);
  const bounce = new THREE.DirectionalLight(0xffc98a, 0.35);
  bounce.position.set(40, 18, 60); scene.add(bounce);

  /* ---------------- terrain ---------------- */
  const SIZE = 320, SEG = 200;
  const gGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  gGeo.rotateX(-Math.PI / 2);
  const pos = gGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  gGeo.computeVertexNormals();
  const groundTex = makeGroundTexture(); groundTex.repeat.set(46, 46);
  const ground = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({
    map: groundTex, roughness: 0.98, metalness: 0.0, color: 0xbcbba8,
  }));
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------------- shared materials ---------------- */
  const concreteTex = makeConcreteTexture();
  const matConcrete = new THREE.MeshStandardMaterial({ map: concreteTex, color: 0xb9b6ac, roughness: 0.94, metalness: 0.02 });
  const matConcreteDark = new THREE.MeshStandardMaterial({ map: concreteTex.clone(), color: 0x8a887e, roughness: 0.96 });
  matConcreteDark.map.repeat.set(2, 2);
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.52, metalness: 0.85 });
  const matRust = new THREE.MeshStandardMaterial({ color: 0x6b4230, roughness: 0.9, metalness: 0.35 });
  const matSandbag = new THREE.MeshStandardMaterial({ color: 0x9c8f68, roughness: 1.0 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x7a5a36, roughness: 0.95 });
  const matCrateGreen = new THREE.MeshStandardMaterial({ color: 0x3f4a34, roughness: 0.85 });

  const g = new THREE.Group(); scene.add(g);

  function box(w, h, d, mat, x, y, z, ry = 0, collide = true, shadow = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = shadow; m.receiveShadow = true;
    g.add(m);
    if (collide) addBoxCollider(m);
    return m;
  }

  /* ---------------- central bunker ---------------- */
  const B = { x: 0, z: -26 };
  const bY = terrainHeight(B.x, B.z);
  // main mass
  box(22, 5.2, 13, matConcrete, B.x, bY + 2.6, B.z);
  // roof slab overhang
  box(24.5, 0.9, 15.5, matConcreteDark, B.x, bY + 5.6, B.z, 0, false);
  // sloped glacis front
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(22, 4.2, 3.2), matConcrete);
  glacis.position.set(B.x, bY + 2.0, B.z + 7.4);
  glacis.rotation.x = -0.42; glacis.castShadow = glacis.receiveShadow = true;
  g.add(glacis); addBoxCollider(glacis, 0.1);
  // embrasures (dark recesses)
  for (const ex of [-6.5, 0, 6.5]) {
    box(4.2, 0.9, 0.7, new THREE.MeshStandardMaterial({ color: 0x14150f, roughness: 1 }), B.x + ex, bY + 3.5, B.z + 6.35, 0, false);
  }
  // roof parapet
  box(24.5, 1.1, 0.7, matConcreteDark, B.x, bY + 6.5, B.z - 7.4);
  box(24.5, 1.1, 0.7, matConcreteDark, B.x, bY + 6.5, B.z + 7.4);
  box(0.7, 1.1, 15.5, matConcreteDark, B.x - 11.9, bY + 6.5, B.z);
  box(0.7, 1.1, 15.5, matConcreteDark, B.x + 11.9, bY + 6.5, B.z);
  // antenna mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 9, 8), matSteel);
  mast.position.set(B.x + 9.5, bY + 10.5, B.z - 5); mast.castShadow = true; g.add(mast);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.06), matSteel);
    arm.position.set(B.x + 9.5, bY + 12 + i * 1.1, B.z - 5); g.add(arm);
  }
  // steel blast door
  box(2.4, 3.0, 0.35, matRust, B.x - 4, bY + 1.5, B.z + 6.6, 0, true);

  /* ---------------- side pillboxes ---------------- */
  function pillbox(px, pz, ry) {
    const y = terrainHeight(px, pz);
    const b = box(6, 3.4, 6, matConcrete, px, y + 1.7, pz, ry);
    box(7.4, 0.7, 7.4, matConcreteDark, px, y + 3.7, pz, ry, false);
    box(3.4, 0.7, 0.5, new THREE.MeshStandardMaterial({ color: 0x14150f, roughness: 1 }),
      px + Math.sin(ry) * 2.9, y + 2.5, pz + Math.cos(ry) * 2.9, ry, false);
    return b;
  }
  pillbox(-24, -6, 0.5);
  pillbox(26, -10, -0.6);
  pillbox(6, 20, Math.PI);

  /* ---------------- trench walls / barriers ---------------- */
  function sandbagWall(x, z, len, ry, rows = 3) {
    const y0 = terrainHeight(x, z);
    const grp = new THREE.Group();
    const per = Math.max(2, Math.round(len / 0.95));
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < per - r; i++) {
        const bag = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), matSandbag);
        bag.scale.set(1.05, 0.55, 0.75);
        bag.position.set((i - (per - r - 1) / 2) * 0.95 + (r % 2 ? 0.45 : 0), 0.3 + r * 0.52, rand(-0.05, 0.05));
        bag.rotation.set(rand(-.1, .1), rand(-.2, .2), rand(-.12, .12));
        bag.castShadow = bag.receiveShadow = true;
        grp.add(bag);
      }
    }
    grp.position.set(x, y0, z); grp.rotation.y = ry;
    g.add(grp);
    grp.updateWorldMatrix(true, true);
    const bb = new THREE.Box3().setFromObject(grp); bb.expandByScalar(-0.12);
    colliders.push(bb);
    return grp;
  }
  sandbagWall(-9, 2, 8, 0.05);
  sandbagWall(9, 4, 7, -0.12);
  sandbagWall(-19, 12, 6, 0.8);
  sandbagWall(20, 14, 6, -0.7);
  sandbagWall(0, -14, 9, 0);
  sandbagWall(-30, -18, 7, 0.3);
  sandbagWall(30, -20, 7, -0.35);

  // concrete jersey barriers
  function barrier(x, z, ry) {
    const y = terrainHeight(x, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.0, 1.15, 4, 1), matConcreteDark);
    m.rotation.y = Math.PI / 4; m.scale.set(1, 1, 3.2);
    const holder = new THREE.Group(); holder.add(m);
    holder.position.set(x, y + 0.58, z); holder.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    g.add(holder);
    holder.updateWorldMatrix(true, true);
    colliders.push(new THREE.Box3().setFromObject(holder));
  }
  [[-14, -4, 0.2], [14, -2, -0.3], [-4, 12, 1.3], [8, 12, -1.1], [-26, 4, 0.9], [24, 2, -0.8],
   [-2, -34, 0.1], [12, -32, 0.4], [-16, 26, 0.2], [18, 28, -0.5]].forEach(p => barrier(...p));

  // crates
  function crate(x, z, s = 1, mat = matCrateGreen) {
    const y = terrainHeight(x, z);
    const m = box(1.2 * s, 1.0 * s, 1.2 * s, mat, x, y + 0.5 * s, z, rand(-0.6, 0.6));
    // slats
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.24 * s, 0.09, 1.24 * s), matWood);
    edge.position.set(x, y + 0.98 * s, z); edge.rotation.y = m.rotation.y; edge.castShadow = true; g.add(edge);
    return m;
  }
  [[-11, 8], [-10.2, 9.1], [-10.6, 8.5, 1, matWood], [12, 9], [12.9, 8.2], [-22, -2], [22, -4],
   [3, 16], [4.2, 16.6], [-6, -20], [17, -18], [-18, 18], [26, 18], [-28, 10]].forEach(c => crate(c[0], c[1], c[2] || 1, c[3]));
  // stacked
  crate(-10.4, 8.6, 0.85); crate(12.4, 8.6, 0.8);

  // barrels
  const matBarrel = new THREE.MeshStandardMaterial({ color: 0x5a6b4c, roughness: 0.75, metalness: 0.4 });
  function barrel(x, z) {
    const y = terrainHeight(x, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 14), Math.random() > .5 ? matBarrel : matRust);
    m.position.set(x, y + 0.575, z); m.castShadow = m.receiveShadow = true; g.add(m);
    for (const ry of [-0.28, 0.28]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 6, 16), matSteel);
      rib.rotation.x = Math.PI / 2; rib.position.set(x, y + 0.575 + ry, z); g.add(rib);
    }
    colliders.push(new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x, y + 0.575, z), new THREE.Vector3(0.84, 1.15, 0.84)));
  }
  [[-13, 6], [-12.3, 6.7], [13.5, 6.2], [-25, -8], [25, -6], [1, 18], [-20, 22], [22, 24], [-32, -2], [33, 8]]
    .forEach(b => barrel(b[0], b[1]));

  /* ---------------- watchtower ---------------- */
  function tower(x, z) {
    const y = terrainHeight(x, z);
    for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7, 0.28), matWood);
      leg.position.set(x + ox, y + 3.5, z + oz); leg.castShadow = true; g.add(leg);
    }
    for (const h of [2.2, 4.6]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.16), matWood);
      cross.position.set(x, y + h, z - 1.4); g.add(cross);
      const cross2 = cross.clone(); cross2.position.z = z + 1.4; g.add(cross2);
    }
    const deck = box(3.8, 0.25, 3.8, matWood, x, y + 7.1, z, 0, false);
    for (const [ox, oz, w, d] of [[0, -1.8, 3.8, 0.16], [0, 1.8, 3.8, 0.16], [-1.8, 0, 0.16, 3.8], [1.8, 0, 0.16, 3.8]])
      box(w, 0.9, d, matWood, x + ox, y + 7.65, z + oz, 0, false);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.3, 4), matRust);
    roof.position.set(x, y + 9.3, z); roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    colliders.push(new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x, y + 3.5, z), new THREE.Vector3(3.4, 7, 3.4)));
  }
  tower(-34, 6); tower(34, -2);

  /* ---------------- razor wire posts ---------------- */
  function wireLine(x1, z1, x2, z2, n = 8) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = THREE.MathUtils.lerp(x1, x2, t), z = THREE.MathUtils.lerp(z1, z2, t);
      const y = terrainHeight(x, z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), matSteel);
      p.position.set(x, y + 0.75, z); p.castShadow = true; g.add(p);
    }
    const pts = [];
    for (let i = 0; i <= n * 6; i++) {
      const t = i / (n * 6), x = THREE.MathUtils.lerp(x1, x2, t), z = THREE.MathUtils.lerp(z1, z2, t);
      const y = terrainHeight(x, z);
      pts.push(new THREE.Vector3(x + Math.sin(t * 60) * 0.18, y + 1.05 + Math.sin(t * 90) * 0.16, z + Math.cos(t * 60) * 0.18));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x8f9298 }));
    g.add(line);
  }
  wireLine(-44, 30, -10, 38); wireLine(12, 38, 46, 28);

  /* ---------------- pine forest ---------------- */
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 5.2, 6);
  const coneGeos = [new THREE.ConeGeometry(2.4, 4.2, 8), new THREE.ConeGeometry(1.9, 3.6, 8), new THREE.ConeGeometry(1.3, 2.9, 8)];
  const matTrunk = new THREE.MeshStandardMaterial({ color: 0x3a2b1e, roughness: 1 });
  const matNeedle = new THREE.MeshStandardMaterial({ color: 0x24361f, roughness: 0.95 });
  const matNeedle2 = new THREE.MeshStandardMaterial({ color: 0x2c3f22, roughness: 0.95 });

  const TREES = 300;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, matTrunk, TREES);
  const coneInsts = coneGeos.map((cg, i) => new THREE.InstancedMesh(cg, i === 1 ? matNeedle2 : matNeedle, TREES));
  trunkInst.castShadow = true; trunkInst.receiveShadow = true;
  coneInsts.forEach(ci => { ci.castShadow = true; ci.receiveShadow = true; });
  const dummy = new THREE.Object3D();
  let placed = 0, guard = 0;
  while (placed < TREES && guard++ < 20000) {
    const a = Math.random() * Math.PI * 2;
    const r = 52 + Math.pow(Math.random(), 0.6) * 92;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = terrainHeight(x, z);
    const s = rand(0.8, 1.55);
    dummy.position.set(x, y + 2.6 * s, z); dummy.rotation.set(0, Math.random() * 6.3, 0);
    dummy.scale.setScalar(s); dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);
    coneGeos.forEach((_, i) => {
      dummy.position.set(x, y + (3.6 + i * 1.85) * s, z);
      dummy.updateMatrix();
      coneInsts[i].setMatrixAt(placed, dummy.matrix);
    });
    placed++;
  }
  trunkInst.count = placed; coneInsts.forEach(ci => ci.count = placed);
  scene.add(trunkInst, ...coneInsts);

  // near-field scrub + rocks (instanced)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const matRock = new THREE.MeshStandardMaterial({ color: 0x6e6c62, roughness: 1, flatShading: true });
  const ROCKS = 220;
  const rockInst = new THREE.InstancedMesh(rockGeo, matRock, ROCKS);
  rockInst.castShadow = rockInst.receiveShadow = true;
  for (let i = 0; i < ROCKS; i++) {
    const a = Math.random() * 6.3, r = 12 + Math.pow(Math.random(), 0.7) * 120;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = terrainHeight(x, z);
    const s = rand(0.25, 1.5);
    dummy.position.set(x, y + s * 0.35, z);
    dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    dummy.scale.set(s * rand(.8, 1.4), s * rand(.5, .9), s * rand(.8, 1.4));
    dummy.updateMatrix(); rockInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rockInst);

  // grass tufts (cheap cross-billboards, instanced)
  const bladeGeo = new THREE.PlaneGeometry(0.7, 0.6);
  bladeGeo.translate(0, 0.3, 0);
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = grassCanvas.height = 64;
  {
    const gg = grassCanvas.getContext('2d');
    gg.clearRect(0, 0, 64, 64);
    for (let i = 0; i < 26; i++) {
      gg.strokeStyle = `rgba(${90 + Math.random() * 50 | 0},${100 + Math.random() * 50 | 0},${50 + Math.random() * 30 | 0},0.95)`;
      gg.lineWidth = 1.6;
      const x = Math.random() * 64;
      gg.beginPath(); gg.moveTo(x, 64); gg.quadraticCurveTo(x + rand(-8, 8), 34, x + rand(-14, 14), rand(4, 26)); gg.stroke();
    }
  }
  const grassTex = new THREE.CanvasTexture(grassCanvas);
  const matGrass = new THREE.MeshStandardMaterial({
    map: grassTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0xb9c39a,
  });
  const GRASS = 3000;
  const grassInst = new THREE.InstancedMesh(bladeGeo, matGrass, GRASS * 2);
  let gi = 0;
  for (let i = 0; i < GRASS; i++) {
    const a = Math.random() * 6.3, r = Math.pow(Math.random(), 0.5) * 70;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = terrainHeight(x, z);
    const s = rand(0.7, 1.6), ry = Math.random() * 3.14;
    dummy.position.set(x, y, z); dummy.scale.set(s, s, s);
    dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); grassInst.setMatrixAt(gi++, dummy.matrix);
    dummy.rotation.set(0, ry + Math.PI / 2, 0); dummy.updateMatrix(); grassInst.setMatrixAt(gi++, dummy.matrix);
  }
  grassInst.count = gi;
  scene.add(grassInst);

  /* ---------------- distant mountain ring ---------------- */
  const ringGeo = new THREE.CylinderGeometry(330, 360, 150, 64, 1, true);
  const ringPos = ringGeo.attributes.position;
  for (let i = 0; i < ringPos.count; i++) {
    const x = ringPos.getX(i), y = ringPos.getY(i), z = ringPos.getZ(i);
    if (y > 0) {
      const a = Math.atan2(z, x);
      const bump = (Math.sin(a * 5.3) * 0.5 + Math.sin(a * 11.1) * 0.3 + Math.sin(a * 2.1) * 0.7) * 26;
      ringPos.setY(i, y + bump);
    }
  }
  ringGeo.computeVertexNormals();
  const mtn = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({
    color: 0x6d7d8c, roughness: 1, side: THREE.BackSide, fog: true, flatShading: true,
  }));
  mtn.position.y = 30;
  scene.add(mtn);

  /* ---------------- dust motes in sunlight ---------------- */
  const dustCount = 900;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dp[i * 3] = rand(-60, 60); dp[i * 3 + 1] = rand(0.4, 16); dp[i * 3 + 2] = rand(-60, 60);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffe6bd, size: 0.055, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  scene.add(dust);

  // world bounds (invisible)
  const B_LIM = 108;

  return {
    sun, hemi, dust, colliders, limit: B_LIM,
    update(dt, t, camPos) {
      // keep shadow frustum tight around player
      sun.target.position.set(camPos.x, 0, camPos.z);
      sun.position.set(camPos.x + SUN_DIR.x * 90, SUN_DIR.y * 90 + 10, camPos.z + SUN_DIR.z * 90);
      dust.position.set(Math.round(camPos.x / 60) * 60, 0, Math.round(camPos.z / 60) * 60);
      dust.rotation.y = t * 0.012;
      dust.material.opacity = 0.35 + Math.sin(t * 0.7) * 0.12;
    },
  };
}
