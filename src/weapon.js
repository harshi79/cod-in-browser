import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 *  First-person viewmodel: M4-style carbine + two rigged hands.
 *  Fully procedural geometry + procedural animation
 *  (idle sway, walk bob, sprint, ADS, fire recoil, reload sequence).
 * ------------------------------------------------------------------ */

const SKIN = 0xc39070;
const SLEEVE = 0x46503a;
const GLOVE = 0x2a2723;

function mat(color, rough = 0.6, metal = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/* --- a simple articulated hand: palm + 4 fingers + thumb --- */
function buildHand(flip = 1) {
  const hand = new THREE.Group();
  const glove = mat(GLOVE, 0.85, 0.05);
  const skin = mat(SKIN, 0.75, 0.02);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.038, 0.10), glove);
  palm.position.set(0, 0, 0);
  hand.add(palm);

  // knuckle pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.016, 0.045), mat(0x1d1b18, 0.9));
  pad.position.set(0, 0.024, -0.032); hand.add(pad);

  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const root = new THREE.Group();
    root.position.set(-0.031 + i * 0.021, -0.004, -0.048);
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.019, 0.042), glove);
    seg1.position.z = -0.021;
    const j2 = new THREE.Group(); j2.position.z = -0.042;
    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.017, 0.036), skin);
    seg2.position.z = -0.018;
    j2.add(seg2); root.add(seg1, j2);
    hand.add(root);
    fingers.push({ root, j2 });
  }
  const thumbRoot = new THREE.Group();
  thumbRoot.position.set(0.044 * flip, -0.006, -0.018);
  const th1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.021, 0.040), glove);
  th1.position.z = -0.02;
  const thj = new THREE.Group(); thj.position.z = -0.04;
  const th2 = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.019, 0.032), skin);
  th2.position.z = -0.016; thj.add(th2);
  thumbRoot.add(th1, thj);
  thumbRoot.rotation.z = -0.7 * flip;
  hand.add(thumbRoot);

  // forearm + rolled sleeve
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.058, 0.15, 10), mat(SLEEVE, 0.95));
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(0, 0.002, 0.115);
  hand.add(sleeve);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.055, 10), mat(SKIN, 0.8));
  wrist.rotation.x = Math.PI / 2; wrist.position.set(0, 0, 0.05);
  hand.add(wrist);
  // watch on left
  if (flip < 0) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.032), mat(0x14161a, 0.4, 0.6));
    w.position.set(0, 0.03, 0.062); hand.add(w);
  }

  hand.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  hand.userData.fingers = fingers;
  hand.userData.thumb = { root: thumbRoot, j2: thj };
  return hand;
}

function curlHand(hand, amount, spread = 0) {
  hand.userData.fingers.forEach((f, i) => {
    const a = amount + i * spread;
    f.root.rotation.x = a * 1.15;
    f.j2.rotation.x = a * 1.35;
  });
  hand.userData.thumb.root.rotation.x = amount * 0.55;
  hand.userData.thumb.j2.rotation.x = amount * 0.7;
}

