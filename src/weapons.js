import * as THREE from 'three';

/* ================================================================== */
/*  Weapon profiles: stats, poses, and procedural viewmodel builders   */
/*  for M4 Carbine, AK-47, M870 Shotgun, M24 Sniper.                  */
/* ================================================================== */

const mat = (color, rough = 0.6, metal = 0.1) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

/* ---------- WEAPON STAT PROFILES ---------- */
export const WEAPONS = {
  m4: {
    id: 'm4', name: 'M4A1 · CARBINE', label: 'M4A1',
    mag: 30, magSize: 30, reserve: 240,
    rpm: 750, damage: 26, pellets: 1,
    spreadHip: 0.028, spreadAds: 0.0035, spreadMove: 0.02,
    recoilV: 0.019, recoilH: 0.007,
    modes: ['AUTO', 'BURST', 'SEMI'],
    reloadDur: 2.15,
    scopeType: 'reddot',
  },
  ak47: {
    id: 'ak47', name: 'AK-47', label: 'AK-47',
    mag: 30, magSize: 30, reserve: 210,
    rpm: 600, damage: 30, pellets: 1,
    spreadHip: 0.035, spreadAds: 0.006, spreadMove: 0.028,
    recoilV: 0.028, recoilH: 0.014,
    modes: ['AUTO', 'SEMI'],
    reloadDur: 2.4,
    scopeType: 'iron',
  },
  shotgun: {
    id: 'shotgun', name: 'M870 · BREACHER', label: 'M870',
    mag: 8, magSize: 8, reserve: 48,
    rpm: 80, damage: 15, pellets: 8,
    spreadHip: 0.085, spreadAds: 0.045, spreadMove: 0.04,
    recoilV: 0.065, recoilH: 0.025,
    modes: ['SEMI'],
    reloadDur: 3.2,
    scopeType: 'bead',
  },
  sniper: {
    id: 'sniper', name: 'M24 · SWS', label: 'M24',
    mag: 5, magSize: 5, reserve: 40,
    rpm: 40, damage: 95, pellets: 1,
    spreadHip: 0.045, spreadAds: 0.0008, spreadMove: 0.035,
    recoilV: 0.09, recoilH: 0.02,
    modes: ['SEMI'],
    reloadDur: 3.0,
    scopeType: 'scope',
  },
};

/* ---------- PER-WEAPON POSE OFFSETS ---------- */
export const WEAPON_POSES = {
  m4: {
    hipPos: new THREE.Vector3(0.155, -0.150, -0.50),
    hipRot: new THREE.Euler(0.02, 0.055, 0.012),
    adsPos: new THREE.Vector3(0.0, -0.138, -0.42),
    adsRot: new THREE.Euler(0, 0, 0),
    sprintPos: new THREE.Vector3(0.21, -0.21, -0.46),
    sprintRot: new THREE.Euler(0.16, 0.72, -0.28),
  },
  ak47: {
    hipPos: new THREE.Vector3(0.16, -0.145, -0.48),
    hipRot: new THREE.Euler(0.025, 0.06, 0.015),
    adsPos: new THREE.Vector3(0.0, -0.135, -0.40),
    adsRot: new THREE.Euler(0, 0, 0),
    sprintPos: new THREE.Vector3(0.22, -0.20, -0.44),
    sprintRot: new THREE.Euler(0.18, 0.70, -0.26),
  },
  shotgun: {
    hipPos: new THREE.Vector3(0.17, -0.155, -0.44),
    hipRot: new THREE.Euler(0.03, 0.065, 0.018),
    adsPos: new THREE.Vector3(0.0, -0.142, -0.38),
    adsRot: new THREE.Euler(0, 0, 0),
    sprintPos: new THREE.Vector3(0.23, -0.22, -0.40),
    sprintRot: new THREE.Euler(0.20, 0.68, -0.30),
  },
  sniper: {
    hipPos: new THREE.Vector3(0.165, -0.148, -0.52),
    hipRot: new THREE.Euler(0.02, 0.05, 0.01),
    adsPos: new THREE.Vector3(0.0, -0.140, -0.44),
    adsRot: new THREE.Euler(0, 0, 0),
    sprintPos: new THREE.Vector3(0.22, -0.20, -0.48),
    sprintRot: new THREE.Euler(0.15, 0.74, -0.25),
  },
};

