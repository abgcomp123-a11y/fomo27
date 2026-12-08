import * as THREE from 'three';

export interface PlayerRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  selectionRing: THREE.Mesh;
  nameSprite: THREE.Sprite;
  runPhase: number;
  kickTimer: number;
  dispose: () => void;
}

function createNameTagTexture(
  name: string,
  ovr: number,
  isUser: boolean,
  isGK: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 288;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 288, 64);

  // Pill background
  ctx.fillStyle = isUser ? 'rgba(7, 11, 20, 0.88)' : 'rgba(30, 10, 14, 0.88)';
  ctx.strokeStyle = isGK ? (isUser ? '#22ff55' : '#ff6b00') : isUser ? '#fbbf24' : '#ef4444';
  ctx.lineWidth = 3;

  const r = 14;
  const x = 6;
  const y = 10;
  const w = 276;
  const h = 44;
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

  // OVR Badge
  ctx.fillStyle = isGK ? (isUser ? '#4ade80' : '#fb923c') : isUser ? '#fbbf24' : '#f87171';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(ovr), 18, 33);

  // Label (include explicit GK tag for goalkeepers)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  const label = isGK ? `GK ${name.slice(0, 10)}` : name.slice(0, 12);
  ctx.fillText(label, 68, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function updatePlayerRigNameTag(
  rig: PlayerRig,
  name: string,
  ovr: number,
  isUser: boolean,
  isGK: boolean
) {
  const mat = rig.nameSprite.material as THREE.SpriteMaterial;
  const oldMap = mat.map;
  const nextMap = createNameTagTexture(name, ovr, isUser, isGK);
  mat.map = nextMap;
  mat.needsUpdate = true;
  if (oldMap) {
    oldMap.dispose();
  }
}

export function createPlayerRig(
  name: string,
  ovr: number,
  isUser: boolean,
  isGK: boolean
): PlayerRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  // Team & Goalkeeper Kit Palette
  const jerseyColor = isGK
    ? isUser
      ? 0x22ff55 // Distinct Neon Green for User GK
      : 0xff6b00 // Distinct Neon Orange for Opponent GK
    : isUser
      ? 0x06b6d4 // Cyan for User outfield
      : 0xdc2626; // Red for Opponent outfield
  const shortsColor = isGK ? 0x090d16 : isUser ? 0x0f172a : 0xf8fafc;
  const trimColor = isGK ? 0xffffff : isUser ? 0xfbbf24 : 0x991b1b;
  const skinColor = 0xd99b72;
  const hairColor = 0x1e1b18;
  const cleatColor = isGK ? (isUser ? 0x22ff55 : 0xff6b00) : isUser ? 0xfbbf24 : 0x0f172a;

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: jerseyColor,
    emissive: isGK ? jerseyColor : 0x000000,
    emissiveIntensity: isGK ? 0.22 : 0,
    roughness: 0.65,
    metalness: 0.08,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: shortsColor,
    roughness: 0.8,
    metalness: 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.65,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.85,
    metalness: 0.05,
  });
  const cleatMat = new THREE.MeshStandardMaterial({
    color: cleatColor,
    roughness: 0.35,
    metalness: 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.45,
    metalness: 0.25,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: isUser ? 0x22ff55 : 0xff6b00,
    emissiveIntensity: 0.25,
    roughness: 0.38,
    metalness: 0.15,
  });
  disposables.push(jerseyMat, shortsMat, skinMat, hairMat, cleatMat, trimMat, gloveMat);

  // 1. Torso / Jersey (y = 1.05 to 1.72)
  const torsoGeo = new THREE.BoxGeometry(0.64, 0.68, 0.34);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.position.y = 1.38;
  torso.castShadow = true;
  bodyGroup.add(torso);
  disposables.push(torsoGeo);

  // Collar / Shoulder Trim accent
  const collarGeo = new THREE.BoxGeometry(0.68, 0.1, 0.36);
  const collar = new THREE.Mesh(collarGeo, trimMat);
  collar.position.y = 1.68;
  bodyGroup.add(collar);
  disposables.push(collarGeo);

  // 2. Pelvis / Shorts (y = 0.78 to 1.04)
  const shortsGeo = new THREE.BoxGeometry(0.58, 0.28, 0.32);
  const shorts = new THREE.Mesh(shortsGeo, shortsMat);
  shorts.position.y = 0.92;
  shorts.castShadow = true;
  bodyGroup.add(shorts);
  disposables.push(shortsGeo);

  // 3. Head + Hair Cap
  const headGeo = new THREE.SphereGeometry(0.22, 14, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 1.96;
  head.castShadow = true;
  bodyGroup.add(head);
  disposables.push(headGeo);

  const hairGeo = new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 1.98;
  bodyGroup.add(hair);
  disposables.push(hairGeo);

  // 4. Arms (pivoted at shoulders y = 1.64) + Padded GK Gloves if GK
  const sleeveGeo = new THREE.BoxGeometry(0.18, 0.24, 0.18);
  const forearmGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.38, 8);
  const gloveGeo = new THREE.BoxGeometry(0.16, 0.19, 0.2);
  disposables.push(sleeveGeo, forearmGeo, gloveGeo);

  const makeArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 1.64, 0);

    const sleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;

    // Long sleeves for Goalkeepers, bare forearms for outfield
    const forearm = new THREE.Mesh(forearmGeo, isGK ? jerseyMat : skinMat);
    forearm.position.y = -0.36;
    forearm.castShadow = true;

    pivot.add(sleeve, forearm);

    if (isGK) {
      const glove = new THREE.Mesh(gloveGeo, gloveMat);
      glove.position.set(0, -0.58, 0.02);
      glove.castShadow = true;
      pivot.add(glove);
    }

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  // 5. Legs (pivoted at hips y = 0.82)
  const thighGeo = new THREE.BoxGeometry(0.22, 0.34, 0.24);
  const calfGeo = new THREE.CylinderGeometry(0.085, 0.07, 0.42, 8);
  const cleatGeo = new THREE.BoxGeometry(0.18, 0.12, 0.32);
  disposables.push(thighGeo, calfGeo, cleatGeo);

  const makeLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.82, 0);

    const thigh = new THREE.Mesh(thighGeo, shortsMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;

    const sock = new THREE.Mesh(calfGeo, jerseyMat);
    sock.position.y = -0.5;
    sock.castShadow = true;

    const cleat = new THREE.Mesh(cleatGeo, cleatMat);
    cleat.position.set(0, -0.76, 0.06);
    cleat.castShadow = true;

    pivot.add(thigh, sock, cleat);
    bodyGroup.add(pivot);
    return pivot;
  };

  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  // 6. Contact Shadow Disc on pitch
  const shadowGeo = new THREE.CircleGeometry(0.6, 16);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);
  disposables.push(shadowGeo, shadowMat);

  // 7. Glowing 3D Selection Ring under active controlled player
  const ringGeo = new THREE.RingGeometry(0.75, 1.05, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.04;
  selectionRing.visible = false;
  group.add(selectionRing);
  disposables.push(ringGeo, ringMat);

  // 8. Floating Name + OVR Sprite Tag
  const tagTex = createNameTagTexture(name, ovr, isUser, isGK);
  const spriteMat = new THREE.SpriteMaterial({
    map: tagTex,
    transparent: true,
    depthTest: false,
  });
  const nameSprite = new THREE.Sprite(spriteMat);
  nameSprite.position.set(0, 2.8, 0);
  nameSprite.scale.set(3.5, 0.82, 1);
  nameSprite.renderOrder = 10;
  group.add(nameSprite);
  disposables.push(tagTex, spriteMat);

  return {
    group,
    bodyGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    selectionRing,
    nameSprite,
    runPhase: Math.random() * Math.PI * 2,
    kickTimer: 0,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface DivePose {
  active: boolean;
  progress: number; // 0 to 1
  dirZ: number;     // +1 or -1 sideways along goal line
  heightY: number;  // peak Y lift
}

export function animatePlayerRig(
  rig: PlayerRig,
  speed: number,
  facingAngle: number,
  dt: number,
  isControlled: boolean,
  isRoulette: boolean,
  dive?: DivePose
) {
  rig.selectionRing.visible = isControlled;
  if (isControlled) {
    rig.selectionRing.rotation.z += dt * 2.5;
  }

  // 3D Goalkeeper Full-Stretch Dive Pose
  if (dive && dive.active) {
    // Arc upward then land
    const arc = Math.sin(dive.progress * Math.PI);
    rig.bodyGroup.position.y = 0.55 + arc * dive.heightY;

    // Face forward across the pitch, then roll 90 degrees parallel to the grass along Z!
    let diff = facingAngle - rig.bodyGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.bodyGroup.rotation.y += diff * Math.min(1, dt * 16);

    // Body tilts 90 deg sideways (local Z axis when facing along ±X)
    const sign = Math.sin(facingAngle) >= 0 ? dive.dirZ : -dive.dirZ;
    const tilt = Math.sin(Math.min(1, dive.progress * 1.6) * (Math.PI / 2)) * (Math.PI / 2) * sign;
    rig.bodyGroup.rotation.z = tilt;
    rig.bodyGroup.rotation.x = 0;

    // Stretch both arms straight overhead toward the ball!
    rig.leftArmPivot.rotation.x = -Math.PI * 0.94;
    rig.rightArmPivot.rotation.x = -Math.PI * 0.94;
    rig.leftArmPivot.rotation.z = 0.18;
    rig.rightArmPivot.rotation.z = -0.18;

    // Extend legs straight out behind
    rig.leftLegPivot.rotation.x = 0.18;
    rig.rightLegPivot.rotation.x = -0.12;
    return;
  }

  // Reset dive roll smoothly when standing back up
  rig.bodyGroup.rotation.z *= Math.max(0, 1 - dt * 12);
  rig.leftArmPivot.rotation.z *= Math.max(0, 1 - dt * 12);
  rig.rightArmPivot.rotation.z *= Math.max(0, 1 - dt * 12);

  // Smoothly turn body toward facing direction
  if (isRoulette) {
    rig.bodyGroup.rotation.y += dt * 16;
  } else {
    let diff = facingAngle - rig.bodyGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.bodyGroup.rotation.y += diff * Math.min(1, dt * 12);
  }

  if (rig.kickTimer > 0) {
    rig.kickTimer = Math.max(0, rig.kickTimer - dt);
    const kickSwing = Math.sin((rig.kickTimer / 0.25) * Math.PI) * 1.15;
    rig.rightLegPivot.rotation.x = -kickSwing;
    rig.leftLegPivot.rotation.x = 0.25;
    rig.leftArmPivot.rotation.x = -0.6;
    rig.rightArmPivot.rotation.x = 0.5;
    return;
  }

  if (speed > 0.4) {
    rig.runPhase += dt * (4.5 + speed * 0.75);
    const swing = Math.sin(rig.runPhase) * Math.min(0.95, 0.35 + speed * 0.045);
    rig.leftLegPivot.rotation.x = swing;
    rig.rightLegPivot.rotation.x = -swing;
    rig.leftArmPivot.rotation.x = -swing * 0.85;
    rig.rightArmPivot.rotation.x = swing * 0.85;
    rig.bodyGroup.position.y = Math.abs(Math.cos(rig.runPhase)) * 0.1;
    rig.bodyGroup.rotation.x = Math.min(0.18, speed * 0.012);
  } else {
    const settle = Math.min(1, dt * 10);
    rig.leftLegPivot.rotation.x *= 1 - settle;
    rig.rightLegPivot.rotation.x *= 1 - settle;
    rig.leftArmPivot.rotation.x *= 1 - settle;
    rig.rightArmPivot.rotation.x *= 1 - settle;
    rig.bodyGroup.position.y *= 1 - settle;
    rig.bodyGroup.rotation.x *= 1 - settle;
  }
}
