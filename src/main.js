import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { buildWorld, terrainHeight } from './world.js';
import { ViewModel } from './weapon.js';
import { Enemy } from './enemy.js';
import { Effects } from './effects.js';
import { audio } from './audio.js';

/* ================================================================== */
/*  RENDERER                                                          */
/* ================================================================== */
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.02, 700);
camera.position.set(0, 1.7, 22);
scene.add(camera);

const world = buildWorld(scene, renderer);
const vm = new ViewModel(camera, scene);
const fx = new Effects(scene);

/* ---- post processing: subtle bloom + film grain/vignette/CA ---- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.7, 0.86);
composer.addPass(bloom);

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.9 },
    uHurt: { value: 0 },
    uAds: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uVignette,uHurt,uAds; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec2 uv=vUv;
      vec2 d=uv-0.5;
      float r2=dot(d,d);
      // chromatic aberration toward edges
      float ca=0.0016+uAds*0.0012;
      vec4 c;
      c.r=texture2D(tDiffuse,uv+d*ca).r;
      c.g=texture2D(tDiffuse,uv).g;
      c.b=texture2D(tDiffuse,uv-d*ca).b;
      c.a=1.0;
      // filmic-ish grade: lifted shadows, warm highs, slight desat
      vec3 col=c.rgb;
      float l=dot(col,vec3(0.299,0.587,0.114));
      col=mix(vec3(l),col,0.92);
      col=pow(col,vec3(0.98,1.0,1.04));
      col+=vec3(0.014,0.012,0.008);
      col*=vec3(1.03,1.0,0.96);
      // vignette
      float vig=smoothstep(0.95,0.22,r2*uVignette*2.2);
      col*=mix(0.55,1.0,vig);
      // ADS scope darkening at edges
      col*=mix(1.0,mix(0.35,1.0,smoothstep(0.42,0.05,r2)),uAds*0.55);
      // hurt tint
      col=mix(col,vec3(col.r*1.25,col.g*0.42,col.b*0.35),uHurt);
      // grain
      float g=hash(uv*vec2(1920.0,1080.0)+fract(uTime)*97.0);
      col+=(g-0.5)*0.030;
      gl_FragColor=vec4(col,1.0);
    }`,
};
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);
composer.addPass(new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()));
composer.addPass(new OutputPass());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

/* ================================================================== */
/*  PLAYER                                                            */
/* ================================================================== */
const PLAYER = {
  pos: new THREE.Vector3(-2, 0, 34),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: -0.02,
  height: 1.72, crouchHeight: 1.05, curHeight: 1.72,
  radius: 0.38,
  grounded: true,
  hp: 100, maxHp: 100,
  stamina: 100,
  crouching: false,
  regenT: 0,
  dead: false,
};

const WEAPON = {
  name: 'M4A1 · CARBINE',
  mag: 30, magSize: 30, reserve: 240,
  rpm: 750,
  damage: 26,
  spreadHip: 0.028, spreadAds: 0.0035, spreadMove: 0.02,
  recoilV: 0.019, recoilH: 0.007,
  modes: ['AUTO', 'BURST', 'SEMI'], mode: 0,
  burstLeft: 0,
  nextShot: 0,
};

const keys = Object.create(null);
let mouseDown = false, rmbDown = false;
let paused = true, started = false;
let lookDelta = { x: 0, y: 0 };
let shotsFired = 0, shotsHit = 0, score = 0, kills = 0;
let recoilPitch = 0, recoilYaw = 0, recoilRecover = new THREE.Vector2();
let camShake = 0;
let hurtFlash = 0;

/* ---------------- input ---------------- */
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') return;
  keys[e.code] = true;
  if (!started) return;
  if (e.code === 'KeyR') tryReload();
  if (e.code === 'KeyV') {
    WEAPON.mode = (WEAPON.mode + 1) % WEAPON.modes.length;
    WEAPON.burstLeft = 0;
    firemodeEl.textContent = WEAPON.modes[WEAPON.mode];
    audio.uiClick();
    toast(WEAPON.modes[WEAPON.mode]);
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousedown', (e) => {
  if (!started || paused) return;
  if (e.button === 0) { mouseDown = true; if (WEAPON.mode !== 0) WEAPON.semiLatch = false; }
  if (e.button === 2) rmbDown = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) rmbDown = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (paused || !started) return;
  const s = 0.0022 * (1 - vm.ads * 0.45);
  PLAYER.yaw -= e.movementX * s;
  PLAYER.pitch -= e.movementY * s;
  PLAYER.pitch = THREE.MathUtils.clamp(PLAYER.pitch, -1.45, 1.45);
  lookDelta.x += e.movementX * 0.0016;
  lookDelta.y += e.movementY * 0.0016;
});