/* ================================================================== */
/*  PROCEDURAL VIEWMODEL BUILDERS                                     */
/*  Each returns { rifle, muzzleAnchor, adsAnchor, magazine, charge,  */
/*                trigger, dot, glass }                               */
/* ================================================================== */

/* ---------------- M4A1 CARBINE (original, moved here) -------------- */
export function buildM4() {
  const rifle = new THREE.Group();
  const black = mat(0x1c1e1f, 0.55, 0.35);
  const poly = mat(0x24261f, 0.75, 0.08);
  const tan = mat(0x6b5f43, 0.8, 0.05);
  const steel = mat(0x3a3d40, 0.35, 0.9);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.075, 0.30), poly);
  lower.position.set(0, -0.012, -0.02); rifle.add(lower);
  const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.075), poly);
  magwell.position.set(0, -0.062, 0.03); rifle.add(magwell);
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.062), mat(0x2d3126, 0.8));
  magazine.position.set(0, -0.16, 0.045); magazine.rotation.x = -0.13; rifle.add(magazine);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.07), mat(0x15170f, 0.9));
  magBase.position.set(0, -0.10, -0.006); magazine.add(magBase);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.055, 0.34), black);
  upper.position.set(0, 0.046, -0.06); rifle.add(upper);
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, 0.07), mat(0x101112, 0.6, 0.5));
  port.position.set(0.031, 0.042, 0.02); rifle.add(port);
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.05), black);
  charge.position.set(0, 0.062, 0.11); rifle.add(charge);

  const hg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.30), mat(0x202220, 0.7, 0.25));
  hg.position.set(0, 0.03, -0.34); rifle.add(hg);
  for (let i = 0; i < 9; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.012, 0.014), mat(0x0d0e0d, 0.9));
    slot.position.set(0, 0.03, -0.23 - i * 0.031); rifle.add(slot);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.62), mat(0x17191a, 0.5, 0.5));
  rail.position.set(0, 0.077, -0.20); rifle.add(rail);
  for (let i = 0; i < 20; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.012), mat(0x101112, 0.6, 0.5));
    t.position.set(0, 0.085, 0.06 - i * 0.031); rifle.add(t);
  }

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 12), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.03, -0.60); rifle.add(barrel);
  const fh = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.06, 12), mat(0x131415, 0.45, 0.8));
  fh.rotation.x = Math.PI / 2; fh.position.set(0, 0.03, -0.735); rifle.add(fh);
  for (let i = 0; i < 3; i++) {
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.03), mat(0x0a0b0b, 0.9));
    cut.position.set(0, 0.042, -0.735 + i * 0.018); cut.rotation.z = i * 1.05; rifle.add(cut);
  }
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.03, -0.775); rifle.add(muzzleAnchor);

  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.09), mat(0x1a1c1d, 0.5, 0.45));
  sightBase.position.set(0, 0.098, -0.10); rifle.add(sightBase);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 18), mat(0x141617, 0.45, 0.6));
  hood.position.set(0, 0.138, -0.10); rifle.add(hood);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20),
    new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.14, depthWrite: false }));
  glass.position.set(0, 0.138, -0.10); rifle.add(glass);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0032, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.95, depthWrite: false }));
  dot.position.set(0, 0.138, -0.098); rifle.add(dot);
  const sightPost = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.045, 0.03), mat(0x1a1c1d, 0.5, 0.45));
  sightPost.position.set(0, 0.115, -0.10); rifle.add(sightPost);
  const adsAnchor = new THREE.Object3D(); adsAnchor.position.set(0, 0.138, -0.10); rifle.add(adsAnchor);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.135, 0.065), mat(0x1e201c, 0.85));
  grip.position.set(0, -0.10, 0.10); grip.rotation.x = 0.32; rifle.add(grip);
  const gripFlare = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.075), mat(0x16180f, 0.9));
  gripFlare.position.set(0, -0.168, 0.125); gripFlare.rotation.x = 0.32; rifle.add(gripFlare);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 14, Math.PI), black);
  guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, -0.05, 0.062); rifle.add(guard);
  const trigger = new THREE.Group();
  const trg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.008), mat(0x0f1010, 0.5, 0.6));
  trg.position.y = -0.015; trigger.add(trg);
  trigger.position.set(0, -0.035, 0.062); rifle.add(trigger);

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.19, 10), mat(0x232522, 0.6, 0.3));
  tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.028, 0.20); rifle.add(tube);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, 0.15), poly);
  stock.position.set(0, 0.012, 0.245); rifle.add(stock);
  const butt = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.026), mat(0x121310, 0.95));
  butt.position.set(0, 0.0, 0.325); rifle.add(butt);
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.13), poly);
  cheek.position.set(0, 0.062, 0.24); rifle.add(cheek);

  const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.10, 10), mat(0x1c1e1b, 0.85));
  vfg.position.set(0, -0.045, -0.34); vfg.rotation.x = 0.12; rifle.add(vfg);

  const sling = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), steel);
  sling.rotation.y = Math.PI / 2; sling.position.set(0.03, -0.01, 0.16); rifle.add(sling);

  rifle.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { rifle, muzzleAnchor, adsAnchor, magazine, charge, trigger, dot, glass };
}

