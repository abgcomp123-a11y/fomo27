import * as THREE from 'three';

export interface PlayStyleBurstHandle {
  group: THREE.Group;
  trigger: (x: number, z: number, isGold?: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createTricksterFlairBurst(): PlayStyleBurstHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particleMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(ringMat, innerRingMat, particleMat);

  const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.06;
  group.add(ringMesh);

  const innerGeo = new THREE.RingGeometry(0.25, 0.42, 24);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMesh = new THREE.Mesh(innerGeo, innerRingMat);
  innerMesh.position.y = 0.08;
  group.add(innerMesh);

  const PARTICLE_COUNT = 10;
  const pGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const particles: THREE.Mesh[] = [];
  const pAngles: number[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const pm = new THREE.Mesh(pGeo, particleMat);
    group.add(pm);
    particles.push(pm);
    pAngles.push((i / PARTICLE_COUNT) * Math.PI * 2);
  }
  disposables.push(ringGeo, innerGeo, pGeo);

  group.visible = false;
  let timer = 0;
  const DURATION = 0.46;

  const trigger = (x: number, z: number, isGold = false) => {
    timer = DURATION;
    group.position.set(x, 0, z);
    group.visible = true;
    ringMat.color.setHex(isGold ? 0xfbbf24 : 0xc084fc);
    innerRingMat.color.setHex(0x22d3ee);
    particleMat.color.setHex(isGold ? 0x38bdf8 : 0xe879f9);
  };

  const update = (dt: number) => {
    if (timer <= 0) {
      group.visible = false;
      return;
    }
    timer = Math.max(0, timer - dt);
    const prog = 1 - timer / DURATION;
    const ease = 1 - Math.pow(1 - prog, 2.2);
    const fade = Math.max(0, 1 - prog);

    const outerScale = 0.8 + ease * 2.8;
    ringMesh.scale.set(outerScale, 1, outerScale);
    ringMat.opacity = 0.9 * fade;

    const innerScale = 0.6 + ease * 2.1;
    innerMesh.scale.set(innerScale, 1, innerScale);
    innerRingMat.opacity = 0.85 * fade;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const a = pAngles[i] + prog * 1.4;
      const r = 0.4 + ease * 2.15;
      const py = 0.2 + Math.sin(prog * Math.PI) * 0.65;
      particles[i].position.set(Math.sin(a) * r, py, Math.cos(a) * r);
      particles[i].scale.setScalar(Math.max(0.25, 1.15 - prog * 0.85));
    }
    particleMat.opacity = 0.92 * fade;

    if (timer <= 0) {
      group.visible = false;
    }
  };

