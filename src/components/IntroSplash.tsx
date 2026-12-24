import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CoupleProfile, ThemeMode } from '../types/memory';
import {
  createContactShadowTexture,
  createCuteCharacter,
  createHeartGeometry,
  detectSoftwareGl,
} from './threeCharacterBuilder';
import { VisitCounterBadge } from './VisitCounterBadge';

interface IntroSplashProps {
  profile: CoupleProfile;
  themeMode: ThemeMode;
  visitCount: number | null;
  onFinish: () => void;
}

/**
 * Full-screen live 3D intro page: both sculpted 3D characters spring out from
 * the left and right sides of the screen and wave continuously until the user
 * clicks "Let's see".
 */
export const IntroSplash: React.FC<IntroSplashProps> = ({
  profile,
  themeMode,
  visitCount,
  onFinish,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef(profile);
  const themeRef = useRef(themeMode);
  const applyThemeRef = useRef<((mode: ThemeMode) => void) | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    themeRef.current = themeMode;
    applyThemeRef.current?.(themeMode);
  }, [themeMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 0.95, 6.4);
    camera.lookAt(0, 0.85, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Soft studio reflections so the clay hair, eyes, and bow gleam gently
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Balanced lighting tuned to match the site's light, dark, and aurora moods
    const hemiLight = new THREE.HemisphereLight('#dcebff', '#c8e0c2', 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2da', 1.65);
    keyLight.position.set(4.2, 6.8, 5.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#ffd6e4', 0.72);
    rimLight.position.set(-4.2, 3.2, -3.5);
    scene.add(rimLight);

    const applyTheme = (mode: ThemeMode) => {
      if (mode === 'dark') {
        hemiLight.color.set('#7ea2e0');
        hemiLight.groundColor.set('#28334d');
        hemiLight.intensity = 0.88;
        keyLight.color.set('#dce8ff');
        keyLight.intensity = 1.35;
        rimLight.color.set('#ff8ca8');
        rimLight.intensity = 1.15;
        renderer.toneMappingExposure = 0.96;
      } else if (mode === 'aurora') {
        hemiLight.color.set('#a88bf0');
        hemiLight.groundColor.set('#1f384a');
        hemiLight.intensity = 0.92;
        keyLight.color.set('#ffe4f0');
        keyLight.intensity = 1.32;
        rimLight.color.set('#5ccfe6');
        rimLight.intensity = 1.3;
        renderer.toneMappingExposure = 0.98;
      } else {
        hemiLight.color.set('#e2eeff');
        hemiLight.groundColor.set('#f5e5ea');
        hemiLight.intensity = 1.05;
        keyLight.color.set('#fff4df');
        keyLight.intensity = 1.62;
        rimLight.color.set('#ffd6e4');
        rimLight.intensity = 0.68;
        renderer.toneMappingExposure = 0.98;
      }
    };
    applyThemeRef.current = applyTheme;
    applyTheme(themeRef.current);

    // Build both exact live 3D characters
    const shadowTex = createContactShadowTexture();
    const rigA = createCuteCharacter(
      'A',
      {
        skin: profileRef.current.partnerASkin,
        hair: profileRef.current.partnerAHair,
        outfit: '#f2c94c',
      },
      shadowTex,
    );
    const rigB = createCuteCharacter(
      'B',
      {
        skin: profileRef.current.partnerBSkin,
        hair: profileRef.current.partnerBHair,
        outfit: '#f2c94c',
        outfitStyle: 'gown',
      },
      shadowTex,
    );

    (rigA.shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.28;
    (rigB.shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.28;

    scene.add(rigA.root, rigB.root);

    // Cute 3D extruded hearts floating beside their waving hands
    const heartGeo = createHeartGeometry();
    const heartMatA = new THREE.MeshStandardMaterial({
      color: '#e04f6d',
      roughness: 0.28,
      metalness: 0.08,
      emissive: '#e04f6d',
      emissiveIntensity: 0.16,
    });
    const heartMatB = new THREE.MeshStandardMaterial({
      color: '#f48fa4',
      roughness: 0.3,
      metalness: 0.06,
      emissive: '#f48fa4',
      emissiveIntensity: 0.14,
    });
    const hearts = [0, 1, 2, 3].map((idx) => {
      const h = new THREE.Mesh(heartGeo, idx % 2 === 0 ? heartMatA : heartMatB);
      scene.add(h);
      return h;
    });

    // Compute horizontal & vertical framing directly from live camera frustum
    const getLayout = (w: number, h: number) => {
      const aspect = w / h;
      const vHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      const hHalf = vHalf * aspect;
      const isPhone = aspect < 1.05;
      return {
        hHalf,
        vHalf,
        isPhone,
        scale: isPhone ? Math.min(0.72, hHalf * 0.63) : Math.min(1.26, Math.max(1.0, aspect * 0.72)),
        targetX: isPhone ? Math.max(0.5, hHalf * 0.56) : Math.max(2.1, hHalf - 1.15),
        baseY: isPhone ? -1.04 : -0.18,
      };
    };

    let layout = getLayout(width, height);
    rigA.root.scale.setScalar(layout.scale);
    rigB.root.scale.setScalar(layout.scale);
    rigA.root.position.set(-layout.hHalf - 1.8, layout.baseY, 0);
    rigB.root.position.set(layout.hHalf + 1.8, layout.baseY, 0);

    // Smooth damped spring curve: 0 -> ~1.09 overshoot -> 1.0
    const springPop = (t: number) => {
      if (t <= 0) return 0;
      return 1 - Math.exp(-5.4 * t) * Math.cos(8.8 * t);
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startTime = performance.now();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        let polls = 0;
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          polls += 1;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED && polls < 8) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 45);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 45);
      }
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = (performance.now() - startTime) / 1000;

      // Pop-out from left & right sides (stays happily settled once popped in)
      const popA = reducedMotion ? 1 : springPop(Math.max(0, elapsed - 0.08));
      const popB = reducedMotion ? 1 : springPop(Math.max(0, elapsed - 0.2));

      const startXA = -layout.hHalf - 1.85;
      const startXB = layout.hHalf + 1.85;
      rigA.root.position.x = startXA + (-layout.targetX - startXA) * popA;
      rigB.root.position.x = startXB + (layout.targetX - startXB) * popB;
      rigA.root.position.y = layout.baseY;
      rigB.root.position.y = layout.baseY;

      // Gentle playful inward lean & lively turning toward the camera
      const sway = Math.sin(elapsed * 2.4) * (reducedMotion ? 0.025 : 0.05);
      rigA.root.rotation.y = 0.28 + Math.sin(elapsed * 1.3) * 0.06;
      rigB.root.rotation.y = -0.28 - Math.cos(elapsed * 1.3) * 0.06;
      rigA.bodyPivot.rotation.z = -0.09 + sway;
      rigB.bodyPivot.rotation.z = 0.09 - sway;

      // Slight happy bounce while standing and waving
      const bounceAmp = reducedMotion ? 0.02 : 0.065;
      rigA.bodyPivot.position.y = 0.02 + Math.abs(Math.sin(elapsed * 2.6)) * bounceAmp;
      rigB.bodyPivot.position.y = 0.02 + Math.abs(Math.cos(elapsed * 2.6)) * bounceAmp;

      // Enthusiastic continuous waving toward the viewer (always active so characters never freeze)
      const waveSpeed = reducedMotion ? 3.8 : 6.6;
      const waveOsc = Math.sin(elapsed * waveSpeed);
      const waveOscB = Math.sin(elapsed * waveSpeed + 0.85);
      const baseWave = layout.isPhone ? 2.28 : 2.18;
      const waveAmp = layout.isPhone ? 0.38 : 0.46;

      // Partner A waves RIGHT arm (inner arm facing screen center) up & forward toward us
      rigA.rightArmPivot.rotation.z = baseWave + waveOsc * waveAmp;
      rigA.rightArmPivot.rotation.x = -0.38 + waveOsc * 0.1;
      rigA.leftArmPivot.rotation.z = -0.24 - waveOsc * 0.14;

      // Partner B waves LEFT arm (inner arm facing screen center) up & forward toward us
      rigB.leftArmPivot.rotation.z = -baseWave - waveOscB * waveAmp;
      rigB.leftArmPivot.rotation.x = -0.38 + waveOscB * 0.1;
      rigB.rightArmPivot.rotation.z = 0.24 + waveOscB * 0.14;

      // Keep the white-and-yellow flower upright in her right hand with a soft sway
      if (rigB.flowerPivot) {
        rigB.flowerPivot.rotation.z =
          -rigB.rightArmPivot.rotation.z - rigB.bodyPivot.rotation.z + waveOscB * 0.05;
      }

      // Sweet cheerful head tilts synced to the wave
      rigA.headPivot.rotation.z = -0.06 + waveOsc * 0.085;
      rigB.headPivot.rotation.z = 0.06 - waveOscB * 0.085;

      // Floating glossy 3D hearts above each character's waving hand
      hearts.forEach((h, i) => {
        const isLeft = i < 2;
        const localIdx = i % 2;
        const p = (elapsed * (reducedMotion ? 0.3 : 0.48) + localIdx * 0.5 + (isLeft ? 0 : 0.25)) % 1;
        const anchorX = isLeft
          ? rigA.root.position.x + (layout.isPhone ? 0.28 : 0.68) * layout.scale
          : rigB.root.position.x - (layout.isPhone ? 0.28 : 0.68) * layout.scale;
        const yStart = layout.isPhone ? 2.28 : 1.72;
        const yRise = layout.isPhone ? 0.62 : 0.72;
        const hx = anchorX + Math.sin(p * Math.PI * 2 + i) * 0.1;
        const hy = layout.baseY + (yStart + p * yRise) * layout.scale;
        h.position.set(hx, hy, 0.28);
        const s = Math.sin(p * Math.PI) * (localIdx === 0 ? 0.78 : 0.56) * layout.scale;
        h.scale.setScalar(Math.max(0.001, s));
        h.rotation.y = elapsed * 1.6 + i;
      });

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
      layout = getLayout(w, h);
      rigA.root.scale.setScalar(layout.scale);
      rigB.root.scale.setScalar(layout.scale);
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
      envTex.dispose();
      shadowTex.dispose();
      heartGeo.dispose();
      heartMatA.dispose();
      heartMatB.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      applyThemeRef.current = null;
    };
  }, []);

  const orbA =
    themeMode === 'aurora'
      ? 'radial-gradient(circle, rgba(255, 114, 156, 0.30) 0%, rgba(255, 114, 156, 0) 70%)'
      : themeMode === 'dark'
        ? 'radial-gradient(circle, rgba(110, 160, 255, 0.24) 0%, rgba(110, 160, 255, 0) 70%)'
        : 'radial-gradient(circle, rgba(255, 196, 211, 0.50) 0%, rgba(255, 196, 211, 0) 70%)';

  const orbB =
    themeMode === 'aurora'
      ? 'radial-gradient(circle, rgba(92, 207, 230, 0.26) 0%, rgba(92, 207, 230, 0) 70%)'
      : themeMode === 'dark'
        ? 'radial-gradient(circle, rgba(242, 104, 133, 0.22) 0%, rgba(242, 104, 133, 0) 70%)'
        : 'radial-gradient(circle, rgba(191, 219, 254, 0.52) 0%, rgba(191, 219, 254, 0) 70%)';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-welcome-title"
      data-testid="intro-splash"
      className="fixed inset-0 z-50 flex items-center justify-center bg-paper overflow-hidden select-none"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
      }}
    >
      {/* Subtle drifting ambient glows */}
      <div
        className="pointer-events-none absolute -top-28 -left-24 w-[38rem] h-[38rem] rounded-full animate-ambient-a"
        style={{ background: orbA }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 -right-24 w-[40rem] h-[40rem] rounded-full animate-ambient-b"
        style={{ background: orbB }}
        aria-hidden="true"
      />

      {/* Full-screen live 3D WebGL stage with both characters popping out from sides */}
      <div
        ref={mountRef}
        className="absolute inset-0 z-10 pointer-events-none"
        data-testid="intro-3d-stage"
        aria-label={`Live 3D animation of ${profile.partnerAName} and ${profile.partnerBName} popping out and waving hello`}
      />

      {/* Cute live visit counter at the top of the intro screen */}
      {visitCount !== null && (
        <div className="absolute top-5 sm:top-7 left-1/2 -translate-x-1/2 z-20">
          <VisitCounterBadge count={visitCount} variant="intro-top" />
        </div>
      )}

      {/* Centered welcome heading + "Let's see" button (stays until clicked) */}
      <motion.div
        className="relative z-20 px-6 max-w-xl sm:max-w-2xl text-center -translate-y-44 sm:-translate-y-6 flex flex-col items-center gap-7"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <h1
          id="intro-welcome-title"
          className="font-display text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight leading-[1.14] text-ink headline-balance"
        >
          Welcome to the journey of life with{' '}
          <span className="text-coral">{profile.partnerAName}</span> and{' '}
          <span className="text-coral">{profile.partnerBName}</span>
        </h1>

        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={onFinish}
            className="inline-flex items-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg shadow-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 cursor-pointer"
          >
            Let&rsquo;s see
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
