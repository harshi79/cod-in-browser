import * as THREE from 'three';

/* Impact decals, sparks, blood puffs, tracers, dust — pooled. */

export class Effects {
  constructor(scene) {
    this.scene = scene;

    // --- tracers ---
    this.tracers = [];
    const tg = new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true);
    tg.rotateX(Math.PI / 2);
    const tm = new THREE.MeshBasicMaterial({
      color: 0xffd48a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(tg, tm.clone()); m.visible = false; scene.add(m);
      this.tracers.push({ m, life: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), dur: 0.06 });
    }
    this.tIdx = 0;

    // --- sparks / debris particles ---
    this.PCOUNT = 700;
    const pGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(this.PCOUNT * 3);
    this.pCol = new Float32Array(this.PCOUNT * 3);
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.points = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.05, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.parts = [];
    for (let i = 0; i < this.PCOUNT; i++) this.parts.push({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3(), g: 1 });
    this.pIdx = 0;

    // --- decals ---
    this.decals = [];
    const dGeo = new THREE.CircleGeometry(0.11, 10);
    const decalTex = this._makeDecalTex();
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(dGeo, new THREE.MeshBasicMaterial({
        map: decalTex, transparent: true, opacity: 0, depthWrite: false, color: 0x1a1a18,
      }));
      m.visible = false;
      m.renderOrder = 3;
      scene.add(m);
      this.decals.push({ m, life: 0 });
    }
    this.dIdx = 0;

    // --- smoke puffs (sprites) ---
    const smokeTex = this._makeSmokeTex();
    this.smokes = [];
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: 0xbfb9a8,
      }));
      s.visible = false; scene.add(s);
      this.smokes.push({ s, life: 0, dur: 1, v: new THREE.Vector3() });
    }
    this.sIdx = 0;
  }

  _makeDecalTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(0,0,0,1)');
    grd.addColorStop(0.45, 'rgba(0,0,0,0.75)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`;
      const a = Math.random() * 6.3, r = 12 + Math.random() * 18;
      g.beginPath(); g.arc(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, Math.random() * 4, 0, 7); g.fill();
    }
    return new THREE.CanvasTexture(c);
  }
  _makeSmokeTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0.75)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  tracer(from, to, speedy = true) {
    const t = this.tracers[this.tIdx = (this.tIdx + 1) % this.tracers.length];
    t.from.copy(from); t.to.copy(to);
    t.dur = speedy ? 0.055 : 0.10;
    t.life = t.dur;
    const m = t.m;
    m.visible = true;
    const d = new THREE.Vector3().subVectors(to, from);
    const len = d.length();
    m.position.copy(from).addScaledVector(d, 0.5);
    m.scale.set(1, 1, len);
    m.lookAt(to);
    m.material.opacity = 0.9;
  }

  spark(pos, normal, color = 0xffd08a, count = 12, spd = 4, grav = 1) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const p = this.parts[this.pIdx = (this.pIdx + 1) % this.PCOUNT];
      p.life = 0.25 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.p.copy(pos);
      p.g = grav;
      p.v.copy(normal).multiplyScalar(1 + Math.random() * spd);
      p.v.x += (Math.random() - 0.5) * spd; p.v.y += (Math.random() - 0.2) * spd; p.v.z += (Math.random() - 0.5) * spd;
      const i3 = this.parts.indexOf(p) * 3;
      this.pCol[i3] = c.r; this.pCol[i3 + 1] = c.g; this.pCol[i3 + 2] = c.b;
    }
  }

  decal(pos, normal) {
    const d = this.decals[this.dIdx = (this.dIdx + 1) % this.decals.length];
    d.m.visible = true; d.life = 14;
    d.m.position.copy(pos).addScaledVector(normal, 0.012);
    d.m.lookAt(new THREE.Vector3().copy(pos).add(normal));
    d.m.rotation.z = Math.random() * 6.3;
    d.m.scale.setScalar(0.7 + Math.random() * 0.7);
    d.m.material.opacity = 0.9;
  }

  smoke(pos, scale = 0.5, dur = 1.0, vel = null, color = 0xbfb9a8) {
    const s = this.smokes[this.sIdx = (this.sIdx + 1) % this.smokes.length];
    s.s.visible = true; s.life = dur; s.dur = dur;
    s.s.position.copy(pos);
    s.s.scale.setScalar(scale);
    s.s.material.color.setHex(color);
    s.baseScale = scale;
    s.v.copy(vel || new THREE.Vector3(0, 0.5, 0));
  }

  impact(pos, normal, kind = 'stone') {
    if (kind === 'flesh') {
      this.spark(pos, normal, 0x8e1410, 16, 3.2, 1.3);
      this.smoke(pos, 0.35, 0.45, new THREE.Vector3(0, 0.4, 0), 0x6a1410);
    } else if (kind === 'dirt') {
      this.spark(pos, normal, 0x6b5c42, 14, 3.0, 1.6);
      this.smoke(pos, 0.6, 0.85, new THREE.Vector3(0, 0.8, 0), 0x9c8f70);
      this.decal(pos, normal);
    } else {
      this.spark(pos, normal, 0xffd08a, 14, 5.0, 1.0);
      this.spark(pos, normal, 0x9c948a, 8, 2.6, 1.6);
      this.smoke(pos, 0.45, 0.7, new THREE.Vector3(0, 0.7, 0));
      this.decal(pos, normal);
    }
  }

  update(dt) {
    // tracers
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.m.visible = false; continue; }
      t.m.material.opacity = 0.9 * (t.life / t.dur);
    }
    // particles
    const pos = this.pPos;
    for (let i = 0; i < this.PCOUNT; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { pos[i * 3 + 1] = -9999; continue; }
      p.life -= dt;
      p.v.y -= 12 * p.g * dt;
      p.v.multiplyScalar(1 - 2.2 * dt);
      p.p.addScaledVector(p.v, dt);
      pos[i * 3] = p.p.x; pos[i * 3 + 1] = p.p.y; pos[i * 3 + 2] = p.p.z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    // decals
    for (const d of this.decals) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) { d.m.visible = false; continue; }
      if (d.life < 2) d.m.material.opacity = 0.9 * (d.life / 2);
    }
    // smoke
    for (const s of this.smokes) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.s.visible = false; continue; }
      const u = 1 - s.life / s.dur;
      s.s.position.addScaledVector(s.v, dt);
      s.v.multiplyScalar(1 - 1.5 * dt);
      s.s.scale.setScalar(s.baseScale * (1 + u * 2.2));
      s.s.material.opacity = 0.55 * (1 - u) * (1 - u);
    }
  }
}
