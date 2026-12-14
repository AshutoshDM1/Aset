import { Monitor, Moon, Sun } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';
import { SETTING_MOTION_TOKENS } from '../settingMotion';

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
] as const;

/** Segmented appearance selector synced with the app theme provider. */
export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;

  return (
    <div
      role="group"
      aria-label="App Appearance"
      className="inline-flex items-center self-start sm:self-auto rounded-lg bg-muted/60 p-0.5 border border-border/60"
    >
      {THEME_OPTIONS.map((item) => {
        const Icon = item.icon;
        const isSelected = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => setTheme(item.id)}
            className={cn(
              'relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background',
              isSelected
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {isSelected && (
              <motion.span
                layoutId="profile-theme-pill"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : SETTING_MOTION_TOKENS.springSelection
                }
                className="absolute inset-0 rounded-md bg-background shadow-xs border border-border/60"
              />
            )}
            <Icon className="relative z-10 size-3.5 shrink-0" />
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
