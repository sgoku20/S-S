import React from 'react';
import { motion } from 'framer-motion';
import { Moon, Sparkles, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/memory';

interface ThemeModeToggleProps {
  themeMode: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  /** Compact sizing for narrow mobile headers */
  compact?: boolean;
  /** Unique layoutId prefix when rendered in more than one place */
  instanceId?: string;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'aurora', label: 'Aurora', icon: Sparkles },
];

/**
 * Tactile segmented color-mode toggle (Light / Dark / Aurora) visible on both
 * desktop and mobile views with a smooth spring sliding indicator.
 */
export const ThemeModeToggle: React.FC<ThemeModeToggleProps> = ({
  themeMode,
  onChange,
  compact = false,
  instanceId = 'header-theme',
}) => {
  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-lg bg-wash-sky border border-line shrink-0 ${
        compact ? 'gap-0.5' : 'gap-0.5'
      }`}
      role="group"
      aria-label="Website color mode"
      data-testid={compact ? 'theme-toggle-mobile' : 'theme-toggle-desktop'}
    >
      {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = themeMode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            aria-label={`${label} mode`}
            title={`${label} mode`}
            className={`relative inline-flex items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/45 ${
              compact ? 'w-7 h-7' : 'w-8 h-8'
            } ${active ? 'text-coral' : 'text-muted hover:text-ink'}`}
          >
            {active && (
              <motion.span
                layoutId={`${instanceId}-active`}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-0 rounded-md bg-surface shadow-sm"
                aria-hidden="true"
              />
            )}
            <Icon className="relative z-10 w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
};
