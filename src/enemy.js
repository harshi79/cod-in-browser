import * as THREE from 'three';
import { terrainHeight } from './world.js';

/* Enemy: blocky-realistic soldier with helmet, plate carrier, rifle.
   Procedural walk/aim animation, simple state machine AI. */

const M = (c, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

function buildSoldier() {
  const g = new THREE.Group();
  const cloth = M(0x4a4a38);
  const clothDark = M(0x3a3b2c);
  const vest = M(0x2f3327, 0.85);
  const skin = M(0xb98663, 0.8);
  const black = M(0x191b19, 0.7, 0.2);
  const steel = M(0x36393c, 0.4, 0.85);

  const hips = new THREE.Group(); hips.position.y = 0.92; g.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), cloth);
  torso.position.y = 0.30; hips.add(torso);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.40, 0.32), vest);
  plate.position.y = 0.34; hips.add(plate);
  // pouches
  for (let i = -1; i <= 1; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.08), clothDark);
    p.position.set(i * 0.13, 0.20, 0.19); hips.add(p);
  }
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.28), clothDark);
  belt.position.y = 0.02; hips.add(belt);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.09, 8), skin);
  neck.position.y = 0.62; hips.add(neck);
  const headG = new THREE.Group(); headG.position.y = 0.76; hips.add(headG);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.22), skin);
  headG.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10, 0, 6.3, 0, 1.5), M(0x3d4436, 0.75, 0.15));
  helmet.position.y = 0.055; helmet.scale.set(1, 0.95, 1.12); headG.add(helmet);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.06), M(0x3d4436, 0.75, 0.15));
  brim.position.set(0, 0.045, -0.14); headG.add(brim);
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.055, 0.05), M(0x14171c, 0.3, 0.7));
  goggles.position.set(0, 0.03, -0.10); headG.add(goggles);
  // head hitbox marker
  headG.userData.isHead = true;

  function arm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.52, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.30, 0.14), cloth);
    upper.position.y = -0.15; shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.30; shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.28, 0.125), clothDark);
    fore.position.y = -0.14; elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.1), black);
    hand.position.y = -0.30; elbow.add(hand);
    hips.add(shoulder);
    return { shoulder, elbow };
  }
  const armR = arm(1), armL = arm(-1);

  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.12, 0.0, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.42, 0.18), cloth);
    thigh.position.y = -0.21; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.40, 0.16), clothDark);
    shin.position.y = -0.20; knee.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.25), black);
    boot.position.set(0, -0.44, -0.035); knee.add(boot);
    hips.add(hip);
    return { hip, knee };
  }
  const legR = leg(1), legL = leg(-1);

  // rifle held in hands
  const rifle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.5), black);
  rifle.add(body);
  const bbl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), steel);
  bbl.rotation.x = Math.PI / 2; bbl.position.z = -0.4; rifle.add(bbl);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), M(0x252a20, 0.85));
  mag.position.set(0, -0.13, 0.02); mag.rotation.x = -0.15; rifle.add(mag);
  const stk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.20), black);
  stk.position.z = 0.32; rifle.add(stk);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.09), black);
  sight.position.set(0, 0.07, -0.05); rifle.add(sight);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.6); rifle.add(muzzle);
  hips.add(rifle);

  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, hips, headG, armR, armL, legR, legL, rifle, muzzle };
}

