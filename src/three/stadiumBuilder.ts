import * as THREE from 'three';

export const PITCH_LENGTH = 104; // X: -52 to +52
export const PITCH_WIDTH = 68;   // Z: -34 to +34
export const GOAL_HALF_WIDTH = 4.8; // Wide enough for exciting arcade goals
export const GOAL_HEIGHT = 3.2;
export const GOAL_DEPTH = 2.6;

function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base deep grass
  const stripeCount = 16;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#185e2b' : '#1d6e33';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Subtle grass grain noise
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.fillRect(x, y, 3, 2);
  }

  // Crisp white pitch markings
  const padX = 80;
  const padY = 60;
  const w = canvas.width - padX * 2;
  const h = canvas.height - padY * 2;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 6;

  // Outer touchline & goal lines
  ctx.strokeRect(padX, padY, w, h);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + h);
  ctx.stroke();

  // Center circle & spot
  ctx.beginPath();
  ctx.arc(cx, cy, 125, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (18-yard)
  const boxW = 290;
  const boxH = 520;
  ctx.strokeRect(padX, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(padX + w - boxW, cy - boxH / 2, boxW, boxH);

  // 6-yard goal areas
  const smallW = 100;
  const smallH = 240;
  ctx.strokeRect(padX, cy - smallH / 2, smallW, smallH);
  ctx.strokeRect(padX + w - smallW, cy - smallH / 2, smallW, smallH);

  // Penalty spots
  ctx.beginPath();
  ctx.arc(padX + 195, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + w - 195, cy, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(padX + 195, cy, 125, -0.68, 0.68);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(padX + w - 195, cy, 125, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cornerR = 26;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + w, padY, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + w, padY + h, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + h, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(235, 242, 255, 0.72)';
  ctx.lineWidth = 4;

  const step = 24;
  for (let i = 0; i <= 128; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoalGroup(isRightGoal: boolean, netTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.65,
  });
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    roughness: 0.9,
    depthWrite: false,
  });

  const r = 0.14;
  const postGeo = new THREE.CylinderGeometry(r, r, GOAL_HEIGHT, 12);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(0, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(0, GOAL_HEIGHT / 2, GOAL_HALF_WIDTH);
  rightPost.castShadow = true;

  const crossbarGeo = new THREE.CylinderGeometry(r, r, GOAL_HALF_WIDTH * 2 + r * 2, 12);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, GOAL_HEIGHT, 0);
  crossbar.castShadow = true;

  const dir = isRightGoal ? 1 : -1;

  // Back frame stanchions
  const backPostGeo = new THREE.CylinderGeometry(r * 0.7, r * 0.7, GOAL_HEIGHT, 8);
  const backLeft = new THREE.Mesh(backPostGeo, postMat);
  backLeft.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);
  const backRight = new THREE.Mesh(backPostGeo, postMat);
  backRight.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT / 2, GOAL_HALF_WIDTH);

  const depthBarGeo = new THREE.CylinderGeometry(r * 0.7, r * 0.7, GOAL_DEPTH, 8);
  const topLeftBar = new THREE.Mesh(depthBarGeo, postMat);
  topLeftBar.rotation.z = Math.PI / 2;
  topLeftBar.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, -GOAL_HALF_WIDTH);

  const topRightBar = new THREE.Mesh(depthBarGeo, postMat);
  topRightBar.rotation.z = Math.PI / 2;
  topRightBar.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, GOAL_HALF_WIDTH);

  // Net planes
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_HALF_WIDTH * 2, GOAL_HEIGHT), netMat);
  backNet.rotation.y = Math.PI / 2;
  backNet.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT / 2, 0);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HALF_WIDTH * 2), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0);

  const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT);
  const sideLeft = new THREE.Mesh(sideNetGeo, netMat);
  sideLeft.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, -GOAL_HALF_WIDTH);

  const sideRight = new THREE.Mesh(sideNetGeo, netMat);
  sideRight.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, GOAL_HALF_WIDTH);

  group.add(
    leftPost,
    rightPost,
    crossbar,
    backLeft,
    backRight,
    topLeftBar,
    topRightBar,
    backNet,
    topNet,
    sideLeft,
    sideRight
  );

  return group;
}

