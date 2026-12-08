import * as THREE from 'three'; // 匯入 Three.js 完整模組

// 建立程序化草地頂面貼圖（多層次自然草綠漸層與細微草葉雜點）
function createGrassTopTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 175);
  grad.addColorStop(0, '#78C850');
  grad.addColorStop(0.7, '#5DAE3B');
  grad.addColorStop(1, '#48912D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const grassTones = ['#8AD862', '#64B842', '#4D9630', '#9BE573'];
  for (let i = 0; i < 420; i++) {
    const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 256;
    const y = ((Math.sin(i * 78.233) * 29471.132) % 1 + 1) % 1 * 256;
    ctx.fillStyle = grassTones[i % grassTones.length];
    ctx.fillRect(x, y, 3, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// 建立程序化泥土側面貼圖（分層土壤色帶與碎石顆粒）
function createSoilSideTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#8D5B3C');
  grad.addColorStop(0.45, '#74472C');
  grad.addColorStop(1, '#58331E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(42, 22, 10, 0.25)';
  for (let row = 0; row < 5; row++) {
    const baseY = 36 + row * 48;
    ctx.fillRect(0, baseY, 256, 6);
  }

  const pebbleColors = ['#A47148', '#5C3A21', '#B08968', '#4A2C18'];
  for (let i = 0; i < 260; i++) {
    const x = ((Math.sin(i * 45.123) * 19283.43) % 1 + 1) % 1 * 250;
    const y = ((Math.sin(i * 91.771) * 51823.19) % 1 + 1) % 1 * 250;
    const size = 2 + (i % 4);
    ctx.fillStyle = pebbleColors[i % pebbleColors.length];
    ctx.fillRect(x, y, size, size * 0.8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// 建立低多邊形小草叢點綴
function createGrassTuft() {
  const tuft = new THREE.Group();
  const bladeColors = [0x6BCB3D, 0x55B02E, 0x82DE54];

  for (let i = 0; i < 4; i++) {
    const h = 0.16 + (i % 3) * 0.05;
    const geo = new THREE.ConeGeometry(0.045, h, 4);
    const mat = new THREE.MeshStandardMaterial({
      color: bladeColors[i % bladeColors.length],
      roughness: 0.75,
      flatShading: true
    });
    const blade = new THREE.Mesh(geo, mat);
    const angle = (i / 4) * Math.PI * 2;
    blade.position.set(Math.cos(angle) * 0.05, h * 0.45, Math.sin(angle) * 0.05);
    blade.rotation.z = Math.cos(angle) * 0.25;
    blade.rotation.x = Math.sin(angle) * 0.25;
    blade.castShadow = true;
    tuft.add(blade);
  }

  return tuft;
}

// 建立低多邊形自然石塊點綴
function createAccentStone(scale = 1) {
  const geo = new THREE.DodecahedronGeometry(0.18 * scale, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x94A3B8,
    roughness: 0.85,
    flatShading: true
  });
  const stone = new THREE.Mesh(geo, mat);
  stone.scale.set(1.2, 0.75, 1.0);
  stone.position.y = 0.09 * scale;
  stone.castShadow = true;
  stone.receiveShadow = true;
  return stone;
}

// 建立低多邊形樹木
function createLowPolyTree(usePurple = false) {
  const tree = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.3, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7A4B2A, roughness: 0.88, flatShading: true });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const crownColors = usePurple
    ? [0x9B5DE5, 0x7B2CBF, 0xB57EDC]
    : [0x4CAF50, 0x388E3C, 0x66BB6A];

  const crownConfigs = [
    { radius: 0.72, detail: 0, x: 0, y: 1.55, z: 0, color: crownColors[0] },
    { radius: 0.50, detail: 0, x: 0.36, y: 1.32, z: 0.22, color: crownColors[1] },
    { radius: 0.38, detail: 0, x: -0.32, y: 1.25, z: -0.24, color: crownColors[2] }
  ];

  crownConfigs.forEach((cfg) => {
    const geo = new THREE.IcosahedronGeometry(cfg.radius, cfg.detail);
    const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.7, flatShading: true });
    const crown = new THREE.Mesh(geo, mat);
    crown.position.set(cfg.x, cfg.y, cfg.z);
    crown.castShadow = true;
    crown.receiveShadow = true;
    tree.add(crown);
  });

  return tree;
}

// 建立低多邊形長椅
function createLowPolyBench() {
  const bench = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xC68642, roughness: 0.75, flatShading: true });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2B303A, metalness: 0.25, roughness: 0.55, flatShading: true });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.55), woodMat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  seat.receiveShadow = true;
  bench.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.1), woodMat);
  backrest.position.set(0, 0.72, -0.22);
  backrest.rotation.x = -0.15;
  backrest.castShadow = true;
  backrest.receiveShadow = true;
  bench.add(backrest);

  [-0.6, 0.6].forEach((lx) => {
    const frontLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 6), legMat);
    frontLeg.position.set(lx, 0.225, 0.2);
    frontLeg.castShadow = true;
    bench.add(frontLeg);

    const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.88, 6), legMat);
    backLeg.position.set(lx, 0.44, -0.22);
    backLeg.castShadow = true;
    bench.add(backLeg);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.48), legMat);
    armrest.position.set(lx, 0.62, 0.0);
    armrest.castShadow = true;
    bench.add(armrest);
  });

  return bench;
}