/* ---------------- AK-47 -------------------------------------------- */
export function buildAK47() {
  const rifle = new THREE.Group();
  const black = mat(0x1c1e1f, 0.55, 0.35);
  const steel = mat(0x3a3d40, 0.35, 0.9);
  const wood = mat(0x6b4423, 0.82, 0.04);
  const woodDk = mat(0x4a2f15, 0.88, 0.03);
  const poly = mat(0x24261f, 0.75, 0.08);

  // stamped receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.34), poly);
  receiver.position.set(0, 0.02, -0.02); rifle.add(receiver);
  // dust cover
  const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.18), mat(0x1a1c19, 0.65, 0.3));
  dustCover.position.set(0, 0.055, 0.02); rifle.add(dustCover);

  // curved magazine (iconic AK shape)
  const magazine = new THREE.Group();
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.19, 0.058), mat(0x2a2e22, 0.8));
  magBody.position.set(0, -0.095, 0); magazine.add(magBody);
  const magCurve = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.06, 0.058), mat(0x2a2e22, 0.8));
  magCurve.position.set(0, -0.19, 0.022); magCurve.rotation.x = 0.35; magazine.add(magCurve);
  const magBase2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.062), mat(0x15170f, 0.9));
  magBase2.position.set(0, -0.22, 0.03); magazine.add(magBase2);
  magazine.position.set(0, -0.06, 0.04); magazine.rotation.x = -0.08;
  rifle.add(magazine);

  // wooden handguard (upper + lower)
  const hgUpper = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.03, 0.22), wood);
  hgUpper.position.set(0, 0.048, -0.28); rifle.add(hgUpper);
  const hgLower = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.028, 0.20), woodDk);
  hgLower.position.set(0, 0.012, -0.27); rifle.add(hgLower);
  // gas tube
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.20, 8), steel);
  gasTube.rotation.x = Math.PI / 2; gasTube.position.set(0, 0.058, -0.28); rifle.add(gasTube);

  // barrel + muzzle brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 12), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.035, -0.54); rifle.add(barrel);
  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.07, 12), mat(0x131415, 0.45, 0.8));
  muzzleBrake.rotation.x = Math.PI / 2; muzzleBrake.position.set(0, 0.035, -0.69); rifle.add(muzzleBrake);
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.012), mat(0x0a0b0b, 0.9));
    slot.position.set(0, 0.042, -0.67 + i * 0.016); slot.rotation.z = i * 0.78; rifle.add(slot);
  }
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.035, -0.73); rifle.add(muzzleAnchor);

  // front sight post
  const fSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), steel);
  fSightBase.position.set(0, 0.07, -0.50); rifle.add(fSightBase);
  const fSightPost = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.025, 0.004), steel);
  fSightPost.position.set(0, 0.09, -0.50); rifle.add(fSightPost);
  // rear sight leaf
  const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.012), steel);
  rSight.position.set(0, 0.072, 0.06); rifle.add(rSight);
  const rSightNotch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.014), mat(0x0a0b0b, 0.9));
  rSightNotch.position.set(0, 0.078, 0.06); rifle.add(rSightNotch);

  // ADS anchor at rear sight notch height
  const adsAnchor = new THREE.Object3D(); adsAnchor.position.set(0, 0.078, 0.06); rifle.add(adsAnchor);
  // red dot placeholder (iron sight — no real dot, use a tiny marker)
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.002, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.7, depthWrite: false }));
  dot.position.set(0, 0.078, 0.058); rifle.add(dot);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.001, 8),
    new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.05, depthWrite: false }));
  glass.position.set(0, 0.078, 0.056); rifle.add(glass);

  // pistol grip (more angled than M4)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.06), poly);
  grip.position.set(0, -0.10, 0.12); grip.rotation.x = 0.38; rifle.add(grip);
  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.02, 0.065), mat(0x16180f, 0.9));
  gripCap.position.set(0, -0.175, 0.15); gripCap.rotation.x = 0.38; rifle.add(gripCap);

  // trigger + guard
  const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 14, Math.PI), black);
  tGuard.rotation.set(0, Math.PI / 2, Math.PI); tGuard.position.set(0, -0.04, 0.07); rifle.add(tGuard);
  const trigger = new THREE.Group();
  const trg = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.028, 0.007), mat(0x0f1010, 0.5, 0.6));
  trg.position.y = -0.014; trigger.add(trg);
  trigger.position.set(0, -0.03, 0.07); rifle.add(trigger);

  // charging handle
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.04), black);
  charge.position.set(0, 0.058, 0.10); rifle.add(charge);

  // fixed wooden stock
  const stockWood = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.24), wood);
  stockWood.position.set(0, 0.01, 0.26); rifle.add(stockWood);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.09, 0.022), mat(0x121310, 0.95));
  buttPad.position.set(0, -0.005, 0.39); rifle.add(buttPad);
  // cheek rest
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.10), woodDk);
  cheek.position.set(0, 0.052, 0.26); rifle.add(cheek);

  // sling mount
  const sling = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 12), steel);
  sling.rotation.y = Math.PI / 2; sling.position.set(0.028, -0.01, 0.18); rifle.add(sling);

  rifle.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { rifle, muzzleAnchor, adsAnchor, magazine, charge, trigger, dot, glass };
}