/* ---------------- pointer lock / menu ---------------- */
const menu = document.getElementById('menu');
const hud = document.getElementById('hud');
const loading = document.getElementById('loading');
const playBtn = document.getElementById('play-btn');

playBtn.addEventListener('click', () => {
  audio.init(); audio.resume();
  canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    started = true; paused = false;
    menu.classList.add('hidden'); hud.classList.remove('hidden');
    menu.classList.add('paused');
    playBtn.textContent = 'RESUME';
    if (PLAYER.dead) respawn();
  } else {
    paused = true;
    if (started) { menu.classList.remove('hidden'); }
    mouseDown = false; rmbDown = false;
  }
});

/* ---------------- HUD refs ---------------- */
const magEl = document.getElementById('mag');
const reserveEl = document.getElementById('reserve');
const ammoEl = document.getElementById('ammo');
const firemodeEl = document.getElementById('firemode');
const reloadHint = document.getElementById('reload-hint');
const healthFill = document.getElementById('health-fill');
const staminaFill = document.getElementById('stamina-fill');
const scoreEl = document.getElementById('score');
const hitsEl = document.getElementById('hits');
const accEl = document.getElementById('acc');
const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const killfeed = document.getElementById('killfeed');
const vignette = document.getElementById('damage-vignette');
const toastEl = document.getElementById('toast');

function updateAmmoHud() {
  magEl.textContent = String(WEAPON.mag).padStart(2, '0');
  reserveEl.textContent = WEAPON.reserve;
  ammoEl.classList.toggle('empty', WEAPON.mag === 0);
  reloadHint.classList.toggle('hidden', !(WEAPON.mag <= 5 && WEAPON.reserve > 0 && !vm.reloading));
}
let toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.style.opacity = 1; toastT = 1.1; }
function addKillfeed(text) {
  const d = document.createElement('div');
  d.textContent = text;
  killfeed.prepend(d);
  while (killfeed.children.length > 5) killfeed.lastChild.remove();
  setTimeout(() => d.remove(), 4200);
}
function showHitmarker(kill) {
  hitmarker.classList.remove('show', 'kill');
  void hitmarker.offsetWidth;
  hitmarker.classList.add('show');
  if (kill) hitmarker.classList.add('kill');
}

/* ================================================================== */
/*  ENEMIES / WAVES                                                   */
/* ================================================================== */
const enemies = [];
let wave = 0, waveTimer = 2.0, spawnQueue = 0, spawnCd = 0;

function spawnEnemy() {
  const a = Math.random() * Math.PI * 2;
  const r = 46 + Math.random() * 26;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const e = new Enemy(scene, new THREE.Vector3(x, terrainHeight(x, z), z));
  enemies.push(e);
}
function nextWave() {
  wave++;
  spawnQueue = 3 + Math.floor(wave * 1.6);
  toast(`WAVE ${wave}`);
  audio.levelUp();
  addKillfeed(`HOSTILES INBOUND — WAVE ${wave}`);
}

/* ================================================================== */
/*  SHOOTING                                                          */
/* ================================================================== */
const raycaster = new THREE.Raycaster();
raycaster.far = 260;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();

