import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CharacterPose, CoupleProfile, ThemeMode } from '../types/memory';
import { getCharacterPoseMetrics } from '../utils/memoryLogic';
import {
  type CharacterRig,
  createContactShadowTexture,
  createCuteCharacter,
  createHeartGeometry,
  createSoftGlowTexture,
  detectSoftwareGl,
} from './threeCharacterBuilder';

interface CoupleScene3DProps {
  profile: CoupleProfile;
  pose: CharacterPose;
  themeMode?: ThemeMode;
  className?: string;
}

function createBlossomTree(isPink: boolean): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#9c735b',
    roughness: 0.9,
    metalness: 0.0,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.35, 10), trunkMat);
  trunk.position.y = 0.67;
  trunk.castShadow = true;
  tree.add(trunk);

  const palette = isPink
    ? ['#f09ab2', '#f7b9ca', '#e987a2']
    : ['#8dc58d', '#a2d4a0', '#7bb37d'];

  const puffs: [number, number, number, number][] = [
    [0, 1.65, 0, 0.68],
    [-0.48, 1.38, 0.18, 0.48],
    [0.46, 1.42, -0.15, 0.5],
    [0.12, 1.98, 0.12, 0.42],
  ];

  puffs.forEach(([x, y, z, r], idx) => {
    const puffMat = new THREE.MeshStandardMaterial({
      color: palette[idx % palette.length],
      roughness: 0.86,
      metalness: 0.0,
    });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), puffMat);
    puff.position.set(x, y, z);
    puff.castShadow = true;
    tree.add(puff);
  });

  return tree;
}