// 建立低多邊形路燈
function createLowPolyStreetLamp() {
  const lamp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262D37, metalness: 0.45, roughness: 0.45, flatShading: true });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xFFF3B0,
    emissive: 0xFFD166,
    emissiveIntensity: 1.5,
    flatShading: true
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.2, 6), poleMat);
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 6), poleMat);
  pole.position.y = 1.25;
  pole.castShadow = true;
  pole.receiveShadow = true;
  lamp.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), poleMat);
  arm.position.set(0.22, 2.38, 0);
  arm.castShadow = true;
  lamp.add(arm);

  const shade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.24), poleMat);
  shade.position.set(0.45, 2.32, 0);
  shade.castShadow = true;
  lamp.add(shade);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bulbMat);
  bulb.position.set(0.45, 2.23, 0);
  lamp.add(bulb);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xFFE58F,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), haloMat);
  halo.position.copy(bulb.position);
  lamp.add(halo);

  return lamp;
}

// 建立連接橋
function createBridge(startPos, endPos, width = 1.6) {
  const bridgeGroup = new THREE.Group();

  const p1 = new THREE.Vector3(startPos.x, startPos.y, startPos.z);
  const p2 = new THREE.Vector3(endPos.x, endPos.y, endPos.z);
  const diff = new THREE.Vector3().subVectors(p2, p1);
  const length = diff.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const angleY = Math.atan2(diff.x, diff.z);

  const deckMat = new THREE.MeshStandardMaterial({ color: 0xA47148, roughness: 0.78, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6F4518, roughness: 0.72, flatShading: true });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xF4C430, roughness: 0.42, flatShading: true });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, length), deckMat);
  deck.position.y = -0.1;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  const railHeight = 0.65;
  const halfW = width * 0.5 - 0.08;

  [-halfW, halfW].forEach((sideX) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, length), trimMat);
    curb.position.set(sideX, 0.03, 0);
    curb.receiveShadow = true;
    bridgeGroup.add(curb);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, length), railMat);
    topRail.position.set(sideX, railHeight, 0);
    topRail.castShadow = true;
    bridgeGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, length), railMat);
    midRail.position.set(sideX, railHeight * 0.52, 0);
    midRail.castShadow = true;
    bridgeGroup.add(midRail);

    const postCount = Math.max(2, Math.floor(length / 1.1) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = postCount === 1 ? 0.5 : i / (postCount - 1);
      const zPos = -length * 0.5 + t * length;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, railHeight, 6), railMat);
      post.position.set(sideX, railHeight * 0.5, zPos);
      post.castShadow = true;
      post.receiveShadow = true;
      bridgeGroup.add(post);
    }
  });

  bridgeGroup.position.copy(mid);
  bridgeGroup.rotation.y = angleY;
  return bridgeGroup;
}

// 建立海面浮標
function createSeaBuoy(colorHex = 0xFF6B6B) {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xFFF8E7, roughness: 0.4, flatShading: true });

  const floatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.16, 8), baseMat);
  floatBase.position.y = 0.08;
  floatBase.castShadow = true;
  group.add(floatBase);

  const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 7), capMat);
  beacon.position.y = 0.28;
  beacon.castShadow = true;
  group.add(beacon);

  return group;
}

// 建立隨行小寵物
function createCompanionPet(petColor = 0xFF9F1C) {
  const petGroup = new THREE.Group();
  const petMat = new THREE.MeshStandardMaterial({ color: petColor, roughness: 0.65, flatShading: true });
  const earMat = new THREE.MeshStandardMaterial({ color: 0x5C4033, roughness: 0.8, flatShading: true });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.14, 4, 8), petMat);
  body.rotation.x = Math.PI * 0.5;
  body.position.set(0, 0.16, 0);
  body.castShadow = true;
  petGroup.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), petMat);
  head.position.set(0, 0.24, 0.14);
  head.castShadow = true;
  petGroup.add(head);

  [-0.07, 0.07].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.04), earMat);
    ear.position.set(ex, 0.34, 0.14);
    ear.castShadow = true;
    petGroup.add(ear);
  });

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.16, 5), earMat);
  tail.position.set(0, 0.24, -0.16);
  tail.rotation.x = -0.6;
  tail.castShadow = true;
  petGroup.add(tail);

  return { mesh: petGroup, tail };
}

