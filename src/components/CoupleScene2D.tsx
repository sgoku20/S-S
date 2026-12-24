import React, { useEffect, useRef, useState } from 'react';
import type { CharacterPose, CoupleProfile, ThemeMode } from '../types/memory';
import { getCharacterPoseMetrics } from '../utils/memoryLogic';

interface CoupleScene2DProps {
  profile: CoupleProfile;
  pose: CharacterPose;
  compact?: boolean;
  themeMode?: ThemeMode;
  className?: string;
}

/**
 * Hand-crafted articulated 2D storybook SVG couple with smooth waving arms,
 * clasped hand-holding, walking stride, joyful jumps, blinking eyes, and
 * drifting pastel hearts & petals.
 */
export const CoupleScene2D: React.FC<CoupleScene2DProps> = ({
  profile,
  pose,
  compact = false,
  themeMode = 'light',
  className = '',
}) => {
  const isNight = themeMode === 'dark' || themeMode === 'aurora';
  const [elapsed, setElapsed] = useState(0);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    if (mq.matches) {
      setElapsed(0.45);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    let lastPaint = 0;
    const tick = (now: number) => {
      if (now - lastPaint >= 32) {
        lastPaint = now;
        setElapsed((now - start) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const m = getCharacterPoseMetrics(pose, elapsed);

  // Horizontal distance closes smoothly when holding hands or walking together
  const gapOffset = (1 - m.holdBlend) * 26;
  const charAX = 212 - gapOffset;
  const charBX = 308 + gapOffset;
  const charAY = 292 - m.jumpLift * 36;
  const charBY = 292 - m.jumpLift * 32;

  // Periodic natural blink
  const blinkCycleA = elapsed % 3.8;
  const blinkCycleB = (elapsed + 1.4) % 4.3;
  const isBlinkA = blinkCycleA > 3.66;
  const isBlinkB = blinkCycleB > 4.16;

  // Scrolling ground dots for walk pose
  const roadShift = pose === 'walk' ? (elapsed * 42) % 60 : 0;

  // Hand-clasp anchor point when holding hands
  const claspX = (charAX + charBX) / 2;
  const claspY = (charAY + charBY) / 2 - 58;

  // Floating hearts
  const hearts = [
    { id: 0, dx: -34, speed: 0.55, delay: 0, scale: 0.9 },
    { id: 1, dx: 0, speed: 0.45, delay: 0.35, scale: 1.15 },
    { id: 2, dx: 36, speed: 0.62, delay: 0.7, scale: 0.8 },
  ];

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${
        compact ? 'h-full' : 'h-full min-h-[340px]'
      } ${className}`}
      data-testid="couple-scene-2d"
      data-pose={pose}
    >
      <svg
        viewBox="0 0 520 380"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`${profile.partnerAName} and ${profile.partnerBName} animated 2D characters ${pose.replace('-', ' ')}`}
      >
        <defs>
          <linearGradient id={`sky2dGrad-${themeMode}`} x1="0" y1="0" x2="0" y2="1">
            {themeMode === 'dark' ? (
              <>
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="58%" stopColor="#1e2745" />
                <stop offset="100%" stopColor="#38294a" />
              </>
            ) : themeMode === 'aurora' ? (
              <>
                <stop offset="0%" stopColor="#120d26" />
                <stop offset="52%" stopColor="#1f1e47" />
                <stop offset="100%" stopColor="#263659" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#cde0fa" />
                <stop offset="60%" stopColor="#eef4fd" />
                <stop offset="100%" stopColor="#fcecf0" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`hillBackGrad-${themeMode}`} x1="0" y1="0" x2="0" y2="1">
            {isNight ? (
              <>
                <stop offset="0%" stopColor={themeMode === 'aurora' ? '#243a54' : '#25334a'} />
                <stop offset="100%" stopColor={themeMode === 'aurora' ? '#192a3d' : '#1b2638'} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#bcdcb9" />
                <stop offset="100%" stopColor="#9cc99c" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`hillFrontGrad-${themeMode}`} x1="0" y1="0" x2="0" y2="1">
            {isNight ? (
              <>
                <stop offset="0%" stopColor={themeMode === 'aurora' ? '#264457' : '#283d4f'} />
                <stop offset="100%" stopColor={themeMode === 'aurora' ? '#182b3a' : '#1c2b3a'} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#a7d6a6" />
                <stop offset="100%" stopColor="#85bf87" />
              </>
            )}
          </linearGradient>
          <radialGradient id="nightBackGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={themeMode === 'aurora' ? '#ff8bb3' : '#7baeff'} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Sky */}
        <rect x="0" y="0" width="520" height="380" fill={`url(#sky2dGrad-${themeMode})`} />

        {/* Night Backlight Halo & Stars / Day Sun */}
        {isNight ? (
          <>
            <circle
              cx={260 + Math.sin(elapsed * 0.6) * 24}
              cy={196 + Math.cos(elapsed * 0.5) * 10}
              r="145"
              fill="url(#nightBackGlow)"
            />
            {[
              [62, 54, 1.8, 0.2],
              [124, 92, 1.3, 1.1],
              [186, 44, 2.0, 2.2],
              [262, 72, 1.5, 0.7],
              [332, 38, 1.7, 1.8],
              [386, 98, 1.3, 2.6],
              [472, 134, 1.6, 0.4],
              [84, 148, 1.2, 1.5],
              [216, 118, 1.4, 2.9],
              [312, 126, 1.2, 0.9],
            ].map(([sx, sy, sr, ph], i) => (
              <circle
                key={i}
                cx={sx}
                cy={sy}
                r={sr}
                fill="#fff6dc"
                opacity={0.45 + 0.5 * Math.sin(elapsed * 2 + ph)}
              />
            ))}
            {/* Crescent Moon */}
            <circle cx="428" cy="70" r="24" fill="#fff2c6" opacity="0.95" />
            <circle cx="437" cy="64" r="20" fill={themeMode === 'aurora' ? '#15102d' : '#131d36'} />
          </>
        ) : (
          <>
            <circle cx="428" cy="72" r="34" fill="#fff4d1" opacity="0.95" />
            <circle cx="428" cy="72" r="46" fill="#ffeec2" opacity="0.32" />
          </>
        )}

        {/* Gentle Drifting Clouds */}
        <g transform={`translate(${((elapsed * 6) % 580) - 80}, 58)`} opacity={isNight ? 0.22 : 0.9}>
          <ellipse cx="48" cy="18" rx="34" ry="15" fill={isNight ? '#a3b8e0' : '#ffffff'} />
          <ellipse cx="72" cy="10" rx="22" ry="14" fill={isNight ? '#a3b8e0' : '#ffffff'} />
          <ellipse cx="26" cy="20" rx="18" ry="10" fill={isNight ? '#a3b8e0' : '#ffffff'} />
        </g>
        <g transform={`translate(${((elapsed * 4 + 280) % 580) - 80}, 102)`} opacity={isNight ? 0.16 : 0.8}>
          <ellipse cx="40" cy="14" rx="28" ry="12" fill={isNight ? '#a3b8e0' : '#ffffff'} />
          <ellipse cx="58" cy="8" rx="17" ry="11" fill={isNight ? '#a3b8e0' : '#ffffff'} />
        </g>

        {/* Background Rolling Hills */}
        <path
          d="M -20 265 Q 130 205 290 250 T 550 238 L 550 380 L -20 380 Z"
          fill={`url(#hillBackGrad-${themeMode})`}
        />

        {/* Cute Storybook Blossom Trees */}
        <g transform="translate(88, 224)">
          <rect x="-5" y="0" width="10" height="44" rx="4" fill={isNight ? '#4f3d47' : '#9a725c'} />
          <circle cx="-16" cy="-10" r="21" fill={isNight ? '#8c5674' : '#f7c8d3'} />
          <circle cx="14" cy="-12" r="19" fill={isNight ? '#a46484' : '#fad4dd'} />
          <circle cx="0" cy="-28" r="23" fill={isNight ? '#b87696' : '#fce0e7'} />
        </g>
        <g transform="translate(432, 232)">
          <rect x="-5" y="0" width="10" height="38" rx="4" fill={isNight ? '#4f3d47' : '#9a725c'} />
          <circle cx="-14" cy="-8" r="18" fill={isNight ? '#3a6b73' : '#bfe0bf'} />
          <circle cx="13" cy="-10" r="17" fill={isNight ? '#487f85' : '#d0ebd0'} />
          <circle cx="0" cy="-24" r="21" fill={isNight ? '#589499' : '#def2dc'} />
        </g>

        {/* Foreground Meadow */}
        <path
          d="M -20 288 Q 260 255 540 290 L 540 380 L -20 380 Z"
          fill={`url(#hillFrontGrad-${themeMode})`}
        />

        {/* Stepping Path */}
        <ellipse
          cx="260"
          cy="316"
          rx="195"
          ry="30"
          fill={isNight ? (themeMode === 'aurora' ? '#362e4d' : '#2c354c') : '#f7ede0'}
          opacity="0.92"
        />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const sx = 95 + ((i * 60 - roadShift + 420) % 360);
          return (
            <ellipse
              key={i}
              cx={sx}
              cy={318 + (i % 2 === 0 ? -4 : 5)}
              rx="14"
              ry="4.5"
              fill={isNight ? (themeMode === 'aurora' ? '#4a3f66' : '#3c4763') : '#ead9c4'}
            />
          );
        })}

        {/* Little Meadow Flowers */}
        {[
          { x: 64, y: 314, c: '#f9a8ba' },
          { x: 118, y: 338, c: '#ffffff' },
          { x: 398, y: 332, c: '#ffe082' },
          { x: 454, y: 310, c: '#f9a8ba' },
          { x: 148, y: 300, c: '#ffe082' },
          { x: 368, y: 298, c: '#ffffff' },
        ].map((f, idx) => (
          <g key={idx} transform={`translate(${f.x}, ${f.y})`}>
            <circle r="4.5" fill={f.c} />
            <circle r="1.8" fill="#f5b841" />
          </g>
        ))}

        {/* Soft Contact Shadows */}
        <ellipse
          cx={charAX}
          cy={306}
          rx={32 - m.jumpLift * 10}
          ry={8 - m.jumpLift * 2}
          fill="#708f73"
          opacity={0.34 - m.jumpLift * 0.14}
        />
        <ellipse
          cx={charBX}
          cy={306}
          rx={32 - m.jumpLift * 10}
          ry={8 - m.jumpLift * 2}
          fill="#708f73"
          opacity={0.34 - m.jumpLift * 0.14}
        />

        {/* Partner A (Left) */}
        <g
          transform={`translate(${charAX}, ${charAY}) rotate(${m.bodySwayDeg})`}
          aria-label={profile.partnerAName}
        >
          {/* Legs */}
          <g transform={`translate(-11, -18) rotate(${m.walkStride * 24})`}>
            <rect x="-6" y="0" width="12" height="28" rx="6" fill="#3a4559" />
            <ellipse cx="1" cy="27" rx="9" ry="5.5" fill="#2b3140" />
          </g>
          <g transform={`translate(11, -18) rotate(${-m.walkStride * 24})`}>
            <rect x="-6" y="0" width="12" height="28" rx="6" fill="#3a4559" />
            <ellipse cx="1" cy="27" rx="9" ry="5.5" fill="#2b3140" />
          </g>

          {/* Outer Left Arm (Waves when pose === 'wave') */}
          <g transform={`translate(-22, -74) rotate(${m.armALeftDeg})`}>
            <rect x="-7" y="0" width="14" height="44" rx="7" fill={profile.partnerAOutfit} />
            <circle cx="0" cy="45" r="7.5" fill={profile.partnerASkin} />
          </g>

          {/* Inner Right Arm (Reaches over to hold hands) */}
          <g transform={`translate(22, -74) rotate(${m.armARightDeg})`}>
            <rect x="-7" y="0" width="14" height="44" rx="7" fill={profile.partnerAOutfit} />
            <circle cx="0" cy="45" r="7.5" fill={profile.partnerASkin} />
          </g>

          {/* Cozy Jacket Torso */}
          <rect x="-26" y="-82" width="52" height="66" rx="22" fill={profile.partnerAOutfit} />
          {/* Cream inner tee stripe */}
          <path d="M -8 -82 L 8 -82 L 6 -16 L -6 -16 Z" fill="#fffaf4" opacity="0.9" />
          {/* Cozy collar */}
          <ellipse cx="0" cy="-82" rx="14" ry="5" fill="#f7e9dc" />

          {/* Head Group */}
          <g transform={`translate(0, -118) rotate(${(m.headTiltA * 180) / Math.PI})`}>
            {/* Ears */}
            <circle cx="-33" cy="2" r="7.5" fill={profile.partnerASkin} />
            <circle cx="33" cy="2" r="7.5" fill={profile.partnerASkin} />
            {/* Face */}
            <ellipse cx="0" cy="0" rx="34" ry="31" fill={profile.partnerASkin} />
            {/* Smooth Rounded Hair */}
            <path
              d="M -35 -2 C -36 -30 -18 -35 0 -35 C 18 -35 36 -30 35 -2 Q 22 -17 4 -15 Q -16 -19 -35 -2 Z"
              fill={profile.partnerAHair}
            />

            {/* Rosy Cheeks */}
            <ellipse cx="-18" cy="9" rx="7" ry="4" fill="#f48fa4" opacity="0.55" />
            <ellipse cx="18" cy="9" rx="7" ry="4" fill="#f48fa4" opacity="0.55" />

            {/* Eyes */}
            {isBlinkA ? (
              <>
                <path d="M -16 0 Q -12 4 -8 0" stroke="#2c2420" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M 8 0 Q 12 4 16 0" stroke="#2c2420" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="-12" cy="1" r="4.2" fill="#2c2420" />
                <circle cx="12" cy="1" r="4.2" fill="#2c2420" />
                <circle cx="-13.5" cy="-0.5" r="1.5" fill="#ffffff" />
                <circle cx="10.5" cy="-0.5" r="1.5" fill="#ffffff" />
              </>
            )}

            {/* Happy Smile */}
            <path
              d={pose === 'jump' ? 'M -7 12 Q 0 21 7 12 Z' : 'M -7 12 Q 0 18 7 12'}
              stroke="#5c3a32"
              strokeWidth="2.5"
              fill={pose === 'jump' ? '#e57c8f' : 'none'}
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Partner B (Right) */}
        <g
          transform={`translate(${charBX}, ${charBY}) rotate(${-m.bodySwayDeg})`}
          aria-label={profile.partnerBName}
        >
          {/* Legs */}
          <g transform={`translate(-10, -16) rotate(${-m.walkStride * 24})`}>
            <rect x="-5.5" y="0" width="11" height="26" rx="5.5" fill={profile.partnerBSkin} />
            <ellipse cx="0" cy="25" rx="9" ry="5.5" fill="#5e3942" />
          </g>
          <g transform={`translate(10, -16) rotate(${m.walkStride * 24})`}>
            <rect x="-5.5" y="0" width="11" height="26" rx="5.5" fill={profile.partnerBSkin} />
            <ellipse cx="0" cy="25" rx="9" ry="5.5" fill="#5e3942" />
          </g>

          {/* Back Hair Flow */}
          <path
            d="M -38 -114 Q -42 -70 -28 -58 L 28 -58 Q 42 -70 38 -114 Z"
            fill={profile.partnerBHair}
          />

          {/* Inner Left Arm (Reaches over to hold hands) */}
          <g transform={`translate(-20, -72) rotate(${m.armBLeftDeg})`}>
            <rect x="-6.5" y="0" width="13" height="43" rx="6.5" fill={profile.partnerBOutfit} />
            <circle cx="0" cy="44" r="7.2" fill={profile.partnerBSkin} />
          </g>

          {/* Outer Right Arm (Waves happily & holds white-and-yellow flower) */}
          <g transform={`translate(20, -72) rotate(${m.armBRightDeg})`}>
            <rect x="-6.5" y="0" width="13" height="43" rx="6.5" fill={profile.partnerBOutfit} />
            {/* Counter-rotated upright flower tucked into her palm */}
            <g transform={`translate(0, 44) rotate(${-m.armBRightDeg + m.bodySwayDeg})`}>
              <path
                d="M 0 3 Q 2 -14 5 -32"
                stroke="#4a8f58"
                strokeWidth="3.2"
                fill="none"
                strokeLinecap="round"
              />
              <ellipse
                cx="-2.5"
                cy="-14"
                rx="6"
                ry="2.8"
                fill="#5da86a"
                transform="rotate(-32 -2.5 -14)"
              />
              <ellipse
                cx="7.5"
                cy="-18"
                rx="5.5"
                ry="2.6"
                fill="#5da86a"
                transform="rotate(28 7.5 -18)"
              />
              <g transform="translate(5, -34)">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <ellipse
                    key={deg}
                    cx="0"
                    cy="-8.5"
                    rx="4.2"
                    ry="7.6"
                    fill="#fffdf8"
                    stroke="#e5dcc9"
                    strokeWidth="0.9"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r="5.6" fill="#f6c73c" stroke="#e09b1c" strokeWidth="0.8" />
                <circle cx="-1.6" cy="-1.6" r="1.8" fill="#ffe47a" opacity="0.85" />
              </g>
            </g>
            <circle cx="0" cy="44" r="7.2" fill={profile.partnerBSkin} />
          </g>

          {/* Flared Cozy Dress or Flowing Floor-Length Gown */}
          {profile.partnerBOutfitStyle === 'gown' ? (
            <>
              <path
                d="M -18 -80 L 18 -80 L 19 -56 Q 34 -34 42 5 Q 0 14 -42 5 Q -34 -34 -19 -56 Z"
                fill={profile.partnerBOutfit}
              />
              {/* Soft flowing skirt fold highlights */}
              <path
                d="M -10 -54 Q -17 -22 -23 7"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeOpacity="0.22"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M 10 -54 Q 17 -22 23 7"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeOpacity="0.22"
                fill="none"
                strokeLinecap="round"
              />
              {/* Cream satin hem trim */}
              <path
                d="M -41 4 Q 0 13 41 4"
                stroke="#fffaf4"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
              {/* Cream waist sash & tiny hanging ribbons */}
              <rect x="-20" y="-60" width="40" height="7" rx="3.5" fill="#fffaf4" />
              <circle cx="0" cy="-56.5" r="4" fill="#fffaf4" />
              <path d="M -2 -53 L -6 -40" stroke="#fffaf4" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M 2 -53 L 6 -40" stroke="#fffaf4" strokeWidth="2.6" strokeLinecap="round" />
              <ellipse cx="0" cy="-80" rx="13" ry="4.5" fill="#fffaf4" />
              {/* Pearl bodice buttons */}
              <circle cx="0" cy="-70" r="2.6" fill="#fff5f7" opacity="0.9" />
            </>
          ) : (
            <>
              <path
                d="M -18 -80 L 18 -80 L 32 -14 Q 0 -4 -32 -14 Z"
                fill={profile.partnerBOutfit}
              />
              <ellipse cx="0" cy="-80" rx="13" ry="4.5" fill="#fffaf4" />
              {/* Little Heart Button */}
              <circle cx="0" cy="-60" r="3" fill="#fff5f7" opacity="0.85" />
              <circle cx="0" cy="-46" r="3" fill="#fff5f7" opacity="0.85" />
            </>
          )}

          {/* Head Group */}
          <g transform={`translate(0, -115) rotate(${(m.headTiltB * 180) / Math.PI})`}>
            {/* Face */}
            <ellipse cx="0" cy="0" rx="33" ry="30" fill={profile.partnerBSkin} />
            {/* Sweet Bangs & Crown */}
            <path
              d="M -35 -2 Q -35 -36 0 -36 Q 35 -36 35 -2 Q 20 -18 4 -15 Q -12 -22 -35 -2 Z"
              fill={profile.partnerBHair}
            />
            {/* Tiny Coral Hairpin */}
            <ellipse cx="19" cy="-19" rx="7" ry="4" transform="rotate(-22 19 -19)" fill="#ffd1dc" />
            <circle cx="19" cy="-19" r="2.2" fill="#e04f6d" />

            {/* Rosy Cheeks */}
            <ellipse cx="-18" cy="9" rx="7.2" ry="4.2" fill="#f48fa4" opacity="0.6" />
            <ellipse cx="18" cy="9" rx="7.2" ry="4.2" fill="#f48fa4" opacity="0.6" />

            {/* Eyes */}
            {isBlinkB ? (
              <>
                <path d="M -15 0 Q -11 4 -7 0" stroke="#2c2420" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                <path d="M 7 0 Q 11 4 15 0" stroke="#2c2420" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="-11.5" cy="1" r="4.2" fill="#2c2420" />
                <circle cx="11.5" cy="1" r="4.2" fill="#2c2420" />
                <circle cx="-13" cy="-0.5" r="1.5" fill="#ffffff" />
                <circle cx="10" cy="-0.5" r="1.5" fill="#ffffff" />
              </>
            )}

            {/* Joyful Smile */}
            <path
              d={pose === 'jump' ? 'M -7 12 Q 0 21 7 12 Z' : 'M -7 12 Q 0 18 7 12'}
              stroke="#5c3a32"
              strokeWidth="2.5"
              fill={pose === 'jump' ? '#e57c8f' : 'none'}
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Warm Hand-Clasp Highlight when holding hands */}
        {m.holdBlend > 0.7 && (
          <g transform={`translate(${claspX}, ${claspY})`} opacity={Math.min(1, (m.holdBlend - 0.65) * 3)}>
            <circle r="11" fill={profile.partnerASkin} />
            <circle cx="3" cy="1" r="9.5" fill={profile.partnerBSkin} />
            <path
              d="M 0 -22 C -4 -28 -11 -26 -11 -20 C -11 -14 0 -8 0 -8 C 0 -8 11 -14 11 -20 C 11 -26 4 -28 0 -22 Z"
              fill="#e04f6d"
              opacity={0.75 + Math.sin(elapsed * 4) * 0.2}
              transform={`translate(0, ${Math.sin(elapsed * 3) * 3}) scale(0.75)`}
            />
          </g>
        )}

        {/* Drifting Hearts when Holding Hands / Walking / Jumping */}
        {m.heartsActive &&
          hearts.map((h) => {
            const p = (elapsed * h.speed + h.delay) % 1;
            const hx = 260 + h.dx + Math.sin(p * Math.PI * 2) * 10;
            const hy = 152 - p * 86;
            const op = p < 0.2 ? p * 5 : p > 0.75 ? (1 - p) * 4 : 1;
            return (
              <path
                key={h.id}
                d="M 0 -5 C -3 -10 -10 -9 -10 -3 C -10 3 0 9 0 9 C 0 9 10 3 10 -3 C 10 -9 3 -10 0 -5 Z"
                fill="#e04f6d"
                opacity={op * 0.85}
                transform={`translate(${hx}, ${hy}) scale(${h.scale * (0.8 + p * 0.3)})`}
              />
            );
          })}

        {/* Quiet Floating Nameplate Labels */}
        {!compact && (
          <g
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="13"
            fontWeight="600"
            fill={isNight ? '#f1f4fb' : '#2c3345'}
            textAnchor="middle"
          >
            <text x={charAX} y="346">{profile.partnerAName}</text>
            <text x={charBX} y="346">{profile.partnerBName}</text>
          </g>
        )}
      </svg>
    </div>
  );
};
