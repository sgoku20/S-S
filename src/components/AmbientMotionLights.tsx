import React from 'react';
import type { ThemeMode } from '../types/memory';

interface AmbientMotionLightsProps {
  themeMode: ThemeMode;
}

/**
 * Pure CSS radial-gradient ambient motion lights drifting softly behind
 * the page content. Uses transform-only GPU animations with zero blur filters
 * over WebGL so performance stays smooth everywhere.
 */
export const AmbientMotionLights: React.FC<AmbientMotionLightsProps> = ({ themeMode }) => {
  const palette =
    themeMode === 'dark'
      ? {
          orbA: 'radial-gradient(circle, rgba(242, 104, 133, 0.24) 0%, rgba(242, 104, 133, 0.08) 40%, rgba(242, 104, 133, 0) 70%)',
          orbB: 'radial-gradient(circle, rgba(96, 152, 255, 0.24) 0%, rgba(96, 152, 255, 0.07) 42%, rgba(96, 152, 255, 0) 72%)',
          orbC: 'radial-gradient(circle, rgba(167, 139, 250, 0.20) 0%, rgba(167, 139, 250, 0.06) 44%, rgba(167, 139, 250, 0) 72%)',
          orbD: 'radial-gradient(circle, rgba(251, 191, 136, 0.14) 0%, rgba(251, 191, 136, 0) 68%)',
        }
      : themeMode === 'aurora'
        ? {
            orbA: 'radial-gradient(circle, rgba(255, 114, 156, 0.28) 0%, rgba(255, 114, 156, 0.10) 40%, rgba(255, 114, 156, 0) 72%)',
            orbB: 'radial-gradient(circle, rgba(92, 207, 230, 0.24) 0%, rgba(92, 207, 230, 0.08) 42%, rgba(92, 207, 230, 0) 72%)',
            orbC: 'radial-gradient(circle, rgba(168, 120, 255, 0.28) 0%, rgba(168, 120, 255, 0.09) 44%, rgba(168, 120, 255, 0) 72%)',
            orbD: 'radial-gradient(circle, rgba(255, 184, 130, 0.16) 0%, rgba(255, 184, 130, 0) 68%)',
          }
        : {
            orbA: 'radial-gradient(circle, rgba(255, 196, 211, 0.34) 0%, rgba(255, 196, 211, 0) 68%)',
            orbB: 'radial-gradient(circle, rgba(191, 219, 254, 0.38) 0%, rgba(191, 219, 254, 0) 70%)',
            orbC: 'radial-gradient(circle, rgba(254, 235, 196, 0.28) 0%, rgba(254, 235, 196, 0) 70%)',
            orbD: 'radial-gradient(circle, rgba(224, 210, 255, 0.20) 0%, rgba(224, 210, 255, 0) 68%)',
          };

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
      data-testid="ambient-motion-lights"
      data-theme-mode={themeMode}
    >
      <div
        className="absolute -top-32 -left-24 w-[42rem] h-[42rem] rounded-full animate-ambient-a"
        style={{ background: palette.orbA }}
      />
      <div
        className="absolute top-[12%] -right-32 w-[46rem] h-[46rem] rounded-full animate-ambient-b"
        style={{ background: palette.orbB }}
      />
      <div
        className="absolute bottom-[-12rem] left-[18%] w-[44rem] h-[44rem] rounded-full animate-ambient-c"
        style={{ background: palette.orbC }}
      />
      <div
        className="absolute top-[52%] right-[12%] w-[30rem] h-[30rem] rounded-full animate-ambient-a"
        style={{ background: palette.orbD, animationDelay: '-6s' }}
      />
    </div>
  );
};
