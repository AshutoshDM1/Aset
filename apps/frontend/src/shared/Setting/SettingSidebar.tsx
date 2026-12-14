// SettingSidebar.tsx
// The fixed left-nav panel of the settings dialog.
// Add new tabs here as { id, label } entries — nothing else changes.

import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { useSettingStore, type SettingTab } from './Storage/settingStore';
import { SETTING_MOTION_TOKENS } from './settingMotion';

const NAV_ITEMS: { id: SettingTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'storage', label: 'Storage' },
  { id: 'byok', label: 'BYOK (R2)' },
  { id: 'developer', label: 'Developer SDK' },
  { id: 'decoding', label: 'Video Decoding' },
  { id: 'thumbnails', label: 'Thumbnails' },
];

export function SettingSidebar() {
  return (
    <MotionConfig reducedMotion="user">
      <SettingSidebarContent />
    </MotionConfig>
  );
}

function SettingSidebarContent() {
  const { activeTab, setActiveTab } = useSettingStore();
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <aside
      className="
      flex flex-row overflow-x-auto sm:overflow-x-visible
      sm:flex-col sm:w-44 sm:shrink-0
      border-b sm:border-b-0 sm:border-r border-border/50
      py-2 sm:py-4 px-2 gap-0.5 shrink-0
      scrollbar-none
    "
      style={{
        scrollbarWidth: 'none',
      }}
    >
      {NAV_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={cn(
              'relative shrink-0 sm:w-full text-left text-sm px-3 py-1.5 sm:py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background',
              isActive
                ? 'text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
            )}
          >
            {isActive && (
              <motion.span
                layoutId="setting-sidebar-active-pill"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : SETTING_MOTION_TOKENS.springSelection
                }
                className="absolute inset-0 rounded-lg bg-muted"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </aside>
  );
}