function collideRay(origin, dir, maxDist) {
  // ray vs world AABBs + terrain marching
  let best = maxDist, normal = new THREE.Vector3(0, 1, 0), hitType = 'stone';
  const ray = new THREE.Ray(origin, dir);
  const tgt = new THREE.Vector3();
  for (const b of world.colliders) {
    if (ray.intersectBox(b, tgt)) {
      const d = tgt.distanceTo(origin);
      if (d < best) {
        best = d;
        // approximate normal from box face
        const c = b.getCenter(new THREE.Vector3());
        const s = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
        const rel = new THREE.Vector3().subVectors(tgt, c);
        const ax = Math.abs(rel.x / s.x), ay = Math.abs(rel.y / s.y), az = Math.abs(rel.z / s.z);
        normal.set(0, 0, 0);
        if (ax > ay && ax > az) normal.x = Math.sign(rel.x);
        else if (ay > az) normal.y = Math.sign(rel.y);
        else normal.z = Math.sign(rel.z);
        hitType = 'stone';
      }
    }
  }
  // terrain march
  let t = 0.4;
  const step = 0.55;
  while (t < Math.min(best, maxDist)) {
    const px = origin.x + dir.x * t, py = origin.y + dir.y * t, pz = origin.z + dir.z * t;
    if (py <= terrainHeight(px, pz)) {
      best = t; normal.set(0, 1, 0); hitType = 'dirt';
      break;
    }
    t += step;
  }
  return { dist: best, normal, hitType };
}

function fireWeapon(now) {
  if (vm.reloading) return;
  if (WEAPON.mag <= 0) { audio.dryFire(); WEAPON.nextShot = now + 0.25; if (WEAPON.reserve > 0) tryReload(); return; }

  WEAPON.mag--;
  shotsFired++;
  updateAmmoHud();
  audio.shot();
  vm.fire(camera);
  camShake = Math.min(1, camShake + 0.55);

  // recoil kick to view
  const adsF = 1 - vm.ads * 0.45;
  recoilPitch = Math.min(0.115, recoilPitch + WEAPON.recoilV * adsF * (0.85 + Math.random() * 0.4));
  recoilYaw = THREE.MathUtils.clamp(recoilYaw + (Math.random() - 0.5) * WEAPON.recoilH * 2 * adsF, -0.045, 0.045);

  // spread
  const moving = PLAYER.vel.lengthSq() > 1.2;
  let spread = THREE.MathUtils.lerp(WEAPON.spreadHip, WEAPON.spreadAds, vm.ads);
  if (moving) spread += WEAPON.spreadMove * (1 - vm.ads * 0.7);
  if (PLAYER.crouching) spread *= 0.65;

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  dir.x += (Math.random() - 0.5) * spread * 2;
  dir.y += (Math.random() - 0.5) * spread * 2;
  dir.z += (Math.random() - 0.5) * spread * 0.3;
  dir.normalize();

  const origin = camera.getWorldPosition(new THREE.Vector3());
  const muzzle = vm.getMuzzleWorld(new THREE.Vector3());

  // --- enemy hit test (sphere ray) ---
  let hitEnemy = null, hitDist = Infinity, headshot = false, hitPoint = new THREE.Vector3();
  const ray = new THREE.Ray(origin, dir);
  for (const e of enemies) {
    if (!e.alive) continue;
    // head
    const hs = 0.19, bs = 0.46;
    for (const [center, rad, isHead] of [[e.headWorld, hs, true], [e.bodyWorld, bs, false]]) {
      const oc = tmpV.subVectors(center, origin);
      const tca = oc.dot(dir);
      if (tca < 0) continue;
      const d2 = oc.lengthSq() - tca * tca;
      if (d2 > rad * rad) continue;
      const thc = Math.sqrt(rad * rad - d2);
      const d = tca - thc;
      if (d < hitDist) { hitDist = d; hitEnemy = e; headshot = isHead; hitPoint.copy(origin).addScaledVector(dir, d); }
    }
  }

  const geo = collideRay(origin, dir, 240);
  if (hitEnemy && hitDist < geo.dist) {
    const killed = hitEnemy.damage(WEAPON.damage, headshot);
    shotsHit++;
    fx.tracer(muzzle, hitPoint);
    fx.impact(hitPoint, tmpV2.subVectors(origin, hitPoint).normalize(), 'flesh');
    audio.fleshHit(THREE.MathUtils.clamp((hitPoint.x - origin.x) / 20, -1, 1));
    showHitmarker(killed);
    if (killed) {
      kills++;
      hitEnemy.deathDir = Math.random() > 0.5 ? 1 : -1;
      score += headshot ? 150 : 100;
      addKillfeed(headshot ? 'HOSTILE ELIMINATED — HEADSHOT' : 'HOSTILE ELIMINATED');
      WEAPON.reserve = Math.min(360, WEAPON.reserve + 12);
    } else {
      score += headshot ? 35 : 15;
    }
  } else {
    const p = new THREE.Vector3().copy(origin).addScaledVector(dir, Math.min(geo.dist, 240));
    fx.tracer(muzzle, p);
    if (geo.dist < 240) {
      fx.impact(p, geo.normal, geo.hitType);
      audio.impact(THREE.MathUtils.clamp((p.x - origin.x) / 20, -1, 1));
    }
  }
  updateScoreHud();

  // fire rate & burst
  WEAPON.nextShot = now + 60 / WEAPON.rpm;
  if (WEAPON.mode === 1) {
    WEAPON.burstLeft--;
    if (WEAPON.burstLeft <= 0) WEAPON.nextShot = now + 0.30;
  }
}