/* ---------------- M870 SHOTGUN ------------------------------------- */
export function buildShotgun() {
  const rifle = new THREE.Group();
  const black = mat(0x1c1e1f, 0.55, 0.35);
  const steel = mat(0x3a3d40, 0.35, 0.9);
  const wood = mat(0x7a5a36, 0.85, 0.04);
  const woodDk = mat(0x5a3e22, 0.88, 0.03);
  const poly = mat(0x24261f, 0.75, 0.08);

  // receiver (boxier than rifle)
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.065, 0.26), poly);
  receiver.position.set(0, 0.01, -0.02); rifle.add(receiver);
  // ejection port
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.06), mat(0x101112, 0.6, 0.5));
  port.position.set(0.031, 0.025, -0.02); rifle.add(port);

  // tube magazine (under barrel — this IS the magazine visually)
  const tubeMag = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), steel);
  tubeMag.rotation.x = Math.PI / 2; tubeMag.position.set(0, -0.02, -0.34); rifle.add(tubeMag);

  // magazine dummy (for reload anim — represents shells)
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), mat(0x2d3126, 0.8));
  magazine.position.set(0, -0.06, 0.02); magazine.visible = false; rifle.add(magazine);

  // barrel (thicker than rifle)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 12), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.025, -0.46); rifle.add(barrel);
  // muzzle
  const muzzleEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.04, 12), mat(0x131415, 0.45, 0.8));
  muzzleEnd.rotation.x = Math.PI / 2; muzzleEnd.position.set(0, 0.025, -0.65); rifle.add(muzzleEnd);
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.025, -0.67); rifle.add(muzzleAnchor);

  // bead sight
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), mat(0xff3322, 0.3, 0.0));
  bead.position.set(0, 0.044, -0.58); rifle.add(bead);

  // pump/forend (wooden)
  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), wood);
  pump.position.set(0, -0.01, -0.30); rifle.add(pump);
  const pumpRib = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.18), woodDk);
  pumpRib.position.set(0, 0.016, -0.30); rifle.add(pumpRib);

  // ADS anchor at bead sight height
  const adsAnchor = new THREE.Object3D(); adsAnchor.position.set(0, 0.044, -0.10); rifle.add(adsAnchor);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.003, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.8, depthWrite: false }));
  dot.position.set(0, 0.044, -0.58); rifle.add(dot);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.001, 8),
    new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.02, depthWrite: false }));
  glass.position.set(0, 0.044, -0.57); rifle.add(glass);

  // pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), poly);
  grip.position.set(0, -0.08, 0.10); grip.rotation.x = 0.30; rifle.add(grip);
  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.018, 0.065), mat(0x16180f, 0.9));
  gripCap.position.set(0, -0.145, 0.13); gripCap.rotation.x = 0.30; rifle.add(gripCap);

  // trigger + guard
  const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 14, Math.PI), black);
  tGuard.rotation.set(0, Math.PI / 2, Math.PI); tGuard.position.set(0, -0.035, 0.055); rifle.add(tGuard);
  const trigger = new THREE.Group();
  const trg = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.026, 0.007), mat(0x0f1010, 0.5, 0.6));
  trg.position.y = -0.013; trigger.add(trg);
  trigger.position.set(0, -0.025, 0.055); rifle.add(trigger);

  // charging handle (pump action slide — but use charge for bolt anim)
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.04), black);
  charge.position.set(0, 0.05, 0.08); rifle.add(charge);

  // wooden stock
  const stockWood = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.22), wood);
  stockWood.position.set(0, 0.005, 0.22); rifle.add(stockWood);
  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.085, 0.022), mat(0x121310, 0.95));
  buttPad.position.set(0, -0.005, 0.34); rifle.add(buttPad);
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.10), woodDk);
  cheek.position.set(0, 0.045, 0.22); rifle.add(cheek);

  // sling swivel
  const sling = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 12), steel);
  sling.rotation.y = Math.PI / 2; sling.position.set(0.028, -0.01, 0.15); rifle.add(sling);

  rifle.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { rifle, muzzleAnchor, adsAnchor, magazine, charge, trigger, dot, glass };
}

