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
  const S = 1.5; // 1.5x Stadium architecture scale

  // 1. Outer stadium floor / dark apron extending far outward (1.5x scale)
  const apronGeo = new THREE.PlaneGeometry(260 * S, 200 * S);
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

  // Inner turf surround (1.5x wider runoff margin around playable pitch)
  const turfGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 14 * S, PITCH_WIDTH + 12 * S);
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

  // Stadium concourse track ring framing the turf surround
  const trackGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 26 * S, PITCH_WIDTH + 22 * S);
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    roughness: 0.88,
    metalness: 0.08,
  });
  const trackFloor = new THREE.Mesh(trackGeo, trackMat);
  trackFloor.rotation.x = -Math.PI / 2;
  trackFloor.position.y = -0.01;
  trackFloor.receiveShadow = true;
  group.add(trackFloor);
  disposables.push(trackGeo, trackMat);

  // 2. Main striped 3D Grass Pitch (exact playable dimensions; offset +0.02 on Y to prevent Z-fighting)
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

  // 4. Perimeter LED Ad Boards around pitch (expanded 1.5x margin off touchlines/goal lines)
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

  const northBoardGeo = new THREE.BoxGeometry(PITCH_LENGTH + 4 * S, 1.35, 0.45);
  const northBoard = new THREE.Mesh(northBoardGeo, adBoardMat);
  northBoard.position.set(0, 0.675, -PITCH_WIDTH / 2 - 3.5 * S);
  group.add(northBoard);
  disposables.push(northBoardGeo);

  const eastBoardGeo = new THREE.BoxGeometry(0.45, 1.35, PITCH_WIDTH + 6 * S);
  const westBoard = new THREE.Mesh(eastBoardGeo, adBoardAccentMat);
  westBoard.position.set(-PITCH_LENGTH / 2 - 4.5 * S, 0.675, 0);
  const eastBoard = new THREE.Mesh(eastBoardGeo, adBoardAccentMat);
  eastBoard.position.set(PITCH_LENGTH / 2 + 4.5 * S, 0.675, 0);
  group.add(westBoard, eastBoard);
  disposables.push(eastBoardGeo);

  // 5. Monumental 1.5x Tiered Stadium Stands & Roof Canopies
  const standConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.15,
  });
  const standAccentWallMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.35,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.68,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.32,
    metalness: 0.82,
  });
  const fasciaGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.4,
  });
  disposables.push(standConcreteMat, standAccentWallMat, roofMat, trussMat, fasciaGlowMat);

  // North Grandstand (5 deep tiers + upper backing wall + roof canopy + trusses)
  const northStandWidth = PITCH_LENGTH + 30 * S;
  const northTierCount = 5;
  for (let t = 0; t < northTierCount; t++) {
    const tierGeo = new THREE.BoxGeometry(northStandWidth, 3.6, 5.8);
    const tierMesh = new THREE.Mesh(tierGeo, t % 2 === 0 ? standConcreteMat : standAccentWallMat);
    tierMesh.position.set(0, 1.8 + t * 3.4, -PITCH_WIDTH / 2 - 8.5 * S - t * 5.4);
    tierMesh.receiveShadow = true;
    group.add(tierMesh);
    disposables.push(tierGeo);
  }
  const northBackZ = -PITCH_WIDTH / 2 - 8.5 * S - (northTierCount - 1) * 5.4 - 3.2;
  const northBackWallGeo = new THREE.BoxGeometry(northStandWidth + 2, 24.5, 1.4);
  const northBackWall = new THREE.Mesh(northBackWallGeo, standAccentWallMat);
  northBackWall.position.set(0, 12.25, northBackZ);
  group.add(northBackWall);
  disposables.push(northBackWallGeo);

  // North Roof Canopy (1.5x higher & wider)
  const northRoofGeo = new THREE.BoxGeometry(northStandWidth + 8, 1.1, 18 * S);
  const northRoof = new THREE.Mesh(northRoofGeo, roofMat);
  northRoof.position.set(0, 15.5 * S, -PITCH_WIDTH / 2 - 15 * S);
  northRoof.rotation.x = 0.12;
  group.add(northRoof);
  disposables.push(northRoofGeo);

  const northFasciaGeo = new THREE.BoxGeometry(northStandWidth + 8, 0.45, 0.5);
  const northFascia = new THREE.Mesh(northFasciaGeo, fasciaGlowMat);
  northFascia.position.set(0, 15.5 * S - 1.5, -PITCH_WIDTH / 2 - 15 * S + 13.5);
  group.add(northFascia);
  disposables.push(northFasciaGeo);

  const trussGeo = new THREE.BoxGeometry(0.9, 1.3, 18 * S - 1);
  disposables.push(trussGeo);
  for (let rx = -northStandWidth / 2 + 8; rx <= northStandWidth / 2 - 8; rx += 18) {
    const truss = new THREE.Mesh(trussGeo, trussMat);
    truss.position.set(rx, 15.5 * S - 0.85, -PITCH_WIDTH / 2 - 15 * S);
    truss.rotation.x = 0.12;
    group.add(truss);
  }

  // West & East End Stands (4 deep tiers + end roofs + fascia)
  const endStandSpan = PITCH_WIDTH + 22 * S;
  const endTierCount = 4;
  for (let t = 0; t < endTierCount; t++) {
    const endGeo = new THREE.BoxGeometry(5.8, 3.6, endStandSpan);
    const mat = t % 2 === 0 ? standConcreteMat : standAccentWallMat;
    const westTier = new THREE.Mesh(endGeo, mat);
    westTier.position.set(-PITCH_LENGTH / 2 - 9 * S - t * 5.4, 1.8 + t * 3.3, 0);
    const eastTier = new THREE.Mesh(endGeo, mat);
    eastTier.position.set(PITCH_LENGTH / 2 + 9 * S + t * 5.4, 1.8 + t * 3.3, 0);
    group.add(westTier, eastTier);
    disposables.push(endGeo);
  }

  const endRoofGeo = new THREE.BoxGeometry(18 * S, 1.0, endStandSpan + 8);
  const westRoof = new THREE.Mesh(endRoofGeo, roofMat);
  westRoof.position.set(-PITCH_LENGTH / 2 - 16 * S, 13.2 * S, 0);
  westRoof.rotation.z = -0.12;
  const eastRoof = new THREE.Mesh(endRoofGeo, roofMat);
  eastRoof.position.set(PITCH_LENGTH / 2 + 16 * S, 13.2 * S, 0);
  eastRoof.rotation.z = 0.12;
  group.add(westRoof, eastRoof);
  disposables.push(endRoofGeo);

  // North-West & North-East Corner Bowl Connectors (fills arena silhouette seamlessly)
  const cornerStandGeo = new THREE.BoxGeometry(22 * S, 16, 22 * S);
  const nwCorner = new THREE.Mesh(cornerStandGeo, standConcreteMat);
  nwCorner.position.set(-PITCH_LENGTH / 2 - 14 * S, 8, -PITCH_WIDTH / 2 - 14 * S);
  nwCorner.rotation.y = Math.PI / 4;
  const neCorner = new THREE.Mesh(cornerStandGeo, standConcreteMat);
  neCorner.position.set(PITCH_LENGTH / 2 + 14 * S, 8, -PITCH_WIDTH / 2 - 14 * S);
  neCorner.rotation.y = -Math.PI / 4;
  group.add(nwCorner, neCorner);
  disposables.push(cornerStandGeo);

  // Far South Backdrop Stand (placed safely at z = +60 well behind max camera Z = 46)
  const southStandGeo = new THREE.BoxGeometry(northStandWidth, 9.0, 12);
  const southStand = new THREE.Mesh(southStandGeo, standConcreteMat);
  southStand.position.set(0, 4.5, PITCH_WIDTH / 2 + 28);
  group.add(southStand);
  disposables.push(southStandGeo);

  // Instanced Stadium Spectators on North & End Stands (1,800 fans for 1.5x bowl)
  const seatGeo = new THREE.BoxGeometry(0.75, 0.95, 0.75);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.1 });
  const totalSpectators = 1800;
  const crowdMesh = new THREE.InstancedMesh(seatGeo, seatMat, totalSpectators);
  crowdMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xfbbf24, 0x06b6d4, 0xef4444, 0xe2e8f0, 0x3b82f6, 0x10b981];
  let idx = 0;

  // North crowd (5 tiers)
  for (let t = 0; t < northTierCount && idx < totalSpectators; t++) {
    for (let x = -northStandWidth / 2 + 3; x <= northStandWidth / 2 - 3 && idx < totalSpectators; x += 2.1) {
      for (let r = 0; r < 2 && idx < totalSpectators; r++) {
        dummy.position.set(
          x + (Math.random() - 0.5) * 0.35,
          3.8 + t * 3.4 + r * 0.42,
          -PITCH_WIDTH / 2 - 8.5 * S + 1.4 - t * 5.4 - r * 2.1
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
  // West & East crowd (4 tiers)
  for (const side of [-1, 1]) {
    for (let t = 0; t < endTierCount && idx < totalSpectators; t++) {
      for (let z = -endStandSpan / 2 + 3; z <= endStandSpan / 2 - 3 && idx < totalSpectators; z += 2.1) {
        dummy.position.set(
          side * (PITCH_LENGTH / 2 + 9 * S - 1.2 + t * 5.4),
          3.8 + t * 3.3,
          z + (Math.random() - 0.5) * 0.35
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
  crowdMesh.count = idx;
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);
  disposables.push(seatGeo, seatMat);

  // 6. Four Corner Stadium Floodlight Towers (1.5x scale: 48m tall, wider corner placement)
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.8,
    roughness: 0.25,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.25,
    roughness: 0.8,
  });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  disposables.push(poleMat, plinthMat, lampHeadMat);

  const plinthGeo = new THREE.BoxGeometry(3.2, 2.4, 3.2);
  const poleHeight = 32 * S; // 48
  const poleGeo = new THREE.CylinderGeometry(0.5 * S, 0.9 * S, poleHeight, 10);
  const headGeo = new THREE.BoxGeometry(6 * S, 3.2 * S, 1.2 * S);
  disposables.push(plinthGeo, poleGeo, headGeo);

  const corners: [number, number][] = [
    [-PITCH_LENGTH / 2 - 14 * S, -PITCH_WIDTH / 2 - 14 * S],
    [PITCH_LENGTH / 2 + 14 * S, -PITCH_WIDTH / 2 - 14 * S],
    [-PITCH_LENGTH / 2 - 14 * S, PITCH_WIDTH / 2 + 11 * S],
    [PITCH_LENGTH / 2 + 14 * S, PITCH_WIDTH / 2 + 11 * S],
  ];

  corners.forEach(([cx, cz]) => {
    const tower = new THREE.Group();
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 1.2;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = poleHeight / 2;
    const head = new THREE.Mesh(headGeo, lampHeadMat);
    head.position.y = poleHeight;
    head.lookAt(0, 0, 0);
    tower.add(plinth, pole, head);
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