/* --- the carbine --- */
function buildRifle() {
  const rifle = new THREE.Group();
  const black = mat(0x1c1e1f, 0.55, 0.35);
  const poly = mat(0x24261f, 0.75, 0.08);
  const tan = mat(0x6b5f43, 0.8, 0.05);
  const steel = mat(0x3a3d40, 0.35, 0.9);

  // lower receiver
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.075, 0.30), poly);
  lower.position.set(0, -0.012, -0.02); rifle.add(lower);
  // magwell + magazine
  const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.075), poly);
  magwell.position.set(0, -0.062, 0.03); rifle.add(magwell);
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.062), mat(0x2d3126, 0.8));
  magazine.position.set(0, -0.16, 0.045);
  magazine.rotation.x = -0.13;
  rifle.add(magazine);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.07), mat(0x15170f, 0.9));
  magBase.position.set(0, -0.10, -0.006); magazine.add(magBase);

  // upper receiver
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.055, 0.34), black);
  upper.position.set(0, 0.046, -0.06); rifle.add(upper);
  // ejection port + brass deflector
  const port = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, 0.07), mat(0x101112, 0.6, 0.5));
  port.position.set(0.031, 0.042, 0.02); rifle.add(port);
  // charging handle
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.05), black);
  charge.position.set(0, 0.062, 0.11); rifle.add(charge);

  // handguard w/ rail slots
  const hg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.30), mat(0x202220, 0.7, 0.25));
  hg.position.set(0, 0.03, -0.34); rifle.add(hg);
  for (let i = 0; i < 9; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.012, 0.014), mat(0x0d0e0d, 0.9));
    slot.position.set(0, 0.03, -0.23 - i * 0.031); rifle.add(slot);
  }
  // top rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.62), mat(0x17191a, 0.5, 0.5));
  rail.position.set(0, 0.077, -0.20); rifle.add(rail);
  for (let i = 0; i < 20; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.012), mat(0x101112, 0.6, 0.5));
    t.position.set(0, 0.085, 0.06 - i * 0.031); rifle.add(t);
  }

  // barrel + gas block + flash hider
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 12), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.03, -0.60); rifle.add(barrel);
  const fh = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.06, 12), mat(0x131415, 0.45, 0.8));
  fh.rotation.x = Math.PI / 2; fh.position.set(0, 0.03, -0.735); rifle.add(fh);
  for (let i = 0; i < 3; i++) {
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.03), mat(0x0a0b0b, 0.9));
    cut.position.set(0, 0.042, -0.735 + i * 0.018);
    cut.rotation.z = i * 1.05; rifle.add(cut);
  }
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.03, -0.775);
  rifle.add(muzzleAnchor);

  // holo/red-dot sight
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
  // ADS eye anchor: place camera-relative so the dot centres
  const adsAnchor = new THREE.Object3D();
  adsAnchor.position.set(0, 0.138, -0.10);
  rifle.add(adsAnchor);

  // pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.135, 0.065), mat(0x1e201c, 0.85));
  grip.position.set(0, -0.10, 0.10); grip.rotation.x = 0.32; rifle.add(grip);
  const gripFlare = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.075), mat(0x16180f, 0.9));
  gripFlare.position.set(0, -0.168, 0.125); gripFlare.rotation.x = 0.32; rifle.add(gripFlare);
  // trigger + guard
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 14, Math.PI), black);
  guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, -0.05, 0.062); rifle.add(guard);
  const trigger = new THREE.Group();
  const trg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.008), mat(0x0f1010, 0.5, 0.6));
  trg.position.y = -0.015; trigger.add(trg);
  trigger.position.set(0, -0.035, 0.062); rifle.add(trigger);

  // stock
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.19, 10), mat(0x232522, 0.6, 0.3));
  tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.028, 0.20); rifle.add(tube);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, 0.15), poly);
  stock.position.set(0, 0.012, 0.245); rifle.add(stock);
  const butt = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.026), mat(0x121310, 0.95));
  butt.position.set(0, 0.0, 0.325); rifle.add(butt);
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.13), poly);
  cheek.position.set(0, 0.062, 0.24); rifle.add(cheek);

  // vertical foregrip
  const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.10, 10), mat(0x1c1e1b, 0.85));
  vfg.position.set(0, -0.045, -0.34); vfg.rotation.x = 0.12; rifle.add(vfg);

  // sling loop (visual detail)
  const sling = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), steel);
  sling.rotation.y = Math.PI / 2; sling.position.set(0.03, -0.01, 0.16); rifle.add(sling);

  rifle.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { rifle, muzzleAnchor, adsAnchor, magazine, charge, trigger, dot, glass };
}