// 建立人物角色
function createPedestrian(options) {
  const {
    isCyclist = false,
    shirtColor = 0xE63946,
    hairColor = 0x2B2D42,
    pantsColor = 0x1D3557,
    hasHat = false,
    hasBackpack = false,
    hasPet = false,
    waypoints = [],
    speed = 2.0,
    isPlayer = false
  } = options;

  const root = new THREE.Group();
  const worldGroup = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xF1C27D, roughness: 0.7, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.78, flatShading: true });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xFFB703, roughness: 0.55, flatShading: true });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x8D5524, roughness: 0.82, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2B2D42, roughness: 0.55, flatShading: true });
  const bikeAccentMat = new THREE.MeshStandardMaterial({ color: 0x00B4D8, roughness: 0.45, flatShading: true });

  const headRadius = 0.22;
  const headHeight = headRadius * 2;
  const bodyTotalHeight = headHeight * 1.5;
  const torsoRadius = 0.14;
  const torsoCylLen = Math.max(0.08, bodyTotalHeight - torsoRadius * 2);

  const limbRadius = 0.055;
  const armCylLen = 0.24;
  const legCylLen = 0.28;

  const bodyGroup = new THREE.Group();

  const legTotalLen = legCylLen + limbRadius * 2;
  const hipY = legTotalLen;
  const torsoCenterY = hipY + bodyTotalHeight * 0.5;
  const shoulderY = torsoCenterY + bodyTotalHeight * 0.34;
  const headCenterY = torsoCenterY + bodyTotalHeight * 0.5 + headRadius + 0.04;

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(torsoRadius, torsoCylLen, 4, 8), shirtMat);
  torso.position.y = torsoCenterY;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = headCenterY;

  const head = new THREE.Mesh(new THREE.SphereGeometry(headRadius, 12, 10), skinMat);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(headRadius * 1.04, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const backHair = new THREE.Mesh(
    new THREE.CapsuleGeometry(headRadius * 0.55, headRadius * 0.65, 4, 8),
    hairMat
  );
  backHair.position.set(0, -headRadius * 0.25, -headRadius * 0.62);
  backHair.castShadow = true;
  headGroup.add(backHair);

  const hatGroup = new THREE.Group();
  const hatCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(headRadius * 0.72, headRadius * 0.88, headRadius * 0.65, 10),
    hatMat
  );
  hatCrown.position.set(0, headRadius * 0.92, 0.02);
  hatCrown.castShadow = true;
  hatGroup.add(hatCrown);

  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(headRadius * 1.25, headRadius * 1.25, 0.04, 12),
    hatMat
  );
  hatBrim.position.set(0, headRadius * 0.65, 0.08);
  hatBrim.castShadow = true;
  hatGroup.add(hatBrim);
  hatGroup.visible = Boolean(hasHat);
  headGroup.add(hatGroup);

  bodyGroup.add(headGroup);

  const backpack = new THREE.Mesh(
    new THREE.CapsuleGeometry(torsoRadius * 0.78, torsoCylLen * 0.65, 4, 8),
    bagMat
  );
  backpack.position.set(0, torsoCenterY + 0.02, -(torsoRadius + torsoRadius * 0.65));
  backpack.castShadow = true;
  backpack.receiveShadow = true;
  backpack.visible = Boolean(hasBackpack);
  bodyGroup.add(backpack);

  const leftArmJoint = new THREE.Group();
  leftArmJoint.position.set(torsoRadius + limbRadius * 0.6, shoulderY, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(limbRadius, armCylLen, 4, 8), shirtMat);
  leftArmMesh.position.y = -(armCylLen * 0.5 + limbRadius * 0.5);
  leftArmMesh.castShadow = true;
  leftArmJoint.add(leftArmMesh);
  bodyGroup.add(leftArmJoint);

  const rightArmJoint = new THREE.Group();
  rightArmJoint.position.set(-(torsoRadius + limbRadius * 0.6), shoulderY, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(limbRadius, armCylLen, 4, 8), shirtMat);
  rightArmMesh.position.y = -(armCylLen * 0.5 + limbRadius * 0.5);
  rightArmMesh.castShadow = true;
  rightArmJoint.add(rightArmMesh);
  bodyGroup.add(rightArmJoint);

  const leftLegJoint = new THREE.Group();
  leftLegJoint.position.set(torsoRadius * 0.55, hipY, 0);
  const leftLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(limbRadius, legCylLen, 4, 8), pantsMat);
  leftLegMesh.position.y = -(legCylLen * 0.5 + limbRadius);
  leftLegMesh.castShadow = true;
  leftLegJoint.add(leftLegMesh);
  bodyGroup.add(leftLegJoint);

  const rightLegJoint = new THREE.Group();
  rightLegJoint.position.set(-(torsoRadius * 0.55), hipY, 0);
  const rightLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(limbRadius, legCylLen, 4, 8), pantsMat);
  rightLegMesh.position.y = -(legCylLen * 0.5 + limbRadius);
  rightLegMesh.castShadow = true;
  rightLegJoint.add(rightLegMesh);
  bodyGroup.add(rightLegJoint);

  const wheels = [];

  if (isCyclist) {
    const bikeGroup = new THREE.Group();
    [-0.48, 0.48].forEach((wz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), darkMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(0, 0.32, wz);
      wheel.castShadow = true;
      bikeGroup.add(wheel);
      wheels.push(wheel);
    });

    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.85), bikeAccentMat);
    frameBar.position.set(0, 0.52, 0);
    frameBar.rotation.x = 0.25;
    frameBar.castShadow = true;
    bikeGroup.add(frameBar);

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), darkMat);
    handlebar.position.set(0, 0.82, 0.36);
    handlebar.castShadow = true;
    bikeGroup.add(handlebar);

    root.add(bikeGroup);
    bodyGroup.position.set(0, 0.16, -0.06);
    bodyGroup.rotation.x = 0.24;
    leftArmJoint.rotation.x = -0.68;
    rightArmJoint.rotation.x = -0.68;
  }

  root.add(bodyGroup);
  worldGroup.add(root);

  const petObj = createCompanionPet(0xFF9F1C);
  petObj.mesh.visible = Boolean(hasPet);
  worldGroup.add(petObj.mesh);

  const points = waypoints.map((wp) => new THREE.Vector3(wp.x, wp.y || 0, wp.z));
  const startPos = points.length > 0 ? points[0] : new THREE.Vector3(0, 0, 0);
  root.position.copy(startPos);
  petObj.mesh.position.set(startPos.x - 0.55, 0, startPos.z - 0.55);

  let currentIndex = points.length > 1 ? 1 : 0;
  let directionSign = 1;
  let singleGoal = null;
  let isMovingActive = !isPlayer && points.length >= 2;

  function applyIdlePose(elapsed) {
    if (isCyclist) {
      leftArmJoint.rotation.x = -0.68;
      rightArmJoint.rotation.x = -0.68;
      leftLegJoint.rotation.x = 0;
      rightLegJoint.rotation.x = 0;
    } else {
      const idleSwing = Math.sin(elapsed * 2.5) * 0.04;
      leftLegJoint.rotation.x = 0;
      rightLegJoint.rotation.x = 0;
      leftArmJoint.rotation.x = idleSwing;
      rightArmJoint.rotation.x = -idleSwing;
    }
  }

  return {
    mesh: worldGroup,
    getPosition() {
      return root.position.clone();
    },
    setAppearance(cfg = {}) {
      if (cfg.shirtColor) shirtMat.color.set(cfg.shirtColor);
      if (cfg.hairColor) hairMat.color.set(cfg.hairColor);
      if (typeof cfg.hasHat === 'boolean') hatGroup.visible = cfg.hasHat;
      if (typeof cfg.hasBackpack === 'boolean') backpack.visible = cfg.hasBackpack;
      if (typeof cfg.hasPet === 'boolean') petObj.mesh.visible = cfg.hasPet;
    },
    walkTo(targetPos) {
      singleGoal = new THREE.Vector3(targetPos.x, targetPos.y || 0, targetPos.z);
      isMovingActive = true;
    },
    update(dt, elapsed) {
      const safeDt = Math.min(dt || 0.016, 0.1);
      let activeTarget = null;

      if (singleGoal) {
        activeTarget = singleGoal;
      } else if (points.length >= 2) {
        activeTarget = points[currentIndex];
      }

      let moved = false;

      if (activeTarget && isMovingActive) {
        const toTarget = new THREE.Vector3().subVectors(activeTarget, root.position);
        const dist = toTarget.length();

        if (dist > 0.06) {
          moved = true;
          const dir = toTarget.clone().normalize();
          const step = Math.min(dist, speed * safeDt);
          root.position.addScaledVector(dir, step);
          root.rotation.y = Math.atan2(dir.x, dir.z);

          if (isCyclist) {
            wheels.forEach((w) => {
              w.rotation.x += step * 2.8;
            });
            leftLegJoint.rotation.x = Math.sin(elapsed * 9) * 0.48;
            rightLegJoint.rotation.x = -Math.sin(elapsed * 9) * 0.48;
          } else {
            const swing = Math.sin(elapsed * 7) * 0.62;
            leftLegJoint.rotation.x = swing;
            rightLegJoint.rotation.x = -swing;
            leftArmJoint.rotation.x = -swing * 0.8;
            rightArmJoint.rotation.x = swing * 0.8;
          }
        } else {
          if (singleGoal) {
            singleGoal = null;
            isMovingActive = false;
          } else {
            if (currentIndex + directionSign >= points.length || currentIndex + directionSign < 0) {
              directionSign *= -1;
            }
            currentIndex += directionSign;
          }
        }
      }

      if (!moved) {
        applyIdlePose(elapsed);
      }

      if (petObj && petObj.mesh.visible) {
        const followOffset = new THREE.Vector3(-0.65, 0, -0.65).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          root.rotation.y
        );
        const desiredPetPos = root.position.clone().add(followOffset);
        petObj.mesh.position.lerp(desiredPetPos, Math.min(1, safeDt * 5));
        petObj.mesh.position.y = Math.abs(Math.sin(elapsed * 8)) * 0.08;
        petObj.mesh.lookAt(root.position.x, petObj.mesh.position.y, root.position.z);
        petObj.tail.rotation.z = Math.sin(elapsed * 14) * 0.4;
      }
    }
  };
}

