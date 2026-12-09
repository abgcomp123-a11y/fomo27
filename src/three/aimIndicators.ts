import * as THREE from 'three';

export type AimMode = 'idle' | 'pass' | 'through' | 'shoot';

export interface AimArrowHandle {
  group: THREE.Group;
  update: (visible: boolean, x: number, z: number, angle: number, charge: number, mode: AimMode) => void;
  dispose: () => void;
}

export interface TargetRingHandle {
  group: THREE.Group;
  update: (visible: boolean, x: number, z: number, isCharging: boolean, dt: number) => void;
  dispose: () => void;
}

// Pre-allocated colors (zero GC inside animation loop)
const _idleColor = new THREE.Color(0xe0f2fe);
const _passColor = new THREE.Color(0x22d3ee);
const _throughColor = new THREE.Color(0x3b82f6);
const _goldColor = new THREE.Color(0xfbbf24);
const _redColor = new THREE.Color(0xef4444);
const _activeColor = new THREE.Color();

export function createAimChevronArrow(): AimArrowHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const mainMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(mainMat, coreMat);

  // Shaft geometry pivoted at z = 0 extending along +Z (from 0 to 1) so scaling Z stretches cleanly forward
  const shaftGeo = new THREE.PlaneGeometry(0.42, 1.0);
  shaftGeo.rotateX(-Math.PI / 2);
  shaftGeo.translate(0, 0, 0.5);
  const shaftMesh = new THREE.Mesh(shaftGeo, mainMat);
  shaftMesh.position.set(0, 0, 1.2);
  shaftMesh.renderOrder = 6;
  group.add(shaftMesh);
  disposables.push(shaftGeo);

  // Inner bright shaft core
  const shaftCoreGeo = new THREE.PlaneGeometry(0.16, 1.0);
  shaftCoreGeo.rotateX(-Math.PI / 2);
  shaftCoreGeo.translate(0, 0.004, 0.5);
  const shaftCore = new THREE.Mesh(shaftCoreGeo, coreMat);
  shaftCore.position.set(0, 0, 1.2);
  shaftCore.renderOrder = 7;
  group.add(shaftCore);
  disposables.push(shaftCoreGeo);

  // Flat glowing Chevron Arrowhead pointing along +Z
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, 0.92);       // Tip
  chevronShape.lineTo(0.82, -0.18);   // Right wing outer
  chevronShape.lineTo(0.44, -0.26);   // Right wing inner
  chevronShape.lineTo(0, 0.28);       // Inner notch
  chevronShape.lineTo(-0.44, -0.26);  // Left wing inner
  chevronShape.lineTo(-0.82, -0.18);  // Left wing outer
  chevronShape.closePath();

  const chevronGeo = new THREE.ShapeGeometry(chevronShape);
  // Rotate so shape +Y maps to +Z in world XZ plane:
  // rotateX(Math.PI / 2) turns (x, y, 0) -> (x, 0, y)
  chevronGeo.rotateX(Math.PI / 2);
  const chevronMesh = new THREE.Mesh(chevronGeo, mainMat);
  chevronMesh.renderOrder = 7;
  group.add(chevronMesh);
  disposables.push(chevronGeo);

  // Inner chevron highlight
  const innerChevronShape = new THREE.Shape();
  innerChevronShape.moveTo(0, 0.72);
  innerChevronShape.lineTo(0.52, -0.04);
  innerChevronShape.lineTo(0.28, -0.1);
  innerChevronShape.lineTo(0, 0.22);
  innerChevronShape.lineTo(-0.28, -0.1);
  innerChevronShape.lineTo(-0.52, -0.04);
  innerChevronShape.closePath();

  const innerChevronGeo = new THREE.ShapeGeometry(innerChevronShape);
  innerChevronGeo.rotateX(Math.PI / 2);
  const innerChevron = new THREE.Mesh(innerChevronGeo, coreMat);
  innerChevron.position.y = 0.005;
  innerChevron.renderOrder = 8;
  group.add(innerChevron);
  disposables.push(innerChevronGeo);

  group.position.y = 0.05;
  group.visible = false;

  const update = (
    visible: boolean,
    x: number,
    z: number,
    angle: number,
    charge: number,
    mode: AimMode
  ) => {
    group.visible = visible;
    if (!visible) return;

    group.position.set(x, 0.05, z);
    group.rotation.y = angle;

    const normCharge = THREE.MathUtils.clamp((charge - 0.3) / 0.7, 0, 1);
    let len = 1.45;
    let tipScale = 0.92;

    if (mode === 'pass') {
      _activeColor.copy(_passColor);
      len = THREE.MathUtils.lerp(1.75, 5.2, normCharge);
      tipScale = THREE.MathUtils.lerp(1.0, 1.25, normCharge);
      mainMat.opacity = 0.92;
      coreMat.opacity = 0.85;
    } else if (mode === 'through') {
      _activeColor.copy(_throughColor);
      len = THREE.MathUtils.lerp(2.0, 6.2, normCharge);
      tipScale = THREE.MathUtils.lerp(1.05, 1.32, normCharge);
      mainMat.opacity = 0.94;
      coreMat.opacity = 0.88;
    } else if (mode === 'shoot') {
      const shootNorm = THREE.MathUtils.clamp(charge, 0, 1);
      _activeColor.copy(_goldColor).lerp(_redColor, shootNorm);
      len = THREE.MathUtils.lerp(1.85, 5.8, shootNorm);
      tipScale = THREE.MathUtils.lerp(1.05, 1.35, shootNorm);
      mainMat.opacity = 0.95;
      coreMat.opacity = 0.9;
    } else {
      _activeColor.copy(_idleColor);
      len = 1.35;
      tipScale = 0.86;
      mainMat.opacity = 0.48;
      coreMat.opacity = 0.35;
    }

    mainMat.color.copy(_activeColor);
    shaftMesh.scale.set(1, 1, len);
    shaftCore.scale.set(1, 1, len);
    chevronMesh.position.set(0, 0, 1.2 + len);
    chevronMesh.scale.set(tipScale, 1, tipScale);
    innerChevron.position.set(0, 0.005, 1.2 + len);
    innerChevron.scale.set(tipScale, 1, tipScale);
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createTargetTeammateRing(): TargetRingHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(outerMat, innerMat);

  const outerRingGeo = new THREE.RingGeometry(0.92, 1.26, 32);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRing = new THREE.Mesh(outerRingGeo, outerMat);
  outerRing.renderOrder = 6;
  group.add(outerRing);
  disposables.push(outerRingGeo);

  const innerRingGeo = new THREE.RingGeometry(0.58, 0.76, 28);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRing = new THREE.Mesh(innerRingGeo, innerMat);
  innerRing.position.y = 0.003;
  innerRing.renderOrder = 7;
  group.add(innerRing);
  disposables.push(innerRingGeo);

  // 4 cardinal accent notches around ring
  const notchGeo = new THREE.PlaneGeometry(0.22, 0.36);
  notchGeo.rotateX(-Math.PI / 2);
  disposables.push(notchGeo);
  for (let i = 0; i < 4; i++) {
    const notch = new THREE.Mesh(notchGeo, innerMat);
    const a = (i * Math.PI) / 2;
    notch.position.set(Math.sin(a) * 1.18, 0.005, Math.cos(a) * 1.18);
    notch.rotation.y = a;
    notch.renderOrder = 8;
    group.add(notch);
  }

  group.position.y = 0.045;
  group.visible = false;

  const update = (visible: boolean, x: number, z: number, isCharging: boolean, dt: number) => {
    group.visible = visible;
    if (!visible) return;
    group.position.set(x, 0.045, z);
    group.rotation.y += dt * (isCharging ? 3.8 : 1.8);
    const s = isCharging ? 1.12 : 0.96;
    group.scale.set(s, 1, s);
    outerMat.opacity = isCharging ? 0.95 : 0.62;
    innerMat.opacity = isCharging ? 0.8 : 0.42;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface PressRingHandle {
  group: THREE.Group;
  update: (visible: boolean, x: number, z: number, elapsed: number) => void;
  dispose: () => void;
}

export function createPressRing(): PressRingHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x84cc16,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(outerMat, innerMat);

  const outerGeo = new THREE.RingGeometry(0.86, 1.16, 28);
  outerGeo.rotateX(-Math.PI / 2);
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  outerRing.renderOrder = 6;
  group.add(outerRing);
  disposables.push(outerGeo);

  const innerGeo = new THREE.RingGeometry(0.56, 0.72, 24);
  innerGeo.rotateX(-Math.PI / 2);
  const innerRing = new THREE.Mesh(innerGeo, innerMat);
  innerRing.position.y = 0.002;
  innerRing.renderOrder = 6;
  group.add(innerRing);
  disposables.push(innerGeo);

  group.position.y = 0.042;
  group.visible = false;

  const update = (visible: boolean, x: number, z: number, elapsed: number) => {
    group.visible = visible;
    if (!visible) return;
    group.position.set(x, 0.042, z);
    const pulse = 1 + Math.sin(elapsed * 9.5) * 0.08;
    group.scale.set(pulse, 1, pulse);
    group.rotation.y = elapsed * 2.4;
    outerMat.opacity = 0.62 + Math.sin(elapsed * 9.5) * 0.16;
    innerMat.opacity = 0.42 + Math.sin(elapsed * 9.5) * 0.14;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface RunArrowHandle {
  group: THREE.Group;
  update: (visible: boolean, x: number, z: number, angle: number, elapsed: number, phaseOffset?: number) => void;
  dispose: () => void;
}

export function createRunArrow(): RunArrowHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0x86efac,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(arrowMat, pulseMat);

  // Subtle under-boot arc ring
  const arcGeo = new THREE.RingGeometry(0.68, 0.88, 24);
  arcGeo.rotateX(-Math.PI / 2);
  const arcMesh = new THREE.Mesh(arcGeo, pulseMat);
  arcMesh.renderOrder = 6;
  group.add(arcMesh);
  disposables.push(arcGeo);

  // Forward green chevron pointing along +Z
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, 0.72);
  chevronShape.lineTo(0.55, -0.08);
  chevronShape.lineTo(0.28, -0.14);
  chevronShape.lineTo(0, 0.24);
  chevronShape.lineTo(-0.28, -0.14);
  chevronShape.lineTo(-0.55, -0.08);
  chevronShape.closePath();

  const chevronGeo = new THREE.ShapeGeometry(chevronShape);
  chevronGeo.rotateX(Math.PI / 2);
  const chevron = new THREE.Mesh(chevronGeo, arrowMat);
  chevron.position.set(0, 0.004, 1.25);
  chevron.renderOrder = 7;
  group.add(chevron);
  disposables.push(chevronGeo);

  group.position.y = 0.044;
  group.visible = false;

  const update = (
    visible: boolean,
    x: number,
    z: number,
    angle: number,
    elapsed: number,
    phaseOffset = 0
  ) => {
    group.visible = visible;
    if (!visible) return;
    group.position.set(x, 0.044, z);
    group.rotation.y = angle;
    const wave = Math.sin(elapsed * 7.5 + phaseOffset);
    const scale = 0.96 + wave * 0.08;
    arcMesh.scale.set(scale, 1, scale);
    chevron.position.z = 1.2 + wave * 0.22;
    arrowMat.opacity = 0.65 + wave * 0.2;
    pulseMat.opacity = 0.4 + wave * 0.18;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