/* ---------------- M24 SNIPER --------------------------------------- */
export function buildSniper() {
  const rifle = new THREE.Group();
  const black = mat(0x1c1e1f, 0.55, 0.35);
  const steel = mat(0x3a3d40, 0.35, 0.9);
  const poly = mat(0x24261f, 0.75, 0.08);
  const green = mat(0x2f3a28, 0.82, 0.05);

  // receiver (bolt action)
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.062, 0.34), poly);
  receiver.position.set(0, 0.02, -0.04); rifle.add(receiver);
  // ejection port (larger for bolt action)
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.032, 0.09), mat(0x101112, 0.6, 0.5));
  port.position.set(0.031, 0.025, -0.02); rifle.add(port);

  // internal magazine (box mag, less curved)
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.058), mat(0x2d3126, 0.8));
  magazine.position.set(0, -0.10, 0.02); magazine.rotation.x = -0.06; rifle.add(magazine);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.062), mat(0x15170f, 0.9));
  magBase.position.set(0, -0.17, 0.02); magazine.add(magBase);

  // bolt handle (distinctive round knob on right side)
  const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), steel);
  boltBody.rotation.z = Math.PI / 2; boltBody.position.set(0.033, 0.05, 0.04); rifle.add(boltBody);
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), steel);
  boltKnob.position.set(0.058, 0.05, 0.04); rifle.add(boltKnob);

  // heavy barrel (longer + thicker)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 12), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.035, -0.52); rifle.add(barrel);
  // fluted look (subtle rings)
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.002, 6, 16), steel);
    ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.035, -0.42 - i * 0.06); rifle.add(ring);
  }
  // suppressor / muzzle brake
  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.08, 12), mat(0x131415, 0.45, 0.8));
  muzzleBrake.rotation.x = Math.PI / 2; muzzleBrake.position.set(0, 0.035, -0.74); rifle.add(muzzleBrake);
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.035, -0.78); rifle.add(muzzleAnchor);

  // telescopic scope (the main optic)
  const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 16), mat(0x1a1c1d, 0.45, 0.5));
  scopeBody.rotation.x = Math.PI / 2; scopeBody.position.set(0, 0.088, -0.08); rifle.add(scopeBody);
  // objective lens (front)
  const objRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 20), mat(0x141617, 0.4, 0.6));
  objRing.position.set(0, 0.088, -0.19); rifle.add(objRing);
  // ocular lens (rear/eye)
  const oculRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 20), mat(0x141617, 0.4, 0.6));
  oculRing.position.set(0, 0.088, 0.03); rifle.add(oculRing);
  // scope mount rings
  for (const z of [-0.04, -0.12]) {
    const mountRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 16), steel);
    mountRing.position.set(0, 0.072, z); rifle.add(mountRing);
    const mountBase = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.022), steel);
    mountBase.position.set(0, 0.05, z); rifle.add(mountBase);
  }
  // turrets
  const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 10), mat(0x141617, 0.4, 0.6));
  turretTop.position.set(0, 0.112, -0.08); rifle.add(turretTop);
  const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.018, 10), mat(0x141617, 0.4, 0.6));
  turretSide.rotation.z = Math.PI / 2; turretSide.position.set(0.038, 0.088, -0.08); rifle.add(turretSide);

  // ADS anchor at scope ocular (eye position)
  const adsAnchor = new THREE.Object3D(); adsAnchor.position.set(0, 0.088, 0.03); rifle.add(adsAnchor);
  // dot placeholder (scope reticle handled by CSS overlay)
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.002, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.6, depthWrite: false }));
  dot.position.set(0, 0.088, -0.08); rifle.add(dot);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20),
    new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.10, depthWrite: false }));
  glass.position.set(0, 0.088, 0.028); rifle.add(glass);

  // pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.13, 0.06), poly);
  grip.position.set(0, -0.09, 0.10); grip.rotation.x = 0.28; rifle.add(grip);
  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.064), mat(0x16180f, 0.9));
  gripCap.position.set(0, -0.16, 0.13); gripCap.rotation.x = 0.28; rifle.add(gripCap);

  // trigger
  const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 14, Math.PI), black);
  tGuard.rotation.set(0, Math.PI / 2, Math.PI); tGuard.position.set(0, -0.035, 0.06); rifle.add(tGuard);
  const trigger = new THREE.Group();
  const trg = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.026, 0.007), mat(0x0f1010, 0.5, 0.6));
  trg.position.y = -0.013; trigger.add(trg);
  trigger.position.set(0, -0.025, 0.06); rifle.add(trigger);

  // charging handle (bolt)
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.04), black);
  charge.position.set(0, 0.055, 0.10); rifle.add(charge);

  // adjustable stock
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.16, 10), mat(0x232522, 0.6, 0.3));
  tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.02, 0.20); rifle.add(tube);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.14), poly);
  stock.position.set(0, 0.008, 0.26); rifle.add(stock);
  const butt = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.10, 0.024), mat(0x121310, 0.95));
  butt.position.set(0, -0.002, 0.34); rifle.add(butt);
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.12), green);
  cheek.position.set(0, 0.055, 0.24); rifle.add(cheek);

  // bipod (folded against barrel)
  for (const side of [-1, 1]) {
    const bipodLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.18, 6), steel);
    bipodLeg.rotation.z = side * 0.15; bipodLeg.position.set(side * 0.028, -0.04, -0.42); rifle.add(bipodLeg);
    const bipodFoot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.025), steel);
    bipodFoot.position.set(side * 0.042, -0.13, -0.42); rifle.add(bipodFoot);
  }

  rifle.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { rifle, muzzleAnchor, adsAnchor, magazine, charge, trigger, dot, glass };
}

/* ---------- Builder dispatch ---------- */
export function buildWeaponModel(type) {
  switch (type) {
    case 'ak47':    return buildAK47();
    case 'shotgun': return buildShotgun();
    case 'sniper':  return buildSniper();
    default:        return buildM4();
  }
}