function updateScoreHud() {
  scoreEl.textContent = score;
  hitsEl.textContent = shotsHit;
  accEl.textContent = shotsFired ? Math.round(shotsHit / shotsFired * 100) + '%' : '0%';
}

let reloadPhase = 0;
function tryReload() {
  if (vm.reloading || WEAPON.mag >= WEAPON.magSize || WEAPON.reserve <= 0) return;
  if (vm.startReload()) {
    reloadPhase = 0;
    audio.magOut();
  }
}

/* ================================================================== */
/*  ENEMY FIRE                                                        */
/* ================================================================== */
const ctx = {
  // at most 3 hostiles may engage simultaneously — keeps fights readable
  canFire(e) {
    let firing = 0;
    for (const o of enemies) if (o.alive && o !== e && o.burst > 0) firing++;
    return firing < 3;
  },
  hasLOS(e) {
    const from = tmpV3.copy(e.o.position).setY(e.o.position.y + 1.4);
    const to = camera.getWorldPosition(new THREE.Vector3());
    const d = new THREE.Vector3().subVectors(to, from);
    const dist = d.length(); d.normalize();
    const g = collideRay(from, d, dist);
    return g.dist >= dist - 0.5;
  },
  enemyShoot(e, dist) {
    const from = new THREE.Vector3();
    e.parts.muzzle.getWorldPosition(from);
    const to = camera.getWorldPosition(new THREE.Vector3());
    const spread = 0.030 + dist * 0.0016;
    to.x += (Math.random() - 0.5) * spread * dist;
    to.y += (Math.random() - 0.5) * spread * dist;
    to.z += (Math.random() - 0.5) * spread * dist;
    fx.tracer(from, to, false);
    const pan = THREE.MathUtils.clamp((e.o.position.x - PLAYER.pos.x) / 24, -1, 1);
    audio.enemyShot(pan);
    // hit chance based on how close the jittered shot lands to the player
    const camPos = camera.getWorldPosition(tmpV2);
    if (to.distanceTo(camPos) < 0.85 && !PLAYER.dead) {
      const dmg = 5 + Math.random() * 5;
      hurtPlayer(dmg);
    } else if (to.distanceTo(camPos) < 3.0) {
      audio.impact(pan);
      fx.spark(to, new THREE.Vector3(0, 1, 0), 0xbfae8a, 5, 2.4, 1.4);
    }
  },
};

function hurtPlayer(dmg) {
  PLAYER.hp -= dmg;
  PLAYER.regenT = 0;
  hurtFlash = Math.min(1, hurtFlash + dmg / 45);
  camShake = Math.min(1.4, camShake + 0.5);
  audio.hurt();
  vignette.style.opacity = Math.min(0.95, 1 - PLAYER.hp / 100);
  if (PLAYER.hp <= 0 && !PLAYER.dead) die();
}
function die() {
  PLAYER.dead = true;
  PLAYER.hp = 0;
  addKillfeed('YOU WERE KILLED IN ACTION');
  toast('K.I.A.');
  document.exitPointerLock();
  setTimeout(() => {
    menu.querySelector('h1').innerHTML = 'MISSION<span>FAILED</span>';
    menu.querySelector('.sub').textContent = `Score ${score} · ${kills} eliminations · wave ${wave}`;
    playBtn.textContent = 'REDEPLOY';
  }, 350);
}
function respawn() {
  PLAYER.dead = false; PLAYER.hp = PLAYER.maxHp; PLAYER.stamina = 100;
  PLAYER.pos.set(-2, 0, 34); PLAYER.vel.set(0, 0, 0);
  score = 0; kills = 0; shotsFired = 0; shotsHit = 0;
  wave = 0; spawnQueue = 0; waveTimer = 2.0;
  WEAPON.mag = WEAPON.magSize; WEAPON.reserve = 240;
  for (const e of enemies) e.dispose(scene);
  enemies.length = 0;
  vignette.style.opacity = 0;
  updateAmmoHud(); updateScoreHud();
  menu.querySelector('h1').innerHTML = 'OPERATION<span>BLACKRIDGE</span>';
  menu.querySelector('.sub').textContent = 'Live-fire range. Alpine bunker complex. Weapons free.';
}

