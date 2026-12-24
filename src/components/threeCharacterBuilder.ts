import * as THREE from 'three';
import type { FemaleOutfitStyle } from '../types/memory';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  outfitMeshes: THREE.Mesh[];
  hairMeshes: THREE.Mesh[];
  skinMeshes: THREE.Mesh[];
  shadowDisc: THREE.Mesh;
  flowerPivot?: THREE.Group;
}

export function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.14);
  shape.bezierCurveTo(0.18, -0.02, 0.2, 0.16, 0.08, 0.18);
  shape.bezierCurveTo(0.02, 0.19, 0, 0.11, 0, 0.08);
  shape.bezierCurveTo(0, 0.11, -0.02, 0.19, -0.08, 0.18);
  shape.bezierCurveTo(-0.2, 0.16, -0.18, -0.02, 0, -0.14);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.022,
    bevelThickness: 0.022,
  });
  geo.center();
  return geo;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(65, 86, 68, 0.48)');
    grad.addColorStop(0.6, 'rgba(65, 86, 68, 0.18)');
    grad.addColorStop(1, 'rgba(65, 86, 68, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.34)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCuteCharacter(
  variant: 'A' | 'B',
  colors: { skin: string; hair: string; outfit: string; outfitStyle?: FemaleOutfitStyle },
  shadowTex: THREE.CanvasTexture,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.02;
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: colors.skin,
    roughness: 0.72,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: colors.hair,
    roughness: 0.42,
    metalness: 0.06,
  });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: colors.outfit,
    roughness: 0.82,
    metalness: 0.02,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: '#fff8f2',
    roughness: 0.85,
    metalness: 0.0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: variant === 'A' ? '#2c3345' : '#5e3844',
    roughness: 0.34,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#39465e',
    roughness: 0.88,
    metalness: 0.0,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#1e1918',
    roughness: 0.14,
    metalness: 0.1,
  });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: '#f38aa2',
    roughness: 0.85,
    metalness: 0.0,
  });

  const outfitMeshes: THREE.Mesh[] = [];
  const hairMeshes: THREE.Mesh[] = [];
  const skinMeshes: THREE.Mesh[] = [];

  // Legs (pivoted at hip height y = 0.44)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.44, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.44, 0);

  const legGeo = new THREE.CapsuleGeometry(0.085, 0.24, 6, 12);
  const shoeGeo = new THREE.SphereGeometry(0.125, 16, 12);
  shoeGeo.scale(0.95, 0.62, 1.3);

  [leftLegPivot, rightLegPivot].forEach((pivot) => {
    const legMesh = new THREE.Mesh(legGeo, variant === 'A' ? pantsMat : skinMat);
    legMesh.position.y = -0.19;
    legMesh.castShadow = true;
    if (variant === 'B') skinMeshes.push(legMesh);
    pivot.add(legMesh);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.37, 0.04);
    shoe.castShadow = true;
    pivot.add(shoe);

    bodyPivot.add(pivot);
  });

  // Torso (distinct silhouette per partner)
  if (variant === 'A') {
    const torsoGeo = new THREE.CapsuleGeometry(0.28, 0.34, 8, 18);
    const torso = new THREE.Mesh(torsoGeo, outfitMat);
    torso.position.y = 0.78;
    torso.scale.set(1.06, 1.0, 0.82);
    torso.castShadow = true;
    outfitMeshes.push(torso);
    bodyPivot.add(torso);

    // Cream inner sweater stripe
    const tee = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.48), creamMat);
    tee.position.set(0, 0.78, 0.02);
    bodyPivot.add(tee);

    // Cute scarf/collar ring
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 10, 20), creamMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.07;
    bodyPivot.add(collar);
  } else if (colors.outfitStyle === 'gown') {
    // Sweeping floor-length flared gown via LatheGeometry
    const gownPoints = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.56, 0),
      new THREE.Vector2(0.54, 0.08),
      new THREE.Vector2(0.47, 0.24),
      new THREE.Vector2(0.36, 0.46),
      new THREE.Vector2(0.24, 0.66),
      new THREE.Vector2(0.23, 0.8),
      new THREE.Vector2(0.22, 0.94),
      new THREE.Vector2(0.01, 0.95),
    ];
    const gownGeo = new THREE.LatheGeometry(gownPoints, 32);
    const gown = new THREE.Mesh(gownGeo, outfitMat);
    gown.position.y = 0.13;
    gown.castShadow = true;
    outfitMeshes.push(gown);
    bodyPivot.add(gown);

    // Delicate cream satin waist sash + small front bow knot
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.036, 10, 28), creamMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.79;
    bodyPivot.add(sash);

    const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), creamMat);
    sashKnot.position.set(0, 0.79, 0.255);
    bodyPivot.add(sashKnot);

    const ribbonGeo = new THREE.CapsuleGeometry(0.02, 0.12, 6, 8);
    [-0.04, 0.04].forEach((rx, idx) => {
      const ribbon = new THREE.Mesh(ribbonGeo, creamMat);
      ribbon.position.set(rx, 0.7, 0.275);
      ribbon.rotation.z = idx === 0 ? 0.26 : -0.26;
      bodyPivot.add(ribbon);
    });

    // Rounded cream hem trim & collar
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.022, 8, 32), creamMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = 0.135;
    bodyPivot.add(hemTrim);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.052, 10, 20), creamMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.06;
    bodyPivot.add(collar);

    // Pearl bodice accents
    const btnGeo = new THREE.SphereGeometry(0.028, 10, 10);
    [0.95, 0.87].forEach((by) => {
      const btn = new THREE.Mesh(btnGeo, creamMat);
      btn.position.set(0, by, 0.242);
      bodyPivot.add(btn);
    });
  } else {
    // Flared cozy dress via LatheGeometry
    const points = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.39, 0),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.29, 0.42),
      new THREE.Vector2(0.23, 0.65),
      new THREE.Vector2(0.01, 0.66),
    ];
    const dressGeo = new THREE.LatheGeometry(points, 24);
    const dress = new THREE.Mesh(dressGeo, outfitMat);
    dress.position.y = 0.42;
    dress.castShadow = true;
    outfitMeshes.push(dress);
    bodyPivot.add(dress);

    // Rounded cream collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 10, 20), creamMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.06;
    bodyPivot.add(collar);

    // Two tiny pearl buttons
    const btnGeo = new THREE.SphereGeometry(0.032, 10, 10);
    [0.86, 0.72].forEach((by) => {
      const btn = new THREE.Mesh(btnGeo, creamMat);
      btn.position.set(0, by, 0.255);
      bodyPivot.add(btn);
    });
  }

  // Arms (pivoted at shoulders)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 0.98, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 0.98, 0);

  const armGeo = new THREE.CapsuleGeometry(0.08, 0.28, 6, 12);
  const handGeo = new THREE.SphereGeometry(0.095, 14, 12);

  [leftArmPivot, rightArmPivot].forEach((pivot) => {
    const sleeve = new THREE.Mesh(armGeo, outfitMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    outfitMeshes.push(sleeve);
    pivot.add(sleeve);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.39;
    hand.castShadow = true;
    skinMeshes.push(hand);
    pivot.add(hand);

    bodyPivot.add(pivot);
  });

  // Delicate white flower with sunny yellow center held in the girl's outer right hand
  let flowerPivot: THREE.Group | undefined;
  if (variant === 'B') {
    flowerPivot = new THREE.Group();
    flowerPivot.position.set(0.015, -0.39, 0.045);

    const stemMat = new THREE.MeshStandardMaterial({
      color: '#4a8f58',
      roughness: 0.72,
      metalness: 0.02,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#5da86a',
      roughness: 0.65,
      metalness: 0.02,
    });
    const calyxMat = new THREE.MeshStandardMaterial({
      color: '#3e7d4b',
      roughness: 0.74,
      metalness: 0.02,
    });
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#fffdf8',
      emissive: '#fff6df',
      emissiveIntensity: 0.1,
      roughness: 0.52,
      metalness: 0.02,
    });
    const centerMat = new THREE.MeshStandardMaterial({
      color: '#f6c73c',
      emissive: '#f5b82e',
      emissiveIntensity: 0.18,
      roughness: 0.48,
      metalness: 0.04,
    });
    const pollenMat = new THREE.MeshStandardMaterial({
      color: '#e09b1c',
      roughness: 0.55,
      metalness: 0.04,
    });

    // Curved botanical stem rising gently up and slightly forward from her palm
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.055, 0),
      new THREE.Vector3(0.018, 0.12, 0.045),
      new THREE.Vector3(0.04, 0.31, 0.115),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 16, 0.019, 8, false);
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemMesh.castShadow = true;
    flowerPivot.add(stemMesh);

    // Two slender sculpted leaves along the stem
    const leafGeo = new THREE.SphereGeometry(0.052, 10, 8);
    leafGeo.scale(1.65, 0.48, 0.22);
    const leafLeft = new THREE.Mesh(leafGeo, leafMat);
    leafLeft.position.set(-0.045, 0.11, 0.04);
    leafLeft.rotation.set(0.18, -0.25, 0.65);
    flowerPivot.add(leafLeft);

    const leafRight = new THREE.Mesh(leafGeo, leafMat);
    leafRight.position.set(0.075, 0.16, 0.055);
    leafRight.rotation.set(0.18, 0.25, -0.55);
    flowerPivot.add(leafRight);

    // Flower head tilted slightly toward the camera so petals and yellow core shine clearly
    const headGroup = new THREE.Group();
    headGroup.position.set(0.042, 0.325, 0.125);
    headGroup.rotation.set(-0.22, -0.08, -0.08);
    flowerPivot.add(headGroup);

    const calyxGeo = new THREE.ConeGeometry(0.048, 0.055, 10);
    const calyx = new THREE.Mesh(calyxGeo, calyxMat);
    calyx.rotation.x = -Math.PI / 2;
    calyx.position.z = -0.032;
    headGroup.add(calyx);

    // 9 soft rounded white petals arranged radially with gentle cupping
    const petalGeo = new THREE.SphereGeometry(0.056, 12, 10);
    petalGeo.scale(0.62, 1.38, 0.24);
    const petalCount = 9;
    for (let i = 0; i < petalCount; i++) {
      const angle = (i / petalCount) * Math.PI * 2;
      const petalHolder = new THREE.Group();
      petalHolder.rotation.z = angle;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.set(0, 0.104, i % 2 === 0 ? 0.004 : -0.004);
      petal.rotation.x = -0.18;
      petal.castShadow = true;
      petalHolder.add(petal);
      headGroup.add(petalHolder);
    }

    // Warm yellow center dome
    const centerGeo = new THREE.SphereGeometry(0.068, 16, 12);
    centerGeo.scale(1, 1, 0.56);
    const centerMesh = new THREE.Mesh(centerGeo, centerMat);
    centerMesh.position.z = 0.018;
    headGroup.add(centerMesh);

    // Subtle golden pollen beads around the yellow center
    const dotGeo = new THREE.SphereGeometry(0.011, 8, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dot = new THREE.Mesh(dotGeo, pollenMat);
      dot.position.set(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.052);
      headGroup.add(dot);
    }

    rightArmPivot.add(flowerPivot);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.15;
  bodyPivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.39, 28, 22);
  headGeo.scale(1.06, 0.96, 0.98);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.28;
  head.castShadow = true;
  skinMeshes.push(head);
  headPivot.add(head);

  // Cute round ears
  const earGeo = new THREE.SphereGeometry(0.085, 12, 10);
  [-0.39, 0.39].forEach((ex) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(ex, 0.28, -0.02);
    skinMeshes.push(ear);
    headPivot.add(ear);
  });

  // Silky-smooth vinyl-toy hair silhouettes
  const baseCapGeo = new THREE.SphereGeometry(0.412, 48, 36, 0, Math.PI * 2, 0, Math.PI * 0.56);
  baseCapGeo.scale(1.07, 0.965, 1.015);
  const hairCap = new THREE.Mesh(baseCapGeo, hairMat);
  hairCap.position.set(0, 0.3, -0.01);
  hairCap.rotation.x = -0.14;
  hairCap.castShadow = true;
  hairMeshes.push(hairCap);
  headPivot.add(hairCap);

  const backDomeGeo = new THREE.SphereGeometry(0.408, 44, 30);
  backDomeGeo.scale(1.065, 0.945, 0.975);
  const backDome = new THREE.Mesh(backDomeGeo, hairMat);
  backDome.position.set(0, 0.28, -0.048);
  backDome.castShadow = true;
  hairMeshes.push(backDome);
  headPivot.add(backDome);

  const addCurvedLock = (
    points: [number, number, number][],
    radius: number,
    scaleZ = 0.72,
  ) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 24, radius, 14, false);
    const mesh = new THREE.Mesh(tubeGeo, hairMat);
    mesh.scale.z = scaleZ;
    mesh.castShadow = true;
    hairMeshes.push(mesh);
    headPivot.add(mesh);

    const endPt = points[points.length - 1];
    const tipGeo = new THREE.SphereGeometry(radius * 0.92, 12, 12);
    const tip = new THREE.Mesh(tipGeo, hairMat);
    tip.position.set(endPt[0], endPt[1], endPt[2] * scaleZ);
    hairMeshes.push(tip);
    headPivot.add(tip);
  };

  if (variant === 'A') {
    hairCap.rotation.z = -0.045;
    hairCap.rotation.x = -0.06;

    const sweepGeo = new THREE.SphereGeometry(0.36, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.48);
    sweepGeo.scale(1.16, 0.72, 1.04);
    const sweep = new THREE.Mesh(sweepGeo, hairMat);
    sweep.position.set(-0.02, 0.375, 0.04);
    sweep.rotation.set(0.14, 0, -0.06);
    hairMeshes.push(sweep);
    headPivot.add(sweep);

    [-0.395, 0.395].forEach((sx) => {
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.15, 8, 12), hairMat);
      sideburn.position.set(sx, 0.305, 0.025);
      sideburn.scale.set(0.66, 1, 1.18);
      hairMeshes.push(sideburn);
      headPivot.add(sideburn);
    });
  } else {
    const bobProfile = [
      new THREE.Vector2(0.432, 0.0),
      new THREE.Vector2(0.456, 0.14),
      new THREE.Vector2(0.442, 0.3),
      new THREE.Vector2(0.432, 0.44),
      new THREE.Vector2(0.392, 0.565),
      new THREE.Vector2(0.285, 0.655),
      new THREE.Vector2(0.145, 0.695),
      new THREE.Vector2(0.0, 0.706),
    ];
    const bobGeo = new THREE.LatheGeometry(
      bobProfile,
      44,
      Math.PI * 0.28,
      Math.PI * 1.44,
    );
    const bobShell = new THREE.Mesh(bobGeo, hairMat);
    bobShell.position.set(0, -0.02, -0.022);
    bobShell.scale.set(1.06, 0.99, 0.975);
    bobShell.castShadow = true;
    hairMeshes.push(bobShell);
    headPivot.add(bobShell);

    addCurvedLock(
      [
        [-0.24, 0.49, 0.3],
        [-0.34, 0.36, 0.33],
        [-0.38, 0.14, 0.24],
      ],
      0.044,
      0.85,
    );
    addCurvedLock(
      [
        [0.24, 0.49, 0.3],
        [0.34, 0.36, 0.33],
        [0.38, 0.14, 0.24],
      ],
      0.044,
      0.85,
    );

    const bowMat = new THREE.MeshStandardMaterial({
      color: '#ff96b0',
      roughness: 0.3,
      metalness: 0.08,
    });
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0.31, 0.54, 0.27);
    bowGroup.rotation.set(-0.22, 0.58, -0.34);
    const loopGeo = new THREE.TorusGeometry(0.056, 0.02, 12, 22);
    const loopL = new THREE.Mesh(loopGeo, bowMat);
    loopL.position.x = -0.052;
    loopL.scale.set(1.12, 0.78, 0.72);
    const loopR = new THREE.Mesh(loopGeo, bowMat);
    loopR.position.x = 0.052;
    loopR.scale.set(1.12, 0.78, 0.72);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), bowMat);
    bowGroup.add(loopL, loopR, knot);
    headPivot.add(bowGroup);
  }

  // Expressive Eyes + Catchlights
  const eyeGeo = new THREE.SphereGeometry(0.056, 14, 12);
  const shineGeo = new THREE.SphereGeometry(0.02, 8, 8);
  [-0.15, 0.15].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.28, 0.355);
    headPivot.add(eye);

    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(ex - 0.018, 0.305, 0.402);
    headPivot.add(shine);
  });

  // Rosy Cheeks
  const cheekGeo = new THREE.SphereGeometry(0.068, 12, 10);
  cheekGeo.scale(1.2, 0.62, 0.35);
  [-0.25, 0.25].forEach((cx) => {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.position.set(cx, 0.19, 0.33);
    headPivot.add(cheek);
  });

  // Cute Smile Arc
  const smileGeo = new THREE.TorusGeometry(0.065, 0.016, 8, 16, Math.PI);
  const smileMat = new THREE.MeshStandardMaterial({ color: '#6b3e37', roughness: 0.5 });
  const smile = new THREE.Mesh(smileGeo, smileMat);
  smile.position.set(0, 0.18, 0.365);
  smile.rotation.z = Math.PI;
  headPivot.add(smile);

  // Soft Grounded Contact Shadow Disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 24),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  return {
    root,
    bodyPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    outfitMeshes,
    hairMeshes,
    skinMeshes,
    shadowDisc,
    flowerPivot,
  };
}
