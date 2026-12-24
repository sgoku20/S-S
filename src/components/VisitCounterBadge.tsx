import React from 'react';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';

interface VisitCounterBadgeProps {
  count: number;
  variant?: 'default' | 'intro-top';
}

export const VisitCounterBadge: React.FC<VisitCounterBadgeProps> = ({
  count,
  variant = 'default',
}) => {
  const formatted = count.toLocaleString();
  const label = count === 1 ? 'visit' : 'visits';

  if (variant === 'intro-top') {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        data-testid="visit-count-intro-top"
        className="inline-flex items-center justify-center gap-1.5 h-[24.6667px] w-[128.688px] px-3 rounded-full bg-surface/90 border border-coral/25 shadow-sm backdrop-blur-sm"
      >
        <Heart className="w-3.5 h-3.5 text-coral fill-coral/85 shrink-0" aria-hidden="true" />
        <span className="text-xs sm:text-[13px] font-medium text-ink whitespace-nowrap">
          <span className="font-semibold text-coral tabular-nums">{formatted}</span>{' '}
          {count === 1 ? 'little visit' : 'little visits'}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.span
      key={count}
      initial={{ scale: 0.94, opacity: 0.8 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      data-testid="visit-count-badge"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-wash-blush/90 border border-coral/20 text-xs font-medium text-ink whitespace-nowrap"
    >
      <Heart className="w-3 h-3 text-coral fill-coral/85 shrink-0" aria-hidden="true" />
      <span className="tabular-nums font-semibold text-coral">{formatted}</span>
      <span className="text-muted">{label}</span>
    </motion.span>
  );
};