/* ================================================================== */
/*  MOVEMENT / COLLISION                                              */
/* ================================================================== */
function resolveCollisions(pos) {
  const r = PLAYER.radius;
  for (const b of world.colliders) {
    if (pos.y + PLAYER.curHeight < b.min.y || pos.y + 0.15 > b.max.y) continue;
    const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x);
    const cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2) || 0.0001;
      const push = (r - d) / d;
      if (d2 < 0.00001) { pos.x += r; continue; }
      pos.x += dx * push;
      pos.z += dz * push;
    }
  }
}

/* can the player stand on a box top? simple step-up support */
function supportHeight(pos) {
  let h = terrainHeight(pos.x, pos.z);
  for (const b of world.colliders) {
    if (pos.x > b.min.x - PLAYER.radius && pos.x < b.max.x + PLAYER.radius &&
        pos.z > b.min.z - PLAYER.radius && pos.z < b.max.z + PLAYER.radius) {
      if (b.max.y <= pos.y + 0.65 && b.max.y > h) h = b.max.y;
    }
  }
  return h;
}

let stepPhase = 0;

function updatePlayer(dt, now) {
  const forward = new THREE.Vector3(-Math.sin(PLAYER.yaw), 0, -Math.cos(PLAYER.yaw));
  const right = new THREE.Vector3(Math.cos(PLAYER.yaw), 0, -Math.sin(PLAYER.yaw));

  let wish = new THREE.Vector3();
  if (keys['KeyW']) wish.add(forward);
  if (keys['KeyS']) wish.sub(forward);
  if (keys['KeyD']) wish.add(right);
  if (keys['KeyA']) wish.sub(right);
  const moveAmount = wish.length() > 0 ? 1 : 0;
  if (moveAmount) wish.normalize();

  PLAYER.crouching = !!keys['ControlLeft'] || !!keys['KeyC'];
  const wantSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && keys['KeyW'] && !PLAYER.crouching && PLAYER.stamina > 2 && !rmbDown;
  const sprinting = wantSprint && moveAmount > 0;

  if (sprinting) PLAYER.stamina = Math.max(0, PLAYER.stamina - dt * 26);
  else PLAYER.stamina = Math.min(100, PLAYER.stamina + dt * 17);

  const baseSpeed = PLAYER.crouching ? 2.1 : sprinting ? 7.4 : (rmbDown ? 3.1 : 4.7);
  const accel = PLAYER.grounded ? 42 : 8;
  const target = wish.multiplyScalar(baseSpeed);
  PLAYER.vel.x = THREE.MathUtils.damp(PLAYER.vel.x, target.x, accel * 0.16, dt);
  PLAYER.vel.z = THREE.MathUtils.damp(PLAYER.vel.z, target.z, accel * 0.16, dt);

  // jump
  if (keys['Space'] && PLAYER.grounded && !PLAYER.crouching) {
    PLAYER.vel.y = 5.1; PLAYER.grounded = false;
  }
  PLAYER.vel.y -= 17.5 * dt;

  PLAYER.pos.x += PLAYER.vel.x * dt;
  PLAYER.pos.z += PLAYER.vel.z * dt;
  resolveCollisions(PLAYER.pos);

  const lim = world.limit;
  PLAYER.pos.x = THREE.MathUtils.clamp(PLAYER.pos.x, -lim, lim);
  PLAYER.pos.z = THREE.MathUtils.clamp(PLAYER.pos.z, -lim, lim);

  PLAYER.pos.y += PLAYER.vel.y * dt;
  const gh = supportHeight(PLAYER.pos);
  if (PLAYER.pos.y <= gh) {
    if (!PLAYER.grounded && PLAYER.vel.y < -5.5) { vm.landDip = Math.min(1, -PLAYER.vel.y / 12); camShake = Math.min(1, camShake + 0.3); audio.step(0); }
    PLAYER.pos.y = gh; PLAYER.vel.y = 0; PLAYER.grounded = true;
  } else PLAYER.grounded = false;

  // crouch height blend
  const targetH = PLAYER.crouching ? PLAYER.crouchHeight : PLAYER.height;
  PLAYER.curHeight = THREE.MathUtils.damp(PLAYER.curHeight, targetH, 12, dt);

  // footsteps
  const hspd = Math.hypot(PLAYER.vel.x, PLAYER.vel.z);
  if (PLAYER.grounded && hspd > 0.8) {
    stepPhase += dt * (sprinting ? 2.35 : 1.65) * hspd * 0.55;
    if (stepPhase > 1) { stepPhase = 0; audio.step((Math.random() - 0.5) * 0.5); }
  }

  // health regen
  if (!PLAYER.dead) {
    PLAYER.regenT += dt;
    if (PLAYER.regenT > 4.5 && PLAYER.hp < PLAYER.maxHp) {
      PLAYER.hp = Math.min(PLAYER.maxHp, PLAYER.hp + dt * 16);
      vignette.style.opacity = Math.max(0, Math.min(0.95, 1 - PLAYER.hp / 100) - 0.05);
    }
  }

  // camera
  const bobSpd = sprinting ? 12.5 : 8.4;
  camBobT += dt * bobSpd * Math.min(1, hspd / 4.2);
  const bobAmp = Math.min(1, hspd / 4.2) * (sprinting ? 1.5 : 1) * (1 - vm.ads * 0.6);
  const camBobY = Math.abs(Math.sin(camBobT)) * 0.032 * bobAmp;
  const camBobX = Math.sin(camBobT * 0.5) * 0.028 * bobAmp;
  const camRoll = Math.sin(camBobT * 0.5) * 0.012 * bobAmp - PLAYER.vel.dot(right) * 0.004;

  camShake *= Math.pow(0.0009, dt);
  const shk = camShake * 0.02;

  camera.position.set(
    PLAYER.pos.x + camBobX * 0.4 + (Math.random() - 0.5) * shk,
    PLAYER.pos.y + PLAYER.curHeight + camBobY + (Math.random() - 0.5) * shk,
    PLAYER.pos.z + (Math.random() - 0.5) * shk);

  // recoil recovery
  recoilPitch = THREE.MathUtils.damp(recoilPitch, 0, 9.5, dt);
  recoilYaw = THREE.MathUtils.damp(recoilYaw, 0, 8.5, dt);

  camera.rotation.set(0, 0, 0);
  camera.rotateY(PLAYER.yaw + recoilYaw);
  camera.rotateX(PLAYER.pitch + recoilPitch);
  camera.rotateZ(camRoll + camShake * (Math.random() - 0.5) * 0.02);

  // fov: sprint widen, ads narrow
  const targetFov = 75 + vm.sprint * 6 - vm.ads * 17;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
    camera.updateProjectionMatrix();
  }

  return { moveAmount, sprinting, hspd };
}
let camBobT = 0;