export const CoupleScene3D: React.FC<CoupleScene3DProps> = ({
  profile,
  pose,
  themeMode = 'light',
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<CharacterPose>(pose);
  const profileRef = useRef<CoupleProfile>(profile);
  const themeRef = useRef<ThemeMode>(themeMode);
  const rigARef = useRef<CharacterRig | null>(null);
  const rigBRef = useRef<CharacterRig | null>(null);
  const applyThemeFnRef = useRef<((mode: ThemeMode) => void) | null>(null);
  const swapRigBFnRef = useRef<((nextProfile: CoupleProfile) => void) | null>(null);
  const rigBStyleRef = useRef<'dress' | 'gown'>(profile.partnerBOutfitStyle ?? 'dress');

  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  useEffect(() => {
    themeRef.current = themeMode;
    applyThemeFnRef.current?.(themeMode);
  }, [themeMode]);

  useEffect(() => {
    profileRef.current = profile;
    const nextStyle = profile.partnerBOutfitStyle ?? 'dress';
    if (rigBStyleRef.current !== nextStyle && swapRigBFnRef.current) {
      rigBStyleRef.current = nextStyle;
      swapRigBFnRef.current(profile);
    }
    const applyColors = (rig: CharacterRig | null, skin: string, hair: string, outfit: string) => {
      if (!rig) return;
      rig.skinMeshes.forEach((m) => (m.material as THREE.MeshStandardMaterial).color.set(skin));
      rig.hairMeshes.forEach((m) => (m.material as THREE.MeshStandardMaterial).color.set(hair));
      rig.outfitMeshes.forEach((m) => (m.material as THREE.MeshStandardMaterial).color.set(outfit));
    };
    applyColors(rigARef.current, profile.partnerASkin, profile.partnerAHair, profile.partnerAOutfit);
    applyColors(rigBRef.current, profile.partnerBSkin, profile.partnerBHair, profile.partnerBOutfit);
  }, [profile]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d2e4fa');
    scene.fog = new THREE.Fog('#d2e4fa', 12, 27);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 2.05, 5.9);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Studio environment reflections (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // OrbitControls for gentle interactive spinning around the couple
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.02, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = Math.PI * 0.28;
    controls.maxPolarAngle = Math.PI * 0.5;
    controls.minAzimuthAngle = -Math.PI * 0.45;
    controls.maxAzimuthAngle = Math.PI * 0.45;
    controls.update();

    // Warm/cool balanced studio lighting rig
    const hemiLight = new THREE.HemisphereLight('#dcebff', '#c8e0c2', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2da', 1.65);
    keyLight.position.set(4.5, 7.5, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#ffdbe6', 0.58);
    rimLight.position.set(-4.2, 3.6, -4.5);
    scene.add(rimLight);

    // Seamless grassy hillside ground extending into soft fog
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#91c692',
      roughness: 0.92,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 0.8, 48), groundMat);
    ground.position.y = -0.4;
    ground.receiveShadow = true;
    scene.add(ground);

    // Gentle sunlit sand stepping path beneath the couple
    const pathMat = new THREE.MeshStandardMaterial({
      color: '#efe1cc',
      roughness: 0.88,
      metalness: 0.0,
    });
    const pathOval = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.04, 32), pathMat);
    pathOval.position.y = -0.01;
    pathOval.scale.set(1.25, 1, 0.72);
    pathOval.receiveShadow = true;
    scene.add(pathOval);

    // Stepping stones for walk motion cue
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#e6d4bc', roughness: 0.9 });
    const stoneGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.03, 14);
    const stones: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(-1.6 + i * 0.64, 0.01, i % 2 === 0 ? -0.18 : 0.22);
      stone.scale.set(1.2, 1, 0.7);
      stone.receiveShadow = true;
      stones.push(stone);
      scene.add(stone);
    }

    // Scenic blossom & meadow trees framing the couple
    const leftTree = createBlossomTree(true);
    leftTree.position.set(-2.9, 0, -1.75);
    leftTree.scale.setScalar(1.1);
    scene.add(leftTree);

    const rightTree = createBlossomTree(false);
    rightTree.position.set(2.95, 0, -1.9);
    rightTree.scale.setScalar(0.95);
    scene.add(rightTree);

    // Cute background clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      metalness: 0.0,
    });
    const clouds: THREE.Group[] = [];
    [
      [-3.2, 3.3, -5.2, 1.0],
      [2.8, 3.6, -6.2, 1.15],
    ].forEach(([cx, cy, cz, cs]) => {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), cloudMat);
      s2.position.set(0.48, -0.08, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), cloudMat);
      s3.position.set(-0.45, -0.12, 0);
      cg.add(s1, s2, s3);
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(cs);
      clouds.push(cg);
      scene.add(cg);
    });

    // Instanced little wildflowers around the clearing
    const flowerCount = 26;
    const flowerGeo = new THREE.SphereGeometry(0.065, 8, 8);
    const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.0 });
    const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const flowerColors = ['#f9a4b8', '#fff5b8', '#ffffff', '#b8d0fa'];
    for (let i = 0; i < flowerCount; i++) {
      const angle = (i / flowerCount) * Math.PI * 2;
      const radius = 2.0 + (i % 5) * 0.42;
      dummy.position.set(Math.cos(angle) * radius, 0.055, Math.sin(angle) * radius * 0.75);
      const sc = 0.8 + (i % 3) * 0.22;
      dummy.scale.set(sc, sc * 0.7, sc);
      dummy.updateMatrix();
      flowers.setMatrixAt(i, dummy.matrix);
      tmpColor.set(flowerColors[i % flowerColors.length]);
      flowers.setColorAt(i, tmpColor);
    }
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    flowers.computeBoundingSphere();
    scene.add(flowers);

    // Night / Aurora feathered radial backlight halos (soft glow sprites, no hard sphere edges)
    const glowTex = createSoftGlowTexture();
    const glowGroup = new THREE.Group();
    const glowOrbAMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#6ea0ff',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowOrbBMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#f26885',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowOrbA = new THREE.Sprite(glowOrbAMat);
    glowOrbA.scale.set(4.8, 4.4, 1);
    glowOrbA.position.set(-1.35, 1.65, -2.5);
    const glowOrbB = new THREE.Sprite(glowOrbBMat);
    glowOrbB.scale.set(4.6, 4.2, 1);
    glowOrbB.position.set(1.4, 1.45, -2.8);
    glowGroup.add(glowOrbA, glowOrbB);
    scene.add(glowGroup);

    const starMat = new THREE.MeshBasicMaterial({
      color: '#fff6da',
      transparent: true,
      opacity: 0.85,
    });
    const starGeo = new THREE.SphereGeometry(0.045, 6, 6);
    const nightStars: THREE.Mesh[] = [];
    const starCoords: [number, number, number][] = [
      [-4.2, 3.6, -6.5],
      [-2.1, 4.1, -7.2],
      [-0.4, 3.4, -6.8],
      [1.8, 3.9, -7.0],
      [3.9, 3.2, -6.3],
      [-3.1, 2.5, -5.8],
      [2.6, 2.6, -5.6],
      [0.8, 4.2, -7.4],
    ];
    starCoords.forEach(([sx, sy, sz]) => {
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(sx, sy, sz);
      nightStars.push(star);
      scene.add(star);
    });

    const fireflyMat = new THREE.MeshBasicMaterial({
      color: '#ffe6a3',
      transparent: true,
      opacity: 0.82,
    });
    const fireflyGeo = new THREE.SphereGeometry(0.04, 6, 6);
    const fireflies: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(fireflyGeo, fireflyMat);
      fireflies.push(f);
      scene.add(f);
    }

    const applyTheme = (mode: ThemeMode) => {
      const isNight = mode === 'dark' || mode === 'aurora';
      if (mode === 'dark') {
        scene.background = new THREE.Color('#0f1629');
        scene.fog = new THREE.Fog('#0f1629', 11, 26);
        hemiLight.color.set('#5a7bb8');
        hemiLight.groundColor.set('#223344');
        hemiLight.intensity = 0.72;
        keyLight.color.set('#dce8ff');
        keyLight.intensity = 1.15;
        rimLight.color.set('#ff8ca8');
        rimLight.intensity = 1.05;
        groundMat.color.set('#243847');
        pathMat.color.set('#3d3847');
        stoneMat.color.set('#4c4557');
        cloudMat.color.set('#394b6e');
        glowOrbAMat.color.set('#6398ff');
        glowOrbBMat.color.set('#f26885');
        renderer.toneMappingExposure = 0.92;
      } else if (mode === 'aurora') {
        scene.background = new THREE.Color('#140f29');
        scene.fog = new THREE.Fog('#140f29', 11, 26);
        hemiLight.color.set('#9678d9');
        hemiLight.groundColor.set('#1f384a');
        hemiLight.intensity = 0.78;
        keyLight.color.set('#ffe4f0');
        keyLight.intensity = 1.12;
        rimLight.color.set('#5ccfe6');
        rimLight.intensity = 1.25;
        groundMat.color.set('#1f3548');
        pathMat.color.set('#423750');
        stoneMat.color.set('#544463');
        cloudMat.color.set('#4a3c6b');
        glowOrbAMat.color.set('#ff729c');
        glowOrbBMat.color.set('#5ccfe6');
        renderer.toneMappingExposure = 0.95;
      } else {
        scene.background = new THREE.Color('#d2e4fa');
        scene.fog = new THREE.Fog('#d2e4fa', 12, 27);
        hemiLight.color.set('#dcebff');
        hemiLight.groundColor.set('#c8e0c2');
        hemiLight.intensity = 0.95;
        keyLight.color.set('#fff2da');
        keyLight.intensity = 1.65;
        rimLight.color.set('#ffdbe6');
        rimLight.intensity = 0.58;
        groundMat.color.set('#91c692');
        pathMat.color.set('#efe1cc');
        stoneMat.color.set('#e6d4bc');
        cloudMat.color.set('#ffffff');
        renderer.toneMappingExposure = 0.96;
      }
      glowGroup.visible = isNight;
      nightStars.forEach((s) => {
        s.visible = isNight;
      });
      fireflies.forEach((f) => {
        f.visible = isNight;
      });
    };

    applyThemeFnRef.current = applyTheme;
    applyTheme(themeRef.current);

    // Floating hearts (visible when holding hands / walking / jumping)
    const heartGeo = createHeartGeometry();
    const heartMat = new THREE.MeshStandardMaterial({
      color: '#e85877',
      roughness: 0.3,
      metalness: 0.08,
      emissive: '#e04f6d',
      emissiveIntensity: 0.14,
    });
    const hearts: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const h = new THREE.Mesh(heartGeo, heartMat);
      h.visible = false;
      hearts.push(h);
      scene.add(h);
    }

    // Create the two adorable composite characters
    const shadowTex = createContactShadowTexture();
    const rigA = createCuteCharacter(
      'A',
      {
        skin: profileRef.current.partnerASkin,
        hair: profileRef.current.partnerAHair,
        outfit: profileRef.current.partnerAOutfit,
      },
      shadowTex,
    );
    let rigB = createCuteCharacter(
      'B',
      {
        skin: profileRef.current.partnerBSkin,
        hair: profileRef.current.partnerBHair,
        outfit: profileRef.current.partnerBOutfit,
        outfitStyle: profileRef.current.partnerBOutfitStyle,
      },
      shadowTex,
    );
    rigBStyleRef.current = profileRef.current.partnerBOutfitStyle ?? 'dress';
    rigA.root.position.set(-0.62, 0, 0);
    rigB.root.position.set(0.62, 0, 0);
    rigA.root.rotation.y = 0.14;
    rigB.root.rotation.y = -0.14;
    scene.add(rigA.root, rigB.root);
    rigARef.current = rigA;
    rigBRef.current = rigB;

    swapRigBFnRef.current = (nextProfile: CoupleProfile) => {
      const prevPos = rigB.root.position.clone();
      const prevRot = rigB.root.rotation.clone();
      scene.remove(rigB.root);
      rigB = createCuteCharacter(
        'B',
        {
          skin: nextProfile.partnerBSkin,
          hair: nextProfile.partnerBHair,
          outfit: nextProfile.partnerBOutfit,
          outfitStyle: nextProfile.partnerBOutfitStyle,
        },
        shadowTex,
      );
      rigB.root.position.copy(prevPos);
      rigB.root.rotation.copy(prevRot);
      scene.add(rigB.root);
      rigBRef.current = rigB;
    };

    // Smooth pose damping state
    let currentHold = poseRef.current === 'hold-hands' ? 1 : 0.12;
    let currentArmARight = 0;
    let currentArmALeft = 0;
    let currentArmBLeft = 0;
    let currentArmBRight = 0;
    let currentHeadTiltA = 0;
    let currentHeadTiltB = 0;

    let frameId = 0;
    let disposed = false;
    const startTime = performance.now();
    let lastTime = startTime;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const activePose = poseRef.current;
      const m = getCharacterPoseMetrics(activePose, elapsed);

      const dampFactor = 1 - Math.exp(-8 * dt);
      currentHold += (m.holdBlend - currentHold) * dampFactor;

      // Bring characters comfortably close when holding hands
      const halfSpread = 0.72 - currentHold * 0.24;
      rigA.root.position.x = -halfSpread;
      rigB.root.position.x = halfSpread;

      rigA.root.rotation.y = 0.18 - currentHold * 0.1;
      rigB.root.rotation.y = -0.18 + currentHold * 0.1;

      const liftY = m.jumpLift * 0.56;
      rigA.bodyPivot.position.y = 0.02 + liftY;
      rigB.bodyPivot.position.y = 0.02 + liftY * 0.92;

      const shadowScale = 1 - m.jumpLift * 0.28;
      rigA.shadowDisc.scale.setScalar(shadowScale);
      rigB.shadowDisc.scale.setScalar(shadowScale);

      // Gentle happy body sway
      const swayRad = (m.bodySwayDeg * Math.PI) / 180;
      rigA.bodyPivot.rotation.z = swayRad;
      rigB.bodyPivot.rotation.z = -swayRad;

      // Head tilts
      currentHeadTiltA += (m.headTiltA - currentHeadTiltA) * dampFactor;
      currentHeadTiltB += (m.headTiltB - currentHeadTiltB) * dampFactor;
      rigA.headPivot.rotation.z = -currentHeadTiltA;
      rigB.headPivot.rotation.z = -currentHeadTiltB;

      // Arm rotations (in radians, mirrored outward for Z-axis in Three.js)
      const degToRad = Math.PI / 180;
      const targetALeft = m.armALeftDeg * degToRad * -1; // raise outward left
      const targetARight = m.armARightDeg * degToRad * -1; // reach inward right
      const targetBLeft = m.armBLeftDeg * degToRad * -1; // reach inward left
      const targetBRight = m.armBRightDeg * degToRad * -1; // raise outward right

      currentArmALeft += (targetALeft - currentArmALeft) * dampFactor;
      currentArmARight += (targetARight - currentArmARight) * dampFactor;
      currentArmBLeft += (targetBLeft - currentArmBLeft) * dampFactor;
      currentArmBRight += (targetBRight - currentArmBRight) * dampFactor;

      rigA.leftArmPivot.rotation.z = currentArmALeft;
      rigA.rightArmPivot.rotation.z = currentArmARight;
      rigB.leftArmPivot.rotation.z = currentArmBLeft;
      rigB.rightArmPivot.rotation.z = currentArmBRight;

      // Slight forward angle when clasping hands so palms meet sweetly
      rigA.rightArmPivot.rotation.x = currentHold * -0.22;
      rigB.leftArmPivot.rotation.x = currentHold * -0.22;

      // Keep the girl's white-and-yellow flower upright in her right hand in every pose
      if (rigB.flowerPivot) {
        rigB.flowerPivot.rotation.z =
          -rigB.rightArmPivot.rotation.z - rigB.bodyPivot.rotation.z + Math.sin(elapsed * 2.2) * 0.04;
      }

      // Walking legs swing
      const strideAngle = m.walkStride * 0.55;
      rigA.leftLegPivot.rotation.x = strideAngle;
      rigA.rightLegPivot.rotation.x = -strideAngle;
      rigB.leftLegPivot.rotation.x = -strideAngle;
      rigB.rightLegPivot.rotation.x = strideAngle;

      // Gentle stepping-stone drift during walk
      if (activePose === 'walk') {
        stones.forEach((stone, idx) => {
          stone.position.x = ((-1.6 + idx * 0.64 - elapsed * 0.85) % 3.84 + 5.76) % 3.84 - 1.92;
        });
      }

      // Subtle cloud bobbing
      clouds[0].position.x = -3.2 + Math.sin(elapsed * 0.25) * 0.35;
      clouds[1].position.x = 2.8 + Math.cos(elapsed * 0.22) * 0.3;

      // Ambient drifting backlight halos & fireflies for Dark / Aurora modes
      if (glowGroup.visible) {
        glowOrbA.position.x = -1.25 + Math.sin(elapsed * 0.45) * 0.7;
        glowOrbA.position.y = 1.5 + Math.cos(elapsed * 0.38) * 0.25;
        glowOrbB.position.x = 1.25 + Math.cos(elapsed * 0.42) * 0.65;
        glowOrbB.position.y = 1.35 + Math.sin(elapsed * 0.34) * 0.22;
        fireflies.forEach((f, idx) => {
          const ang = elapsed * (0.45 + idx * 0.06) + idx * 1.1;
          f.position.set(
            Math.cos(ang) * (1.2 + (idx % 3) * 0.45),
            0.85 + Math.sin(elapsed * 1.2 + idx) * 0.35 + (idx % 2) * 0.5,
            Math.sin(ang) * 0.9 - 0.3,
          );
          const pulse = 0.7 + 0.45 * Math.sin(elapsed * 2.4 + idx * 1.7);
          f.scale.setScalar(pulse);
        });
      }

      // Floating hearts animation
      hearts.forEach((h, i) => {
        if (!m.heartsActive) {
          h.visible = false;
          return;
        }
        h.visible = true;
        const p = (elapsed * 0.42 + i * 0.25) % 1;
        h.position.set(
          Math.sin(p * Math.PI * 2 + i) * 0.36 + (i - 1.5) * 0.18,
          1.35 + p * 1.45,
          0.18 + Math.cos(i) * 0.14,
        );
        const s = Math.sin(p * Math.PI) * 0.95;
        h.scale.setScalar(Math.max(0.001, s));
        h.rotation.y = elapsed * 1.4 + i;
      });

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      shadowTex.dispose();
      heartGeo.dispose();
      heartMat.dispose();
      glowTex.dispose();
      glowOrbAMat.dispose();
      glowOrbBMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigARef.current = null;
      rigBRef.current = null;
      applyThemeFnRef.current = null;
      swapRigBFnRef.current = null;
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full min-h-[340px] cursor-grab active:cursor-grabbing ${className}`}
      data-testid="couple-scene-3d"
      data-pose={pose}
      aria-label={`Interactive 3D scene of ${profile.partnerAName} and ${profile.partnerBName} ${pose.replace('-', ' ')}`}
    />
  );
};
