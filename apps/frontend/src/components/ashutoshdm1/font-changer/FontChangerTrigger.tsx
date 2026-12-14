'use client';

import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  TextFontIcon,
  AiContentGenerator02Icon,
} from '@hugeicons/core-free-icons';
import { cn } from '@/lib/utils';
import type { FontChangerTriggerProps } from './types';

interface FontTooltipProps {
  selectedFont: string;
  className?: string;
}

function FontTooltip({ selectedFont, className }: FontTooltipProps) {
  return (
    <motion.div
      layout
      transition={{ type: 'spring', damping: 20, stiffness: 300 }}
      className={cn(
        'absolute -top-8 left-1/2 -translate-x-1/2 pointer-events-none select-none z-50 flex flex-col items-center',
        className,
      )}
    >
      <div className="relative px-2.5 py-1 rounded-md bg-foreground text-background text-[11px] font-medium shadow-md flex items-center justify-center overflow-hidden min-w-11 max-w-37.5 leading-tight">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={selectedFont}
            initial={{ x: 9, opacity: 0, filter: 'blur(2px)' }}
            animate={{ x: 0, opacity: 1, filter: 'blur(0px)' }}
            exit={{ x: -9, opacity: 0, filter: 'blur(2px)' }}
            transition={{ type: 'spring', damping: 16, stiffness: 280 }}
            style={{ fontFamily: `"${selectedFont}", sans-serif` }}
            className="block truncate whitespace-nowrap text-center"
          >
            {selectedFont}
          </motion.span>
        </AnimatePresence>
      </div>
      {/* Downward pointing tooltip arrow */}
      <div className="-mt-1 size-1.5 rotate-45 bg-foreground rounded-[0.5px]" />
    </motion.div>
  );
}

export default function FontChangerTrigger({
  onClick,
  isNavEnabled,
  selectedFont,
  onPrevFont,
  onNextFont,
  className,
  variant = 'fixed',
}: FontChangerTriggerProps) {
  if (variant === 'inline') {
    if (!isNavEnabled) {
      return (
        <div className="relative inline-flex group">
          <button
            onClick={onClick}
            type="button"
            aria-label="Customize Typography"
            className={cn(
              'size-9 rounded-full border border-border/80 bg-background/80 backdrop-blur-md shadow-sm',
              'flex items-center justify-center text-foreground hover:bg-muted/70 active:scale-95 transition-all cursor-pointer',
              className,
            )}
          >
            <HugeiconsIcon icon={TextFontIcon} className="size-[1.15rem]" />
          </button>
          <FontTooltip
            selectedFont={selectedFont}
            className="opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150"
          />
        </div>
      );
    }

    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 p-1 rounded-full border border-border/80 bg-background/80 backdrop-blur-md shadow-sm select-none relative',
          className,
        )}
      >
        <FontTooltip selectedFont={selectedFont} />

        <button
          onClick={onPrevFont}
          type="button"
          aria-label="Previous font"
          title="Previous font"
          className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all cursor-pointer"
        >
          <ChevronLeft className="size-3.5" />
        </button>

        <button
          onClick={onClick}
          type="button"
          aria-label="Open Typography Studio"
          className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-foreground active:scale-90 transition-all cursor-pointer"
        >
          <HugeiconsIcon icon={TextFontIcon} className="size-4" />
        </button>

        <button
          onClick={onNextFont}
          type="button"
          aria-label="Next font"
          title="Next font"
          className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all cursor-pointer"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    );
  }

  // Floating trigger docked at bottom
  if (!isNavEnabled) {
    return (
      <div className="fixed bottom-5 right-16 z-40 group">
        <motion.button
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 320 }}
          onClick={onClick}
          type="button"
          aria-label="Open Typography Studio"
          className={cn(
            'size-10 rounded-full select-none cursor-pointer',
            'border border-border/80 bg-background/90 backdrop-blur-md shadow-lg shadow-black/5 dark:shadow-black/30',
            'flex items-center justify-center text-foreground hover:border-foreground/30 hover:scale-105 active:scale-95 transition-all duration-200',
            className,
          )}
        >
          <HugeiconsIcon
            icon={AiContentGenerator02Icon}
            className="size-[1.15rem]"
          />
        </motion.button>
        <FontTooltip
          selectedFont={selectedFont}
          className="opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150"
        />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', damping: 22, stiffness: 300 }}
      className={cn(
        'fixed bottom-5 right-16 z-40 flex items-center gap-1 p-1 rounded-full select-none',
        'border border-border/80 bg-background/90 backdrop-blur-md shadow-lg shadow-black/5 dark:shadow-black/30',
        'text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-all duration-200',
        className,
      )}
    >
      {/* Permanent tooltip UI with sliding text motion on font changes */}
      <FontTooltip selectedFont={selectedFont} />

      <button
        onClick={onPrevFont}
        type="button"
        aria-label="Previous font"
        title="Previous font"
        className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all cursor-pointer"
      >
        <ChevronLeft className="size-3.5" />
      </button>

      <button
        onClick={onClick}
        type="button"
        aria-label="Open Typography Studio"
        className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-foreground active:scale-90 transition-all cursor-pointer"
      >
        <HugeiconsIcon icon={AiContentGenerator02Icon} className="size-4" />
      </button>

      <button
        onClick={onNextFont}
        type="button"
        aria-label="Next font"
        title="Next font"
        className="size-7 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground active:scale-90 transition-all cursor-pointer"
      >
        <ChevronRight className="size-3.5" />
      </button>
    </motion.div>
  );
}
