// Animate UI tokens mapped from .agents/skills/animate-ui/references/tokens.md
export const UPLOAD_MOTION_TOKENS = {
  springPress: {
    type: 'spring' as const,
    stiffness: 550,
    damping: 30,
    restSpeed: 10,
  },
  springReflow: {
    type: 'spring' as const,
    stiffness: 500,
    damping: 40,
  },
  springToast: {
    type: 'spring' as const,
    stiffness: 280,
    damping: 24,
  },
  springSelection: {
    type: 'spring' as const,
    stiffness: 300,
    damping: 30,
  },
  springHighlight: {
    type: 'spring' as const,
    stiffness: 500,
    damping: 40,
  },
  disclosure: {
    duration: 0.35,
    ease: [0.215, 0.61, 0.355, 1] as const,
  },
  fade: {
    duration: 0.2,
    ease: [0.23, 1, 0.32, 1] as const,
  },
  panelIn: {
    duration: 0.24,
    ease: [0.25, 0.1, 0.35, 1] as const,
  },
  panelOut: {
    duration: 0.15,
    ease: [0, 0, 0.58, 1] as const,
  },
  pressScale: 0.985,
  toastScale: 0.98,
  blurDisclosure: 'blur(2px)',
  blurSurface: 'blur(4px)',
  blurPanel: 'blur(5px)',
} as const;

export function getUploadPressProps(
  enabled: boolean,
  shouldReduceMotion: boolean,
) {
  return {
    initial: { transform: 'scale(1)' },
    whileTap:
      enabled && !shouldReduceMotion
        ? { transform: `scale(${UPLOAD_MOTION_TOKENS.pressScale})` }
        : undefined,
    transition: UPLOAD_MOTION_TOKENS.springPress,
  };
}

export function getStageSwapProps(shouldReduceMotion: boolean) {
  return {
    initial: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : 6,
      filter: UPLOAD_MOTION_TOKENS.blurPanel,
    },
    animate: {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: UPLOAD_MOTION_TOKENS.panelIn,
    },
    exit: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : -6,
      filter: UPLOAD_MOTION_TOKENS.blurPanel,
      transition: UPLOAD_MOTION_TOKENS.panelOut,
    },
  };
}

export function getDisclosureMotionProps(shouldReduceMotion: boolean) {
  const collapsed = {
    height: 0,
    opacity: 0,
    filter: UPLOAD_MOTION_TOKENS.blurDisclosure,
  };
  const expanded = {
    height: 'auto',
    opacity: 1,
    filter: 'blur(0px)',
    transitionEnd: { filter: 'none' },
  };
  return {
    initial: shouldReduceMotion
      ? { opacity: 0, filter: UPLOAD_MOTION_TOKENS.blurDisclosure }
      : collapsed,
    animate: shouldReduceMotion
      ? { opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }
      : expanded,
    exit: shouldReduceMotion
      ? { opacity: 0, filter: UPLOAD_MOTION_TOKENS.blurDisclosure }
      : collapsed,
    transition: UPLOAD_MOTION_TOKENS.disclosure,
  };
}

export type FileWithRelativePath = File & { filepath?: string };

export function getRelativeFilepath(file: File): string {
  return (file as FileWithRelativePath).filepath || file.name;
}
