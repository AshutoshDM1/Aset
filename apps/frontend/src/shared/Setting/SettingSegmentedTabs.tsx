import { useRef, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { SETTING_MOTION_TOKENS } from './settingMotion';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  count: number;
}

interface SettingSegmentedTabsProps<T extends string> {
  tabs: readonly SegmentedTabItem<T>[];
  activeTab: T;
  onSelect: (tab: T) => void;
  layoutId: string;
  ariaLabel: string;
  idPrefix: string;
}

export function SettingSegmentedTabs<T extends string>({
  tabs,
  activeTab,
  onSelect,
  layoutId,
  ariaLabel,
  idPrefix,
}: SettingSegmentedTabsProps<T>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const tabRefs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let targetIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      targetIdx = (idx + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      targetIdx = (idx - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      targetIdx = 0;
    } else if (e.key === 'End') {
      targetIdx = tabs.length - 1;
    }
    if (targetIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[targetIdx].id;
      onSelect(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-lg bg-muted/60 p-0.5 border border-border/50"
    >
      {tabs.map((tab, idx) => {
        const isSelected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            id={`${idPrefix}-tab-${tab.id}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
              isSelected
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutId}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : SETTING_MOTION_TOKENS.springSelection
                }
                className="absolute inset-0 rounded-md bg-background shadow-xs border border-border/50"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{tab.label}</span>
              <span
                className={cn(
                  'text-[11px] tabular-nums',
                  isSelected
                    ? 'text-muted-foreground'
                    : 'text-muted-foreground/70',
                )}
              >
                {tab.count}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