// 建立地面集章圓圈 + 半透明光柱
function createStampCircle(radius = 1.15) {
  const group = new THREE.Group();

  const outerGeo = new THREE.RingGeometry(radius * 0.78, radius, 32);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xFF7B00,
    side: THREE.DoubleSide
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  outerRing.rotation.x = -Math.PI * 0.5;
  outerRing.position.y = 0.02;
  group.add(outerRing);

  const fillGeo = new THREE.CircleGeometry(radius * 0.76, 32);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xFF9E00,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide
  });
  const fillCircle = new THREE.Mesh(fillGeo, fillMat);
  fillCircle.rotation.x = -Math.PI * 0.5;
  fillCircle.position.y = 0.015;
  group.add(fillCircle);

  const beamGeo = new THREE.CylinderGeometry(radius * 0.42, radius * 0.65, 1.35, 20, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xFF9E00,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = 0.68;
  group.add(beam);

  return {
    mesh: group,
    setStamped(stamped) {
      if (stamped) {
        outerMat.color.setHex(0x22C55E);
        fillMat.color.setHex(0x4ADE80);
        fillMat.opacity = 0.44;
        beamMat.color.setHex(0x4ADE80);
        beamMat.opacity = 0.16;
      } else {
        outerMat.color.setHex(0xFF7B00);
        fillMat.color.setHex(0xFF9E00);
        fillMat.opacity = 0.34;
        beamMat.color.setHex(0xFF9E00);
        beamMat.opacity = 0.14;
      }
    },
    animate(elapsed, stamped) {
      const pulse = 1 + Math.sin(elapsed * 3.2) * (stamped ? 0.03 : 0.06);
      outerRing.scale.set(pulse, pulse, 1);
      beam.position.y = 0.68 + Math.sin(elapsed * 2.4) * 0.06;
    }
  };
}

