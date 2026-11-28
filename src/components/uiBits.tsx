import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CaseTag, DeviationVerdictType, EvidenceNature } from '../engine/types';

export function AnimatedNumber({
  value,
  suffix = '',
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const startVal = 0;
    const duration = 550;
    const start = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (value - startVal) * eased);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [value, prefersReduced]);

  return (
    <span className="font-mono-data">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function AnimatedBar({
  pct,
  color = 'var(--teal-primary)',
}: {
  pct: number;
  color?: string;
}) {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(2, Math.min(100, pct));

  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full"
      style={{ background: 'var(--bg-subtle)' }}
    >
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={prefersReduced ? { width: `${clamped}%` } : { width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: prefersReduced ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

export function NatureBadge({ nature }: { nature: EvidenceNature }) {
  const isObserved = nature === 'Observed';
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium font-mono-data"
      style={{
        background: isObserved ? 'var(--teal-soft)' : 'var(--amber-soft)',
        color: isObserved ? 'var(--teal-primary)' : 'var(--amber-accent)',
        border: `1px solid ${isObserved ? 'var(--teal-primary)' : 'var(--amber-accent)'}`,
      }}
    >
      {nature}
    </span>
  );
}

export function ClassificationBadge({ tag }: { tag: CaseTag }) {
  let bg = 'var(--bg-subtle)';
  let color = 'var(--text-secondary)';
  if (tag === 'Standard') {
    bg = 'var(--blue-soft)';
    color = 'var(--blue-sop)';
  } else if (tag === 'Authorized alternative') {
    bg = 'var(--emerald-soft)';
    color = 'var(--emerald)';
  } else if (tag === 'Missing control' || tag === 'Unauthorized route') {
    bg = 'var(--danger-soft)';
    color = 'var(--danger)';
  } else if (tag === 'Repeat approval' || tag === 'Rework loop' || tag === 'Other deviation') {
    bg = 'var(--amber-soft)';
    color = 'var(--amber-accent)';
  }

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ background: bg, color }}
    >
      {tag}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: DeviationVerdictType }) {
  const styles: Record<DeviationVerdictType, { bg: string; color: string }> = {
    Harmful: { bg: 'var(--danger-soft)', color: 'var(--danger)' },
    Beneficial: { bg: 'var(--emerald-soft)', color: 'var(--emerald)' },
    'Needs review': { bg: 'var(--amber-soft)', color: 'var(--amber-accent)' },
  };
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={styles[verdict]}
    >
      {verdict}
    </span>
  );
}