export class Enemy {
  constructor(scene, pos) {
    const b = buildSoldier();
    this.o = b.g; this.parts = b;
    this.o.position.copy(pos);
    scene.add(this.o);

    this.hp = 100;
    this.alive = true;
    this.speed = 2.6 + Math.random() * 1.4;
    this.state = 'advance';
    this.stateT = 0;
    this.fireCd = 2.2 + Math.random() * 2.0;   // first-contact grace
    this.burst = 0;
    this.walkT = Math.random() * 10;
    this.deathT = 0;
    this.velY = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.aimYaw = 0;
    this.muzzleFlash = new THREE.PointLight(0xffcc77, 0, 6, 2);
    b.muzzle.add(this.muzzleFlash);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffd18a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), fm);
    b.muzzle.add(this.flashPlane);
    this.flashT = 0;

    // hit spheres in local space (approx): head, torso
    this.headWorld = new THREE.Vector3();
    this.bodyWorld = new THREE.Vector3();
  }

  damage(amount, headshot) {
    if (!this.alive) return false;
    this.hp -= headshot ? amount * 3.2 : amount;
    if (this.hp <= 0) { this.die(); return true; }
    // flinch
    this.parts.hips.rotation.x = -0.12;
    return false;
  }
  die() {
    this.alive = false; this.state = 'dead'; this.deathT = 0;
    this.muzzleFlash.intensity = 0;
  }

  update(dt, t, player, world, ctx) {
    const p = this.o.position;

    if (!this.alive) {
      this.deathT += dt;
      const d = Math.min(1, this.deathT / 0.75);
      const e = 1 - Math.pow(1 - d, 3);
      this.o.rotation.x = -e * 1.45 * (this.deathDir || 1);
      this.parts.hips.position.y = 0.92 - e * 0.45;
      this.parts.armR.shoulder.rotation.x = THREE.MathUtils.lerp(this.parts.armR.shoulder.rotation.x, 0.8, dt * 4);
      this.parts.armL.shoulder.rotation.x = THREE.MathUtils.lerp(this.parts.armL.shoulder.rotation.x, 0.6, dt * 4);
      this.parts.legR.knee.rotation.x = THREE.MathUtils.lerp(this.parts.legR.knee.rotation.x, 0.5, dt * 4);
      if (this.deathT > 6) { this.o.visible = false; this.removeMe = true; }
      if (this.deathT > 4.5) {
        this.o.traverse(o => { if (o.isMesh && o.material.transparent !== undefined) { } });
      }
      return;
    }

    // relax flinch
    this.parts.hips.rotation.x *= Math.pow(0.001, dt);

    const toP = new THREE.Vector3().subVectors(player.position, p);
    toP.y = 0;
    const dist = toP.length();
    toP.normalize();

    // AI states
    this.stateT += dt;
    if (this.state === 'advance' && dist < 14) { this.state = 'engage'; this.stateT = 0; }
    if (this.state === 'engage' && (dist > 22 || this.stateT > 4)) {
      this.state = Math.random() > 0.45 ? 'flank' : 'advance'; this.stateT = 0;
      this.strafeDir *= -1;
    }
    if (this.state === 'flank' && this.stateT > 2.2) { this.state = 'engage'; this.stateT = 0; }

    let move = new THREE.Vector3();
    let moving = false;
    if (this.state === 'advance') {
      if (dist > 9) { move.copy(toP); moving = true; }
      else this.state = 'engage';
    } else if (this.state === 'flank') {
      const side = new THREE.Vector3(-toP.z, 0, toP.x).multiplyScalar(this.strafeDir);
      move.copy(side).addScaledVector(toP, dist > 12 ? 0.5 : -0.15).normalize();
      moving = true;
    } else if (this.state === 'engage') {
      if (dist < 6) { move.copy(toP).multiplyScalar(-1); moving = true; }
      else if (dist > 16) { move.copy(toP); moving = true; }
      else if (Math.sin(t * 1.3 + this.walkT) > 0.65) {
        move.set(-toP.z, 0, toP.x).multiplyScalar(this.strafeDir); moving = true;
      }
    }

    if (moving) {
      const step = this.speed * dt;
      const nx = p.x + move.x * step, nz = p.z + move.z * step;
      // avoid colliders roughly
      let blocked = false;
      const probe = new THREE.Vector3(nx, terrainHeight(nx, nz) + 1.0, nz);
      for (const b of world.colliders) {
        if (b.distanceToPoint(probe) < 0.55) { blocked = true; break; }
      }
      if (!blocked) { p.x = nx; p.z = nz; }
      else {
        // slide sideways
        const side = new THREE.Vector3(-move.z, 0, move.x).multiplyScalar(this.strafeDir * step);
        const sx = p.x + side.x, sz = p.z + side.z;
        const probe2 = new THREE.Vector3(sx, terrainHeight(sx, sz) + 1.0, sz);
        let b2 = false;
        for (const b of world.colliders) if (b.distanceToPoint(probe2) < 0.55) { b2 = true; break; }
        if (!b2) { p.x = sx; p.z = sz; }
      }
      const lim = world.limit - 6;
      p.x = THREE.MathUtils.clamp(p.x, -lim, lim);
      p.z = THREE.MathUtils.clamp(p.z, -lim, lim);
    }
    p.y = terrainHeight(p.x, p.z);

    // face player
    const wantYaw = Math.atan2(toP.x, toP.z);
    let dy = wantYaw - this.o.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.o.rotation.y += dy * Math.min(1, dt * 6);

    /* ---- animation ---- */
    const A = this.parts;
    const spd = moving ? this.speed : 0;
    this.walkT += dt * (4.2 + spd * 1.1);
    const sw = Math.sin(this.walkT) * Math.min(1, spd / 3) ;
    const sw2 = Math.cos(this.walkT * 2) * Math.min(1, spd / 3);
    A.legR.hip.rotation.x = sw * 0.72;
    A.legL.hip.rotation.x = -sw * 0.72;
    A.legR.knee.rotation.x = Math.max(0, -sw * 0.9) + 0.05;
    A.legL.knee.rotation.x = Math.max(0, sw * 0.9) + 0.05;
    A.hips.position.y = 0.92 + Math.abs(sw2) * 0.035 - (moving ? 0.02 : 0);
    A.hips.rotation.y = -sw * 0.10;

    // arms aim rifle at player
    const pitch = Math.atan2((player.position.y - 0.3) - (p.y + 1.35), Math.max(0.5, dist));
    A.armR.shoulder.rotation.set(-1.42 + pitch, -0.30, 0.20);
    A.armR.elbow.rotation.set(0.55, 0, -0.25);
    A.armL.shoulder.rotation.set(-1.30 + pitch, 0.55, -0.35);
    A.armL.elbow.rotation.set(0.75, 0, 0.25);
    A.rifle.position.set(0.09, 0.42, -0.28);
    A.rifle.rotation.set(pitch, 0.06, 0);
    A.headG.rotation.x = pitch * 0.55;

    /* ---- shooting ---- */
    this.fireCd -= dt;
    if (this.state !== 'advance' && dist < 28 && this.fireCd <= 0 && ctx.canFire(this) && ctx.hasLOS(this)) {
      if (this.burst <= 0) this.burst = 3 + (Math.random() * 3 | 0);
      this.burst--;
      this.fireCd = this.burst > 0 ? 0.14 : 1.7 + Math.random() * 2.1;
      this.flashT = 0.05;
      ctx.enemyShoot(this, dist);
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      const a = Math.max(0, this.flashT / 0.05);
      this.muzzleFlash.intensity = a * 8;
      this.flashPlane.material.opacity = a;
      this.flashPlane.scale.setScalar(0.7 + Math.random() * 0.6);
      this.flashPlane.lookAt(player.position);
    } else { this.muzzleFlash.intensity = 0; this.flashPlane.material.opacity = 0; }

    // cached hit points
    A.headG.getWorldPosition(this.headWorld);
    this.bodyWorld.set(p.x, p.y + 1.25, p.z);
  }

  /* ---- Object-pool reset: reuse entity without reallocating geometry ---- */
  reset(pos) {
    this.o.position.copy(pos);
    this.o.rotation.set(0, 0, 0);
    this.o.visible = true;
    this.hp = 100;
    this.alive = true;
    this.speed = 2.6 + Math.random() * 1.4;
    this.state = 'advance';
    this.stateT = 0;
    this.fireCd = 2.2 + Math.random() * 2.0;
    this.burst = 0;
    this.walkT = Math.random() * 10;
    this.deathT = 0;
    this.deathDir = 0;
    this.velY = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.removeMe = false;
    // reset visual state
    this.parts.hips.position.y = 0.92;
    this.parts.hips.rotation.set(0, 0, 0);
    this.o.rotation.x = 0;
    this.parts.armR.shoulder.rotation.set(0, 0, 0);
    this.parts.armL.shoulder.rotation.set(0, 0, 0);
    this.parts.legR.knee.rotation.x = 0;
    this.muzzleFlash.intensity = 0;
    this.flashPlane.material.opacity = 0;
    this.flashT = 0;
  }

  /* ---- Hide for pool storage (keep in scene but invisible) ---- */
  hide() {
    this.o.visible = false;
    this.alive = false;
    this.removeMe = false;
    this.muzzleFlash.intensity = 0;
    this.flashPlane.material.opacity = 0;
  }

  dispose(scene) { scene.remove(this.o); }
}