  return {
    group,
    trigger,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function createBruiserShockwave(): PlayStyleBurstHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(waveMat, coreMat);

  const waveGeo = new THREE.RingGeometry(0.55, 0.95, 28);
  waveGeo.rotateX(-Math.PI / 2);
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.position.y = 0.07;
  group.add(waveMesh);

  const coreGeo = new THREE.RingGeometry(0.32, 0.54, 24);
  coreGeo.rotateX(-Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.y = 0.08;
  group.add(coreMesh);

  disposables.push(waveGeo, coreGeo);
  group.visible = false;

  let timer = 0;
  const DURATION = 0.42;

  const trigger = (x: number, z: number, isGold = false) => {
    timer = DURATION;
    group.position.set(x, 0, z);
    group.visible = true;
    waveMat.color.setHex(isGold ? 0xef4444 : 0xf97316);
    coreMat.color.setHex(0xfef08a);
  };

  const update = (dt: number) => {
    if (timer <= 0) {
      group.visible = false;
      return;
    }
    timer = Math.max(0, timer - dt);
    const prog = 1 - timer / DURATION;
    const ease = 1 - Math.pow(1 - prog, 2);
    const fade = Math.max(0, 1 - prog);

    const s1 = 0.7 + ease * 3.1;
    waveMesh.scale.set(s1, 1, s1);
    waveMat.opacity = 0.92 * fade;

    const s2 = 0.5 + ease * 2.2;
    coreMesh.scale.set(s2, 1, s2);
    coreMat.opacity = 0.78 * fade;

    if (timer <= 0) {
      group.visible = false;
    }
  };

  return {
    group,
    trigger,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export interface SpeedLinesHandle {
  group: THREE.Group;
  update: (active: boolean, x: number, z: number, facing: number, elapsed: number, isGold?: boolean) => void;
  dispose: () => void;
}

export function createSpeedLinesEffect(): SpeedLinesHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(mat);

  const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 0.95);
  disposables.push(streakGeo);

  const COUNT = 7;
  const streaks: THREE.Mesh[] = [];
  const offsets: Array<{ side: number; height: number; back: number }> = [
    { side: -0.48, height: 0.45, back: 0.95 },
    { side: 0.48, height: 0.55, back: 1.05 },
    { side: -0.32, height: 1.15, back: 1.25 },
    { side: 0.34, height: 1.22, back: 1.32 },
    { side: 0, height: 0.88, back: 1.45 },
    { side: -0.58, height: 0.9, back: 1.55 },
    { side: 0.58, height: 0.85, back: 1.62 },
  ];

  for (let i = 0; i < COUNT; i++) {
    const m = new THREE.Mesh(streakGeo, mat);
    group.add(m);
    streaks.push(m);
  }
  group.visible = false;

  const update = (
    active: boolean,
    x: number,
    z: number,
    facing: number,
    elapsed: number,
    isGold = false
  ) => {
    group.visible = active;
    if (!active) return;
    group.position.set(x, 0, z);
    group.rotation.y = facing;
    mat.color.setHex(isGold ? 0xfacc15 : 0x38bdf8);
    mat.opacity = 0.58 + Math.sin(elapsed * 22) * 0.2;
    for (let i = 0; i < COUNT; i++) {
      const o = offsets[i];
      const cycle = ((elapsed * 5.2 + i * 0.27) % 1);
      streaks[i].position.set(o.side, o.height, -(o.back + cycle * 1.15));
      streaks[i].scale.set(1, 1, 0.65 + (1 - cycle) * 0.75);
    }
  };

  return {
    group,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export type PlayStyleCalloutKey =
  | 'trickster_silver'
  | 'trickster_gold'
  | 'power_shot'
  | 'finesse_expert'
  | 'rapid'
  | 'anticipate'
  | 'bruiser'
  | 'incisive';

export interface PlayStyleCalloutPoolHandle {
  group: THREE.Group;
  trigger: (key: PlayStyleCalloutKey, x: number, z: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function buildCalloutTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 68);

  // Clean high-contrast callout pill
  ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;

  const r = 14;
  const x = 10;
  const y = 10;
  const w = 300;
  const h = 48;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = 'bold 23px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 160, 35);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlayStyleCalloutPool(): PlayStyleCalloutPoolHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const textures: Record<PlayStyleCalloutKey, THREE.CanvasTexture> = {
    trickster_silver: buildCalloutTexture('✨ TRICKSTER', '#e879f9'),
    trickster_gold: buildCalloutTexture('✨ TRICKSTER+', '#fbbf24'),
    power_shot: buildCalloutTexture('🔥 POWER SHOT', '#fb923c'),
    finesse_expert: buildCalloutTexture('🌀 FINESSE EXPERT', '#a78bfa'),
    rapid: buildCalloutTexture('⚡ RAPID', '#38bdf8'),
    anticipate: buildCalloutTexture('🛡️ ANTICIPATE', '#4ade80'),
    bruiser: buildCalloutTexture('💥 BRUISER', '#f97316'),
    incisive: buildCalloutTexture('🎯 INCISIVE PASS', '#22d3ee'),
  };

  Object.values(textures).forEach((tex) => disposables.push(tex));

  const POOL_SIZE = 4;
  const slots: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    timer: number;
    duration: number;
    baseX: number;
    baseZ: number;
  }> = [];

  for (let i = 0; i < POOL_SIZE; i++) {
    const mat = new THREE.SpriteMaterial({
      map: textures.trickster_silver,
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.8, 0.84, 1);
    sprite.renderOrder = 14;
    sprite.visible = false;
    group.add(sprite);
    disposables.push(mat);
    slots.push({
      sprite,
      mat,
      timer: 0,
      duration: 0.95,
      baseX: 0,
      baseZ: 0,
    });
  }

  let nextSlot = 0;

  const trigger = (key: PlayStyleCalloutKey, x: number, z: number) => {
    let slot = slots.find((s) => s.timer <= 0);
    if (!slot) {
      slot = slots[nextSlot % POOL_SIZE];
      nextSlot += 1;
    }
    slot.mat.map = textures[key];
    slot.mat.opacity = 1;
    slot.mat.needsUpdate = true;
    slot.timer = slot.duration;
    slot.baseX = x;
    slot.baseZ = z;
    slot.sprite.position.set(x, 3.55, z);
    slot.sprite.visible = true;
  };

  const update = (dt: number) => {
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = slots[i];
      if (s.timer <= 0) {
        s.sprite.visible = false;
        continue;
      }
      s.timer = Math.max(0, s.timer - dt);
      const prog = 1 - s.timer / s.duration;
      s.sprite.position.set(s.baseX, 3.55 + prog * 0.85, s.baseZ);
      s.mat.opacity = prog < 0.65 ? 1 : Math.max(0, 1 - (prog - 0.65) / 0.35);
      if (s.timer <= 0) {
        s.sprite.visible = false;
      }
    }
  };

  return {
    group,
    trigger,
    update,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