/* ================================================================== */
/*  RELOAD SOUND CUES                                                 */
/* ================================================================== */
function reloadSounds() {
  if (!vm.reloading) return;
  const u = vm.reloadT / vm.reloadDur;
  if (reloadPhase === 0 && u > 0.22) { reloadPhase = 1; audio.magOut(); }
  if (reloadPhase === 1 && u > 0.70) { reloadPhase = 2; audio.magIn(); }
  if (reloadPhase === 2 && u > 0.84) {
    reloadPhase = 3; audio.boltRelease();
    const need = WEAPON.magSize - WEAPON.mag;
    const take = Math.min(need, WEAPON.reserve);
    WEAPON.mag += take; WEAPON.reserve -= take;
    updateAmmoHud();
  }
}

/* ================================================================== */
/*  MAIN LOOP                                                         */
/* ================================================================== */
let last = performance.now() / 1000;
let time = 0;
updateAmmoHud(); updateScoreHud();
setTimeout(() => loading.classList.add('hidden'), 400);

// debug hook (harmless in production; used by automated smoke tests)
window.__game = { get state() { return { started, paused, mag: WEAPON.mag, reserve: WEAPON.reserve, hp: PLAYER.hp, enemies: enemies.length, alive: enemies.filter(e => e.alive).length, wave, score, reloading: vm.reloading, pitch: PLAYER.pitch }; } };