export class ViewModel {
  constructor(camera, scene) {
    this.camera = camera;
    this.root = new THREE.Group();       // attached to camera
    camera.add(this.root);

    this.holder = new THREE.Group();     // sway / bob / recoil space
    this.root.add(this.holder);

    const built = buildRifle();
    this.gun = built.rifle;
    this.muzzleAnchor = built.muzzleAnchor;
    this.magazine = built.magazine;
    this.chargeHandle = built.charge;
    this.trigger = built.trigger;
    this.reddot = built.dot;

    this.gunPivot = new THREE.Group();   // holds gun; recoil rotates here
    this.gunPivot.add(this.gun);
    this.holder.add(this.gunPivot);

    // hands
    this.rightHand = buildHand(1);
    this.leftHand = buildHand(-1);
    this.gun.add(this.rightHand);
    this.gun.add(this.leftHand);
    // right hand on pistol grip
    this.rightHand.position.set(0.012, -0.085, 0.115);
    this.rightHand.rotation.set(-1.28, 0.06, 0.12);
    curlHand(this.rightHand, 0.85, 0.04);
    // left hand on handguard
    this.leftHandHome = new THREE.Vector3(-0.01, -0.012, -0.335);
    this.leftHandHomeRot = new THREE.Euler(-1.42, -0.1, -0.25);
    this.leftHand.position.copy(this.leftHandHome);
    this.leftHand.rotation.copy(this.leftHandHomeRot);
    curlHand(this.leftHand, 0.95, 0.03);

    // resting / ADS poses (holder space)
    this.hipPos = new THREE.Vector3(0.155, -0.150, -0.50);
    this.hipRot = new THREE.Euler(0.02, 0.055, 0.012);
    this.adsPos = new THREE.Vector3(0.0, -0.138, -0.42);
    this.adsRot = new THREE.Euler(0, 0, 0);
    this.sprintPos = new THREE.Vector3(0.21, -0.21, -0.46);
    this.sprintRot = new THREE.Euler(0.16, 0.72, -0.28);

    // state
    this.ads = 0;          // 0..1
    this.sprint = 0;       // 0..1
    this.recoil = 0;
    this.recoilRot = new THREE.Vector3();
    this.recoilPos = new THREE.Vector3();
    this.bobT = 0;
    this.swayTarget = new THREE.Vector2();
    this.sway = new THREE.Vector2();
    this.reloadT = -1;
    this.reloadDur = 2.15;
    this.triggerPull = 0;
    this.boltBack = 0;
    this.landDip = 0;

    // muzzle flash
    this.flash = new THREE.Group();
    const flashMatA = new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const flashMatB = new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.fA = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), flashMatA);
    this.fB = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.30, 8, 1, true), flashMatB);
    this.fB.rotation.x = -Math.PI / 2; this.fB.position.z = -0.14;
    this.flash.add(this.fA, this.fB);
    this.muzzleAnchor.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffbb66, 0, 12, 2);
    this.muzzleAnchor.add(this.flashLight);

    // shell casing pool
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.007, 0.008, 0.026, 6);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.35, metalness: 0.9 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false; scene.add(m);
      this.shells.push({ m, v: new THREE.Vector3(), av: new THREE.Vector3(), life: 0 });
    }
    this.shellIdx = 0;

    // viewmodel-only lighting rig (keeps hands/gun readable in any world light)
    const key = new THREE.DirectionalLight(0xfff0d8, 1.5); key.position.set(0.6, 0.9, 0.4);
    const fill = new THREE.DirectionalLight(0x9fc2ff, 0.5); fill.position.set(-0.8, -0.2, 0.3);
    const rim = new THREE.DirectionalLight(0xffd6a0, 0.7); rim.position.set(-0.2, 0.3, -1);
    this.root.add(key, fill, rim);

    this.root.renderOrder = 10;
    this.root.traverse(o => { if (o.isMesh) o.renderOrder = 10; });
  }

  ejectShell(camera) {
    const s = this.shells[this.shellIdx = (this.shellIdx + 1) % this.shells.length];
    const wp = new THREE.Vector3(0.14, -0.03, -0.15).applyMatrix4(camera.matrixWorld);
    s.m.position.copy(wp); s.m.visible = true; s.life = 2.2;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    s.v.copy(right).multiplyScalar(2.2 + Math.random() * 0.8)
      .addScaledVector(up, 1.4 + Math.random() * 0.6)
      .addScaledVector(fwd, 0.4 + Math.random() * 0.5);
    s.av.set(Math.random() * 22 - 11, Math.random() * 22 - 11, Math.random() * 22 - 11);
  }

  fire(camera, recoilScale = 1) {
    this.recoil = Math.min(1.35, this.recoil + 1.0);
    this.triggerPull = 1;
    this.boltBack = 1;
    this.flashTime = 0.055;
    this.flash.rotation.z = Math.random() * 6.28;
    const sc = 0.75 + Math.random() * 0.6;
    this.fA.scale.setScalar(sc); this.fB.scale.setScalar(sc * 0.9 + 0.2);
    this.ejectShell(camera);
    this._recoilKickR = (Math.random() - 0.5) * 0.02 * recoilScale;
  }

  startReload() {
    if (this.reloadT >= 0) return false;
    this.reloadT = 0;
    return true;
  }
  get reloading() { return this.reloadT >= 0; }

  update(dt, opts) {
    const {
      moveAmount = 0, sprinting = false, adsWanted = false, grounded = true,
      lookDelta = { x: 0, y: 0 }, speed = 0, t = 0,
    } = opts;

    // ADS blend (never while sprinting/reloading)
    const adsGoal = (adsWanted && !sprinting && !this.reloading) ? 1 : 0;
    this.ads += (adsGoal - this.ads) * Math.min(1, dt * 14);
    const sprintGoal = (sprinting && !this.reloading && moveAmount > 0.4) ? 1 : 0;
    this.sprint += (sprintGoal - this.sprint) * Math.min(1, dt * 9);

    // sway from mouse look
    this.swayTarget.x = THREE.MathUtils.clamp(-lookDelta.x * 0.9, -0.05, 0.05);
    this.swayTarget.y = THREE.MathUtils.clamp(lookDelta.y * 0.9, -0.05, 0.05);
    this.sway.lerp(this.swayTarget, Math.min(1, dt * 9));
    this.swayTarget.multiplyScalar(Math.max(0, 1 - dt * 12));

    // walk bob
    const bobSpeed = sprinting ? 13.5 : 9.0;
    this.bobT += dt * bobSpeed * Math.min(1, speed / 4.2);
    const bobAmt = (1 - this.ads * 0.75) * Math.min(1, speed / 4.2) * (sprinting ? 1.6 : 1.0);
    const bobX = Math.sin(this.bobT) * 0.017 * bobAmt;
    const bobY = -Math.abs(Math.cos(this.bobT)) * 0.013 * bobAmt;
    const bobR = Math.sin(this.bobT * 0.5) * 0.02 * bobAmt;

    // idle breathing
    const brX = Math.sin(t * 1.15) * 0.0035 * (1 - this.ads * 0.6);
    const brY = Math.cos(t * 0.87) * 0.0042 * (1 - this.ads * 0.6);

    // base pose blend hip -> ads -> sprint
    const p = new THREE.Vector3().lerpVectors(this.hipPos, this.adsPos, this.ads);
    const rx = THREE.MathUtils.lerp(this.hipRot.x, this.adsRot.x, this.ads);
    const ry = THREE.MathUtils.lerp(this.hipRot.y, this.adsRot.y, this.ads);
    const rz = THREE.MathUtils.lerp(this.hipRot.z, this.adsRot.z, this.ads);
    p.lerp(this.sprintPos, this.sprint);
    const frx = THREE.MathUtils.lerp(rx, this.sprintRot.x, this.sprint);
    const fry = THREE.MathUtils.lerp(ry, this.sprintRot.y, this.sprint);
    const frz = THREE.MathUtils.lerp(rz, this.sprintRot.z, this.sprint);

    /* ---------------- reload animation ---------------- */
    let rlPos = new THREE.Vector3(), rlRot = new THREE.Vector3();
    if (this.reloading) {
      this.reloadT += dt;
      const u = this.reloadT / this.reloadDur;
      const ease = (a) => a * a * (3 - 2 * a);
      // phase 1 (0-.18) tilt gun in, hand off handguard
      // phase 2 (.18-.36) mag drops
      // phase 3 (.36-.62) hand fetches new mag from vest
      // phase 4 (.62-.78) mag slams in
      // phase 5 (.78-.95) charging handle / bolt release
      const tilt = u < 0.18 ? ease(u / 0.18) : u < 0.85 ? 1 : 1 - ease((u - 0.85) / 0.15);
      rlPos.set(-0.05 * tilt, -0.075 * tilt, 0.045 * tilt);
      rlRot.set(-0.22 * tilt, 0.55 * tilt, 0.42 * tilt);

      // magazine
      if (u < 0.20) {
        this.magazine.position.y = -0.16;
        this.magazine.visible = true;
      } else if (u < 0.36) {
        const d = (u - 0.20) / 0.16;
        this.magazine.position.y = -0.16 - d * 0.42;
        this.magazine.visible = d < 0.9;
      } else if (u < 0.64) {
        this.magazine.visible = false;
      } else if (u < 0.76) {
        const d = ease((u - 0.64) / 0.12);
        this.magazine.visible = true;
        this.magazine.position.y = -0.16 - (1 - d) * 0.36;
      } else {
        this.magazine.position.y = -0.16;
        this.magazine.visible = true;
      }

      // left hand choreography
      const lh = this.leftHand;
      if (u < 0.20) {
        const d = ease(u / 0.20);
        lh.position.lerpVectors(this.leftHandHome, new THREE.Vector3(0.0, -0.14, 0.045), d);
        lh.rotation.set(-1.0 - 0.2 * d, -0.1, -0.25 + 0.5 * d);
        curlHand(lh, 0.95 - 0.35 * d, 0.03);
      } else if (u < 0.36) {
        const d = ease((u - 0.20) / 0.16);
        lh.position.set(0.0, -0.14 - 0.10 * d, 0.045 + 0.02 * d);
        curlHand(lh, 0.6 + 0.3 * d, 0.03);
      } else if (u < 0.62) {
        const d = ease((u - 0.36) / 0.26);
        // reach down to mag pouch and come back with a fresh mag
        const y = -0.24 - Math.sin(d * Math.PI) * 0.30;
        lh.position.set(0.02 + Math.sin(d * Math.PI) * 0.10, y, 0.10 + Math.sin(d * Math.PI) * 0.10);
        lh.rotation.set(-1.1, -0.1 + Math.sin(d * Math.PI) * 0.5, 0.25);
        curlHand(lh, 0.9, 0.03);
      } else if (u < 0.78) {
        const d = ease((u - 0.62) / 0.16);
        lh.position.lerpVectors(new THREE.Vector3(0.02, -0.24, 0.10), new THREE.Vector3(0.0, -0.15, 0.05), d);
        curlHand(lh, 0.9 - 0.25 * d, 0.03);
      } else {
        const d = ease((u - 0.78) / 0.22);
        // slap charging handle then back to handguard
        const mid = new THREE.Vector3(0.055, 0.03, 0.10);
        if (d < 0.5) lh.position.lerpVectors(new THREE.Vector3(0.0, -0.15, 0.05), mid, d * 2);
        else lh.position.lerpVectors(mid, this.leftHandHome, (d - 0.5) * 2);
        lh.rotation.set(
          THREE.MathUtils.lerp(-1.1, this.leftHandHomeRot.x, d),
          THREE.MathUtils.lerp(0.1, this.leftHandHomeRot.y, d),
          THREE.MathUtils.lerp(0.2, this.leftHandHomeRot.z, d));
        curlHand(lh, 0.7 + 0.25 * d, 0.03);
      }

      // bolt / charging handle yank
      if (u > 0.80 && u < 0.90) {
        const d = (u - 0.80) / 0.10;
        this.chargeHandle.position.z = 0.11 + Math.sin(d * Math.PI) * 0.075;
      } else this.chargeHandle.position.z = 0.11;

      if (this.reloadT >= this.reloadDur) {
        this.reloadT = -1;
        this.magazine.visible = true; this.magazine.position.y = -0.16;
        this.leftHand.position.copy(this.leftHandHome);
        this.leftHand.rotation.copy(this.leftHandHomeRot);
        curlHand(this.leftHand, 0.95, 0.03);
        this.chargeHandle.position.z = 0.11;
      }
    }

    /* ---------------- recoil ---------------- */
    this.recoil *= Math.pow(0.00016, dt);         // fast decay
    const rec = this.recoil;
    const recPos = new THREE.Vector3(this._recoilKickR || 0, rec * 0.012, rec * 0.075);
    const recRot = new THREE.Vector3(-rec * 0.28, (this._recoilKickR || 0) * 4, rec * 0.05);

    // bolt cycling
    this.boltBack *= Math.pow(0.000002, dt);
    if (!this.reloading) this.chargeHandle.position.z = 0.11 + this.boltBack * 0.05;
    this.trigger.rotation.x = -(this.triggerPull) * 0.5;
    this.triggerPull *= Math.pow(0.0001, dt);

    // land dip
    this.landDip *= Math.pow(0.0004, dt);

    /* ---------------- compose ---------------- */
    this.holder.position.set(
      p.x + bobX + this.sway.x + brX + recPos.x + rlPos.x,
      p.y + bobY + this.sway.y + brY - recPos.y - this.landDip * 0.12 + rlPos.y,
      p.z + recPos.z + rlPos.z);
    this.holder.rotation.set(
      frx + recRot.x + this.sway.y * 1.4 + rlRot.x - this.landDip * 0.3,
      fry + recRot.y - this.sway.x * 1.8 + rlRot.y,
      frz + bobR + recRot.z + rlRot.z);

    // muzzle flash decay
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      const a = Math.max(0, this.flashTime / 0.055);
      this.fA.material.opacity = a * 0.95;
      this.fB.material.opacity = a * 0.8;
      this.flash.visible = true;
      this.flashLight.intensity = a * 26;
    } else {
      this.flash.visible = false;
      this.flashLight.intensity = 0;
    }

    // shells physics
    for (const s of this.shells) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.v.y -= 9.8 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.av.x * dt; s.m.rotation.y += s.av.y * dt; s.m.rotation.z += s.av.z * dt;
      if (s.life < 0.4) s.m.scale.setScalar(Math.max(0.001, s.life / 0.4));
      else s.m.scale.setScalar(1);
    }

    // red dot brightness pulses slightly
    this.reddot.material.opacity = 0.8 + Math.sin(t * 12) * 0.06;
  }

  getMuzzleWorld(out) { return this.muzzleAnchor.getWorldPosition(out); }
}
