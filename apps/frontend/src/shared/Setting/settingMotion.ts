// Animate UI motion tokens (animate-ui/references/tokens.md)
export const SETTING_MOTION_TOKENS = {
  springSelection: { type: 'spring' as const, stiffness: 300, damping: 30 },
  springPress: {
    type: 'spring' as const,
    stiffness: 550,
    damping: 30,
    restSpeed: 10,
  },
  panelEnter: { duration: 0.24, ease: [0.25, 0.1, 0.35, 1] as const },
  panelLeave: { duration: 0.15, ease: [0, 0, 0.58, 1] as const },
  swap: { duration: 0.15, ease: [0.23, 1, 0.32, 1] as const },
  pressScale: 0.97,
  iconScale: 0.5,
  tabShiftPx: 12,
  panelBlur: 'blur(5px)',
  iconBlur: 'blur(2px)',
};

export function formatDurationMs(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function getPanelMotionProps(
  direction: 1 | -1,
  shouldReduceMotion: boolean,
) {
  const shift = shouldReduceMotion
    ? 0
    : direction * SETTING_MOTION_TOKENS.tabShiftPx;
  return {
    initial: {
      opacity: 0,
      x: shift,
      filter: SETTING_MOTION_TOKENS.panelBlur,
    },
    animate: {
      opacity: 1,
      x: 0,
      filter: 'blur(0px)',
      transition: SETTING_MOTION_TOKENS.panelEnter,
    },
    exit: {
      opacity: 0,
      x: -shift,
      filter: SETTING_MOTION_TOKENS.panelBlur,
      transition: SETTING_MOTION_TOKENS.panelLeave,
    },
  };
}

export function getIconSwapProps(shouldReduceMotion: boolean) {
  const scale = shouldReduceMotion ? 1 : SETTING_MOTION_TOKENS.iconScale;
  return {
    initial: { opacity: 0, scale, filter: SETTING_MOTION_TOKENS.iconBlur },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      transition: SETTING_MOTION_TOKENS.swap,
    },
    exit: {
      opacity: 0,
      scale,
      filter: SETTING_MOTION_TOKENS.iconBlur,
      transition: SETTING_MOTION_TOKENS.swap,
    },
  };
}

export function getPressMotionProps(
  enabled: boolean,
  shouldReduceMotion: boolean,
) {
  return {
    initial: { transform: 'scale(1)' },
    whileTap:
      enabled && !shouldReduceMotion
        ? { transform: `scale(${SETTING_MOTION_TOKENS.pressScale})` }
        : undefined,
    transition: SETTING_MOTION_TOKENS.springPress,
  };
}