function simulate(dt) {
  time += dt;
  const now = time;

  const mv = updatePlayer(dt, now);

  // firing logic
  if (!PLAYER.dead && mouseDown && now >= WEAPON.nextShot) {
    const mode = WEAPON.modes[WEAPON.mode];
    if (vm.sprint < 0.4) {
      if (mode === 'AUTO') fireWeapon(now);
      else if (mode === 'SEMI') { if (!WEAPON.semiLatch) { WEAPON.semiLatch = true; fireWeapon(now); } }
      else { // BURST
        if (WEAPON.burstLeft <= 0 && !WEAPON.semiLatch) { WEAPON.burstLeft = 3; WEAPON.semiLatch = true; }
        if (WEAPON.burstLeft > 0) fireWeapon(now);
      }
    }
  }
  if (!mouseDown) WEAPON.semiLatch = false;

  reloadSounds();

  vm.update(dt, {
    moveAmount: mv.moveAmount, sprinting: mv.sprinting, adsWanted: rmbDown,
    grounded: PLAYER.grounded, lookDelta, speed: mv.hspd, t: time,
  });
  lookDelta.x = 0; lookDelta.y = 0;

  // crosshair spread feedback
  const spreadPx = 3 + (mv.hspd * 1.5) + vm.recoil * 12 - vm.ads * 6;
  crosshair.style.setProperty('--spread', Math.max(0, spreadPx).toFixed(1) + 'px');
  crosshair.classList.toggle('ads', vm.ads > 0.75);

  // waves
  if (!PLAYER.dead) {
    let aliveCount = 0;
    for (const e of enemies) if (e.alive) aliveCount++;
    if (spawnQueue > 0) {
      spawnCd -= dt;
      if (spawnCd <= 0 && aliveCount < 9) {
        spawnEnemy(); spawnQueue--; spawnCd = 0.7 + Math.random() * 0.9;
      }
    } else if (aliveCount === 0) {
      waveTimer -= dt;
      if (waveTimer <= 0) { nextWave(); waveTimer = 6; }
    }
  }

  const camPos = camera.getWorldPosition(tmpV3);
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.update(dt, time, { position: camPos }, world, ctx);
    if (e.removeMe) { e.dispose(scene); enemies.splice(i, 1); }
  }

  fx.update(dt);
  world.update(dt, time, camPos);

  // HUD bars
  healthFill.style.width = Math.max(0, PLAYER.hp) + '%';
  healthFill.classList.toggle('low', PLAYER.hp < 35);
  staminaFill.style.width = PLAYER.stamina + '%';
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.style.opacity = 0; }

  hurtFlash = Math.max(0, hurtFlash - dt * 1.6);
  grade.uniforms.uTime.value = time;
  grade.uniforms.uHurt.value = hurtFlash * 0.55;
  grade.uniforms.uAds.value = vm.ads;
  bloom.strength = 0.42 + vm.recoil * 0.25;
}

// aim at the nearest living hostile and hold the trigger (smoke-test helper)
window.__aimAndFire = (seconds) => {
  const camPos = camera.getWorldPosition(new THREE.Vector3());
  let best = null, bd = Infinity;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = e.bodyWorld.distanceTo(camPos);
    if (d < bd) { bd = d; best = e; }
  }
  if (!best) return 'no target';
  const d = new THREE.Vector3().subVectors(best.bodyWorld, camPos);
  PLAYER.yaw = Math.atan2(-d.x, -d.z);
  PLAYER.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  mouseDown = true;
  window.__sim(seconds);
  mouseDown = false;
  return `target at ${bd.toFixed(1)}m`;
};

window.__setAds = (v) => { rmbDown = !!v; };

// deterministic stepping hook for automated smoke tests
window.__sim = (seconds, stepDt = 1 / 60) => {
  const n = Math.round(seconds / stepDt);
  for (let i = 0; i < n; i++) simulate(stepDt);
};

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - last);
  last = now;
  if (!paused) simulate(dt);
  composer.render();
}
frame();