// 主場景類別（具名匯出供 sketch.js 載入）
export class SceneManager {
  constructor(width, height, initialViewSize = 26) {
    this.viewSize = initialViewSize;
    this.targetCenter = new THREE.Vector3(0, 0.4, 0);

    this.azimuthAngle = Math.PI * 0.25;
    this.pitchDeg = 42;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xCFE9F7);
    this.scene.fog = new THREE.FogExp2(0xCFE9F7, 0.0085);

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 250);
    this.updateCameraPosition();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.raycaster = new THREE.Raycaster();
    this.activeInfo = null;
    this.completionMessage = '';

    this.setupLights();
    this.setupWater();
    this.setupPlatformsAndBridges();
    this.setupProps();
    this.setupStampPoints();
    this.setupPedestrians();

    this.clock = new THREE.Clock();
  }

  setPitchFromMouseY(mouseY, canvasHeight) {
    const safeHeight = Math.max(1, canvasHeight);
    const normalizedY = THREE.MathUtils.clamp(mouseY / safeHeight, 0, 1);
    this.pitchDeg = THREE.MathUtils.lerp(90, 15, normalizedY);
    this.updateCameraPosition();
  }

  rotateCameraByDelta(deltaX) {
    this.azimuthAngle -= deltaX * 0.008;
    this.updateCameraPosition();
  }

  updateCameraPosition() {
    const radius = Math.max(6, this.viewSize * 1.25);
    const pitchRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(this.pitchDeg, 15, 90));

    const horizDist = radius * Math.cos(pitchRad);
    const vertDist = radius * Math.sin(pitchRad);

    const camX = this.targetCenter.x + horizDist * Math.sin(this.azimuthAngle);
    const camY = this.targetCenter.y + vertDist;
    const camZ = this.targetCenter.z + horizDist * Math.cos(this.azimuthAngle);

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.targetCenter);
    this.camera.updateProjectionMatrix();
  }

  setViewSize(newSize) {
    this.viewSize = THREE.MathUtils.clamp(newSize, 8, 55);
    this.updateCameraPosition();
  }

  setupLights() {
    const hemiLight = new THREE.HemisphereLight(0xFFFFFF, 0x7FB3D5, 0.92);
    hemiLight.position.set(0, 25, 0);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xFFF8E7, 1.45);
    dirLight.position.set(16, 26, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 75;
    const d = 22;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xBAE6FD, 0.45);
    rimLight.position.set(-14, 12, -16);
    this.scene.add(rimLight);
  }

  setupWater() {
    const waterGeo = new THREE.PlaneGeometry(140, 140, 40, 40);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x7CC6FE,
      roughness: 0.22,
      metalness: 0.12,
      flatShading: true
    });
    this.water = new THREE.Mesh(waterGeo, waterMat);
    this.water.rotation.x = -Math.PI * 0.5;
    this.water.position.y = -0.78;
    this.water.receiveShadow = true;
    this.scene.add(this.water);

    const buoyDefs = [
      { x: -12.5, z: 0.0, color: 0xFF6B6B },
      { x: 12.5, z: 0.0, color: 0xFFB703 },
      { x: 0.0, z: -11.5, color: 0x38BDF8 },
      { x: 0.0, z: 11.5, color: 0x34D399 }
    ];

    this.buoys = buoyDefs.map((b) => {
      const mesh = createSeaBuoy(b.color);
      mesh.position.set(b.x, -0.78, b.z);
      this.scene.add(mesh);
      return { mesh, baseY: -0.78, phase: Math.random() * Math.PI * 2 };
    });
  }

  setupPlatformsAndBridges() {
    const grassTopTex = createGrassTopTexture();
    const soilSideTex = createSoilSideTexture();

    const grassTopMat = new THREE.MeshStandardMaterial({ map: grassTopTex, roughness: 0.85, flatShading: true });
    const grassRimMat = new THREE.MeshStandardMaterial({ color: 0x56A832, roughness: 0.82, flatShading: true });
    const soilSideMat = new THREE.MeshStandardMaterial({ map: soilSideTex, roughness: 0.9, flatShading: true });
    const rockBaseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, flatShading: true });

    const platformDefs = [
      { x: 0.0, z: 0.0, size: 5.8, height: 0.88 },
      { x: -7.5, z: -6.5, size: 5.2, height: 0.88 },
      { x: 7.5, z: -6.5, size: 5.2, height: 0.88 },
      { x: -7.5, z: 6.5, size: 5.2, height: 0.88 },
      { x: 7.5, z: 6.5, size: 5.2, height: 0.88 }
    ];

    this.platforms = [];

    platformDefs.forEach((def) => {
      const islandGroup = new THREE.Group();

      const grassThickness = 0.18;
      const grassGeo = new THREE.BoxGeometry(def.size + 0.14, grassThickness, def.size + 0.14);
      const grassMaterials = [grassRimMat, grassRimMat, grassTopMat, grassRimMat, grassRimMat, grassRimMat];
      const grassMesh = new THREE.Mesh(grassGeo, grassMaterials);
      grassMesh.position.set(def.x, -grassThickness * 0.5, def.z);
      grassMesh.castShadow = true;
      grassMesh.receiveShadow = true;
      islandGroup.add(grassMesh);

      const soilThickness = 0.52;
      const soilGeo = new THREE.BoxGeometry(def.size, soilThickness, def.size);
      const soilMesh = new THREE.Mesh(soilGeo, soilSideMat);
      soilMesh.position.set(def.x, -(grassThickness + soilThickness * 0.5), def.z);
      soilMesh.castShadow = true;
      soilMesh.receiveShadow = true;
      islandGroup.add(soilMesh);

      const rockThickness = 0.24;
      const rockGeo = new THREE.BoxGeometry(def.size - 0.36, rockThickness, def.size - 0.36);
      const rockMesh = new THREE.Mesh(rockGeo, rockBaseMat);
      rockMesh.position.set(def.x, -(grassThickness + soilThickness + rockThickness * 0.5), def.z);
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      islandGroup.add(rockMesh);

      this.scene.add(islandGroup);
      this.platforms.push(def);
    });

    const bridge1 = createBridge({ x: -2.2, y: 0, z: -1.9 }, { x: -5.4, y: 0, z: -4.7 }, 1.5);
    const bridge2 = createBridge({ x: 2.2, y: 0, z: -1.9 }, { x: 5.4, y: 0, z: -4.7 }, 1.5);
    const bridge3 = createBridge({ x: -2.2, y: 0, z: 1.9 }, { x: -5.4, y: 0, z: 4.7 }, 1.5);
    const bridge4 = createBridge({ x: 2.2, y: 0, z: 1.9 }, { x: 5.4, y: 0, z: 4.7 }, 1.5);
    const bridge5 = createBridge({ x: -7.5, y: 0, z: -3.9 }, { x: -7.5, y: 0, z: 3.9 }, 1.5);
    const bridge6 = createBridge({ x: 7.5, y: 0, z: -3.9 }, { x: 7.5, y: 0, z: 3.9 }, 1.5);

    this.scene.add(bridge1, bridge2, bridge3, bridge4, bridge5, bridge6);
  }

  setupProps() {
    const treeCenter = createLowPolyTree(true);
    treeCenter.position.set(0.0, 0, -2.1);
    this.scene.add(treeCenter);

    const benchCenter = createLowPolyBench();
    benchCenter.position.set(0.0, 0, 2.2);
    benchCenter.rotation.y = Math.PI;
    this.scene.add(benchCenter);

    const tree2 = createLowPolyTree(false);
    tree2.position.set(-9.1, 0, -8.0);
    this.scene.add(tree2);

    const lamp2 = createLowPolyStreetLamp();
    lamp2.position.set(-5.7, 0, -8.1);
    this.scene.add(lamp2);

    const tree3 = createLowPolyTree(true);
    tree3.position.set(9.1, 0, -8.0);
    this.scene.add(tree3);

    const bench3 = createLowPolyBench();
    bench3.position.set(6.0, 0, -8.2);
    this.scene.add(bench3);

    const tree4 = createLowPolyTree(false);
    tree4.position.set(-9.1, 0, 8.0);
    this.scene.add(tree4);

    const bench4 = createLowPolyBench();
    bench4.position.set(-6.0, 0, 8.2);
    bench4.rotation.y = Math.PI;
    this.scene.add(bench4);

    const tree5 = createLowPolyTree(false);
    tree5.position.set(9.0, 0, 8.0);
    this.scene.add(tree5);

    const lamp5 = createLowPolyStreetLamp();
    lamp5.position.set(5.9, 0, 7.9);
    this.scene.add(lamp5);

    const lampCenter = createLowPolyStreetLamp();
    lampCenter.position.set(-2.2, 0, 0.0);
    this.scene.add(lampCenter);

    const natureDetails = [
      { type: 'tuft', x: -0.7, z: -2.0 },
      { type: 'stone', x: 0.65, z: -2.15, scale: 0.9 },
      { type: 'tuft', x: 2.1, z: 0.3 },
      { type: 'tuft', x: -8.6, z: -7.6 },
      { type: 'stone', x: -9.3, z: -5.3, scale: 0.8 },
      { type: 'tuft', x: 8.6, z: -7.6 },
      { type: 'stone', x: 9.2, z: -5.2, scale: 1.0 },
      { type: 'tuft', x: -8.6, z: 7.7 },
      { type: 'tuft', x: 8.5, z: 7.6 },
      { type: 'stone', x: 9.3, z: 5.3, scale: 0.85 }
    ];

    natureDetails.forEach((item) => {
      const obj = item.type === 'tuft' ? createGrassTuft() : createAccentStone(item.scale || 1);
      obj.position.set(item.x, 0, item.z);
      this.scene.add(obj);
    });
  }

  setupStampPoints() {
    const defs = [
      { code: '01', name: '中央樞紐島', x: 0.6, z: 0.3, radius: 1.2, description: '五座島嶼交會的中央樞紐，連接四面八方的黃色欄杆橋樑。' },
      { code: '02', name: '青綠林蔭島', x: -7.2, z: -6.2, radius: 1.15, description: '左上方島嶼，擁有低多邊形綠樹與暖光路燈的靜謐角落。' },
      { code: '03', name: '紫晶觀景島', x: 7.2, z: -6.2, radius: 1.15, description: '右上方島嶼，紫色多面體樹冠與木製長椅適合眺望淡藍水面。' },
      { code: '04', name: '南岸休憩島', x: -7.2, z: 6.2, radius: 1.15, description: '左下方島嶼，也是自行車道南端起點，設有舒適休憩長椅。' },
      { code: '05', name: '東灣燈塔島', x: 7.2, z: 6.2, radius: 1.15, description: '右下方島嶼，路燈指引著往返海橋的行人與騎車旅人。' }
    ];

    this.stampPoints = defs.map((d) => {
      const circle = createStampCircle(d.radius);
      circle.mesh.position.set(d.x, 0, d.z);
      this.scene.add(circle.mesh);
      return { ...d, stamped: false, circle };
    });

    this.activeInfo = {
      code: '提示',
      name: '點擊上方白色膠囊標籤或點擊場景地面',
      description: '點擊集章點標籤或場景地面，角色就會走過去；走進圓圈即可蓋章並讓圓圈變綠！'
    };
  }

  setupPedestrians() {
    this.pedestrians = [];

    this.player = createPedestrian({
      isCyclist: false,
      shirtColor: 0x2563EB,
      hairColor: 0x1E293B,
      pantsColor: 0x0F172A,
      hasHat: true,
      hasBackpack: true,
      hasPet: true,
      waypoints: [{ x: 0.0, y: 0, z: 0.8 }],
      speed: 4.0,
      isPlayer: true
    });
    this.scene.add(this.player.mesh);

    const cyclistA = createPedestrian({
      isCyclist: true,
      shirtColor: 0xF4A261,
      hairColor: 0xE9C46A,
      pantsColor: 0x264653,
      hasHat: true,
      hasBackpack: false,
      hasPet: false,
      waypoints: [
        { x: -7.5, y: 0, z: -5.8 },
        { x: -7.5, y: 0, z: 5.8 }
      ],
      speed: 3.2,
      isPlayer: false
    });
    this.scene.add(cyclistA.mesh);

    const walkerB = createPedestrian({
      isCyclist: false,
      shirtColor: 0xE11D48,
      hairColor: 0x7C2D12,
      pantsColor: 0x334155,
      hasHat: false,
      hasBackpack: true,
      hasPet: false,
      waypoints: [
        { x: 7.5, y: 0, z: -5.8 },
        { x: 7.5, y: 0, z: 5.8 }
      ],
      speed: 1.8,
      isPlayer: false
    });
    this.scene.add(walkerB.mesh);

    this.pedestrians.push(this.player, cyclistA, walkerB);
  }

  movePlayerToStamp(stampIndex) {
    const sp = this.stampPoints[stampIndex];
    if (!sp || !this.player) return;
    this.player.walkTo({ x: sp.x, y: 0, z: sp.z });
    this.activeInfo = {
      code: sp.code,
      name: sp.name,
      description: `正在前往「${sp.name}」：${sp.description}`
    };
  }

  movePlayerToScreenPoint(screenX, screenY, width, height) {
    if (!this.player) return;
    const ndc = new THREE.Vector2(
      (screenX / width) * 2 - 1,
      -(screenY / height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      this.player.walkTo({ x: hitPoint.x, y: 0, z: hitPoint.z });
    }
  }

  checkStampCollisions() {
    if (!this.player || !this.stampPoints) return;
    const pPos = this.player.getPosition();
    let stampedCount = 0;

    this.stampPoints.forEach((sp) => {
      const dist = Math.hypot(pPos.x - sp.x, pPos.z - sp.z);
      if (dist <= sp.radius + 0.45 && !sp.stamped) {
        sp.stamped = true;
        sp.circle.setStamped(true);
        this.activeInfo = {
          code: sp.code,
          name: sp.name,
          description: `已蓋章！${sp.description}`
        };
      }
      if (sp.stamped) stampedCount += 1;
    });

    this.completionMessage = stampedCount === this.stampPoints.length
      ? '恭喜完成全部 5 個集章點！所有圓圈皆已變綠！'
      : '';

    return { stampedCount, total: this.stampPoints.length };
  }

  getScreenPosition(worldX, worldY, worldZ, width, height) {
    const vec = new THREE.Vector3(worldX, worldY, worldZ);
    vec.project(this.camera);
    return {
      x: (vec.x * 0.5 + 0.5) * width,
      y: (-vec.y * 0.5 + 0.5) * height,
      visible: vec.z <= 1
    };
  }

  updateAndRender() {
    const dt = this.clock.getDelta();
    const elapsed = this.clock.getElapsedTime();

    if (this.water) {
      this.water.position.y = -0.78 + Math.sin(elapsed * 1.5) * 0.03;
    }

    if (this.buoys) {
      this.buoys.forEach((b) => {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.0 + b.phase) * 0.04;
        b.mesh.rotation.z = Math.sin(elapsed * 2.5 + b.phase) * 0.08;
      });
    }

    if (this.stampPoints) {
      this.stampPoints.forEach((sp) => {
        if (sp.circle && typeof sp.circle.animate === 'function') {
          sp.circle.animate(elapsed, sp.stamped);
        }
      });
    }

    this.pedestrians.forEach((p) => p.update(dt, elapsed));
    const progress = this.checkStampCollisions();
    this.renderer.render(this.scene, this.camera);
    return progress;
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
}