export function createBallMesh(): THREE.Group {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0f172a';
  // Classic pentagon-inspired pattern bands
  for (let x = 16; x < 256; x += 48) {
    for (let y = 16; y < 128; y += 48) {
      ctx.beginPath();
      ctx.arc(x + (y % 96 === 16 ? 0 : 24), y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const ballTex = new THREE.CanvasTexture(canvas);
  ballTex.colorSpace = THREE.SRGBColorSpace;

  const ballGeo = new THREE.SphereGeometry(0.45, 20, 20);
  const ballMat = new THREE.MeshStandardMaterial({
    map: ballTex,
    roughness: 0.35,
    metalness: 0.1,
  });
  const sphere = new THREE.Mesh(ballGeo, ballMat);
  sphere.castShadow = true;
  sphere.position.y = 0.45;
  group.add(sphere);

  // Ground contact shadow under ball
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  return group;
}

export interface StadiumBuildResult {
  group: THREE.Group;
  dispose: () => void;
}

export function buildStadium(renderer: THREE.WebGLRenderer): StadiumBuildResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Outer stadium floor / dark apron extending far outward (natural perimeter + fog)
  const apronGeo = new THREE.PlaneGeometry(260, 200);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x0b1523,
    roughness: 0.9,
    metalness: 0.05,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // Inner turf surround
  const turfGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 14, PITCH_WIDTH + 12);
  const turfMat = new THREE.MeshStandardMaterial({
    color: 0x103d22,
    roughness: 0.95,
    metalness: 0.0,
  });
  const turfSurround = new THREE.Mesh(turfGeo, turfMat);
  turfSurround.rotation.x = -Math.PI / 2;
  turfSurround.position.y = 0;
  turfSurround.receiveShadow = true;
  group.add(turfSurround);
  disposables.push(turfGeo, turfMat);

  // 2. Main striped 3D Grass Pitch (offset +0.02 on Y to prevent Z-fighting)
  const pitchTex = createPitchTexture(maxAniso);
  const pitchGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 6, PITCH_WIDTH + 4);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.85,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.02;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);
  disposables.push(pitchTex, pitchGeo, pitchMat);

  // 3. 3D Goals with nets at far left and far right
  const netTex = createNetTexture();
  disposables.push(netTex);

  const leftGoal = createGoalGroup(false, netTex);
  leftGoal.position.set(-PITCH_LENGTH / 2 + 1.2, 0, 0);
  group.add(leftGoal);

  const rightGoal = createGoalGroup(true, netTex);
  rightGoal.position.set(PITCH_LENGTH / 2 - 1.2, 0, 0);
  group.add(rightGoal);

  // 4. Perimeter LED Ad Boards around pitch
  const adBoardMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.5,
  });
  const adBoardAccentMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.5,
  });
  disposables.push(adBoardMat, adBoardAccentMat);

  const northBoardGeo = new THREE.BoxGeometry(PITCH_LENGTH + 4, 1.1, 0.4);
  const northBoard = new THREE.Mesh(northBoardGeo, adBoardMat);
  northBoard.position.set(0, 0.55, -PITCH_WIDTH / 2 - 3.5);
  group.add(northBoard);
  disposables.push(northBoardGeo);

  const eastBoardGeo = new THREE.BoxGeometry(0.4, 1.1, PITCH_WIDTH + 6);
  const westBoard = new THREE.Mesh(eastBoardGeo, adBoardAccentMat);
  westBoard.position.set(-PITCH_LENGTH / 2 - 4.5, 0.55, 0);
  const eastBoard = new THREE.Mesh(eastBoardGeo, adBoardAccentMat);
  eastBoard.position.set(PITCH_LENGTH / 2 + 4.5, 0.55, 0);
  group.add(westBoard, eastBoard);
  disposables.push(eastBoardGeo);

  // 5. Tiered Stadium Stands (North opposite camera, East & West behind goals, South low camera stand)
  const standConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.15,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.6,
  });
  disposables.push(standConcreteMat, roofMat);

  // North Grandstand (3 tiers)
  for (let t = 0; t < 3; t++) {
    const tierGeo = new THREE.BoxGeometry(PITCH_LENGTH + 18, 3.2, 5.5);
    const tierMesh = new THREE.Mesh(tierGeo, standConcreteMat);
    tierMesh.position.set(0, 1.6 + t * 3.0, -PITCH_WIDTH / 2 - 8 - t * 5.2);
    tierMesh.receiveShadow = true;
    group.add(tierMesh);
    disposables.push(tierGeo);
  }
  // North Roof Canopy
  const northRoofGeo = new THREE.BoxGeometry(PITCH_LENGTH + 22, 0.8, 18);
  const northRoof = new THREE.Mesh(northRoofGeo, roofMat);
  northRoof.position.set(0, 15.5, -PITCH_WIDTH / 2 - 15);
  northRoof.rotation.x = 0.12;
  group.add(northRoof);
  disposables.push(northRoofGeo);

  // West & East End Stands (2 tiers each)
  for (let t = 0; t < 2; t++) {
    const endGeo = new THREE.BoxGeometry(5.5, 3.4, PITCH_WIDTH + 14);
    const westTier = new THREE.Mesh(endGeo, standConcreteMat);
    westTier.position.set(-PITCH_LENGTH / 2 - 9 - t * 5.2, 1.7 + t * 3.2, 0);
    const eastTier = new THREE.Mesh(endGeo, standConcreteMat);
    eastTier.position.set(PITCH_LENGTH / 2 + 9 + t * 5.2, 1.7 + t * 3.2, 0);
    group.add(westTier, eastTier);
    disposables.push(endGeo);
  }

  // Instanced Stadium Spectators on North & End Stands
  const seatGeo = new THREE.BoxGeometry(0.7, 0.9, 0.7);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.1 });
  const totalSpectators = 720;
  const crowdMesh = new THREE.InstancedMesh(seatGeo, seatMat, totalSpectators);
  crowdMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xfbbf24, 0x06b6d4, 0xef4444, 0xe2e8f0, 0x3b82f6, 0x10b981];
  let idx = 0;

  // North crowd
  for (let t = 0; t < 3 && idx < totalSpectators; t++) {
    for (let x = -54; x <= 54 && idx < totalSpectators; x += 1.8) {
      for (let r = 0; r < 2 && idx < totalSpectators; r++) {
        dummy.position.set(
          x + (Math.random() - 0.5) * 0.3,
          3.4 + t * 3.0 + r * 0.4,
          -PITCH_WIDTH / 2 - 6.8 - t * 5.2 - r * 2.0
        );
        const s = 0.85 + Math.random() * 0.3;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(idx, dummy.matrix);
        color.setHex(palette[Math.floor(Math.random() * palette.length)]);
        crowdMesh.setColorAt(idx, color);
        idx++;
      }
    }
  }
  // West & East crowd
  for (let side of [-1, 1]) {
    for (let t = 0; t < 2 && idx < totalSpectators; t++) {
      for (let z = -34; z <= 34 && idx < totalSpectators; z += 2.0) {
        dummy.position.set(
          side * (PITCH_LENGTH / 2 + 7.5 + t * 5.2),
          3.6 + t * 3.2,
          z + (Math.random() - 0.5) * 0.3
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(idx, dummy.matrix);
        color.setHex(palette[Math.floor(Math.random() * palette.length)]);
        crowdMesh.setColorAt(idx, color);
        idx++;
      }
    }
  }
  crowdMesh.count = idx;
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);
  disposables.push(seatGeo, seatMat);

  // 6. Four Corner Stadium Floodlight Towers
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.8,
    roughness: 0.25,
  });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  disposables.push(poleMat, lampHeadMat);

  const poleGeo = new THREE.CylinderGeometry(0.5, 0.9, 32, 8);
  const headGeo = new THREE.BoxGeometry(6, 3.2, 1.2);
  disposables.push(poleGeo, headGeo);

  const corners: [number, number][] = [
    [-PITCH_LENGTH / 2 - 14, -PITCH_WIDTH / 2 - 14],
    [PITCH_LENGTH / 2 + 14, -PITCH_WIDTH / 2 - 14],
    [-PITCH_LENGTH / 2 - 14, PITCH_WIDTH / 2 + 10],
    [PITCH_LENGTH / 2 + 14, PITCH_WIDTH / 2 + 10],
  ];

  corners.forEach(([cx, cz]) => {
    const tower = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 16;
    const head = new THREE.Mesh(headGeo, lampHeadMat);
    head.position.y = 32;
    head.lookAt(0, 0, 0);
    tower.add(pole, head);
    tower.position.set(cx, 0, cz);
    tower.lookAt(0, 0, 0);
    group.add(tower);
  });

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
