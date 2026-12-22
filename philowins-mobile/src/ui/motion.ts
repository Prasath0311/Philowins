import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';

/** Philowins motion language: short, purposeful, never blocking. */
export const MOTION = {
  instant: 90,
  quick: 160,
  base: 240,
  slow: 380,
  counter: 900,
  stagger: 50,
  easeOut: Easing.out(Easing.cubic),
  easeInOut: Easing.inOut(Easing.cubic),
  spring: { friction: 7, tension: 120 },
} as const;

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'amber';

export const STATUS: Record<StatusTone, { bg: string; text: string; border: string }> = {
  success: { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' },
  warning: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  danger: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
  info: { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' },
  neutral: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  amber: { bg: '#FEF9C3', text: '#854D0E', border: '#FDE047' },
};

/** Honours the OS "reduce motion" setting. Components should skip movement when true. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (active) setReduced(v);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
