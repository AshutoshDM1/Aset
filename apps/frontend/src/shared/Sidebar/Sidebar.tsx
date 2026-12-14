import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Clock3,
  Folder,
  HardDrive,
  KeyRound,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { GoogleDrive, MapArrowUp } from 'reicon-react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import * as React from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import Logo from '@/shared/Navbar/Logo';
import { useBillingStore } from '@/store/billingStore';
import { useSettingStore } from '@/shared/Setting/Storage/settingStore';
import { trpc } from '@/utils/trpc';

// Animate UI tokens scaled by tempo = 0.7 (30% snappier; stiffness / tempo², damping / tempo, duration * tempo)
const SIDEBAR_MOTION = {
  springSelection: { type: 'spring' as const, stiffness: 612, damping: 43 },
  springPress: {
    type: 'spring' as const,
    stiffness: 1122,
    damping: 43,
    restSpeed: 10,
  },
  disclosure: {
    duration: 0.245,
    ease: [0.215, 0.61, 0.355, 1] as const,
  },
  pressScale: 0.97,
  blurDisclosure: 'blur(2px)',
};

type SidebarItem = {
  label: string;
  href: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
};

const SIDEBAR_ITEMS: SidebarItem[] = [
  { label: 'My Files', href: '/dashboard/my-files', icon: Folder },
  { label: 'Shared with me', href: '/dashboard/shared', icon: Users },
  { label: 'Recent', href: '/dashboard/recent', icon: Clock3 },
  { label: 'Starred', href: '/dashboard/starred', icon: Star },
  { label: 'Trash', href: '/dashboard/trash', icon: Trash2 },
];

function SidebarNavItem({
  item,
  shouldReduceMotion,
}: {
  item: SidebarItem;
  shouldReduceMotion: boolean;
}) {
  const Icon = item.icon;
  const location = useLocation();
  const isActive =
    item.href === '/dashboard'
      ? location.pathname === '/dashboard' ||
        location.pathname === '/dashboard/'
      : item.href === '/dashboard/my-files'
        ? location.pathname.startsWith('/dashboard/my-files') ||
          location.pathname.startsWith('/dashboard/folder')
        : location.pathname.startsWith(item.href);

  return (
    <NavLink
      to={item.href}
      className={cn(
        'relative flex items-center gap-2.5 px-3 py-2 rounded-2xl text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar',
        isActive
          ? 'text-primary-foreground'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted',
      )}
    >
      {isActive && (
        <motion.span
          layoutId="sidebar-nav-active-pill"
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : SIDEBAR_MOTION.springSelection
          }
          className="absolute inset-0 rounded-2xl bg-primary shadow-xs"
        />
      )}
      <Icon aria-hidden className="relative z-10 size-4 ml-1 shrink-0" />
      <span className="relative z-10 truncate">{item.label}</span>
    </NavLink>
  );
}

const MB_PER_GB = 1024;

function mbToGb(valueMb: number) {
  return (valueMb / MB_PER_GB).toFixed(2);
}

function SidebarStorageCard({
  shouldReduceMotion,
}: {
  shouldReduceMotion: boolean;
}) {
  const { data, isPending } = useQuery(trpc.user.me.queryOptions());
  const openPricing = useBillingStore((state) => state.openPricing);
  const openByokDialog = useSettingStore((state) => state.openByokDialog);

  const storage = data?.storage;
  const isCustomR2 = Boolean(storage?.isCustomR2);
  const totalMb = storage?.totalStorage ?? 0;
  const usedMb = storage?.usedStorage ?? 0;
  const percent =
    totalMb > 0 ? Math.min(100, Math.round((usedMb / totalMb) * 100)) : 0;

  const isNearLimit = !isCustomR2 && percent >= 80;

  return (
    <Card size="sm" className="bg-card/60 border-border/70">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center gap-2 text-sm">
          <GoogleDrive size={16} />
          Storage
          {isPending ? (
            <span className="ml-auto text-xs font-normal text-muted-foreground">
              —
            </span>
          ) : isCustomR2 ? (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              BYO-R2
            </span>
          ) : (
            <span
              className={cn(
                'ml-auto text-xs font-medium tabular-nums',
                isNearLimit ? 'text-amber-500' : 'text-muted-foreground',
              )}
            >
              {percent}%
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {!isCustomR2 && (
          <Progress
            value={percent}
            className={cn(
              'h-1.5',
              percent >= 95 &&
                '*:data-[slot=progress-indicator]:bg-destructive',
              percent >= 80 &&
                percent < 95 &&
                '*:data-[slot=progress-indicator]:bg-amber-500',
            )}
          />
        )}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {isPending ? (
            'Loading storage…'
          ) : isCustomR2 ? (
            <>
              <span className="font-medium text-foreground tabular-nums">
                {mbToGb(usedMb)} GB
              </span>{' '}
              stored in your{' '}
              <span className="font-medium text-foreground">Cloudflare R2</span>{' '}
              bucket.
            </>
          ) : (
            <>
              <span className="font-medium text-foreground tabular-nums">
                {mbToGb(usedMb)} GB
              </span>{' '}
              of{' '}
              <span className="font-medium text-foreground tabular-nums">
                {mbToGb(totalMb)} GB
              </span>{' '}
              free storage used.
            </>
          )}
        </p>
      </CardContent>
      <CardFooter className="pt-0 flex flex-col gap-2">
        <motion.button
          type="button"
          onClick={() => openPricing('monthly')}
          initial={{ transform: 'scale(1)' }}
          whileTap={
            shouldReduceMotion
              ? undefined
              : { transform: `scale(${SIDEBAR_MOTION.pressScale})` }
          }
          transition={SIDEBAR_MOTION.springPress}
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'sm' }),
            'w-full cursor-pointer transition-all active:translate-y-0 gap-1.5 font-medium shadow-xs',
          )}
        >
          <MapArrowUp size={20} /> Upgrade Plan
        </motion.button>
        <p className="-my-1">or</p>
        <motion.button
          type="button"
          onClick={openByokDialog}
          initial={{ transform: 'scale(1)' }}
          whileTap={
            shouldReduceMotion
              ? undefined
              : { transform: `scale(${SIDEBAR_MOTION.pressScale})` }
          }
          transition={SIDEBAR_MOTION.springPress}
          className={cn(
            'w-full flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer',
            isCustomR2
              ? 'border-emerald-500/30 bg-emerald-500/5 text-foreground hover:bg-emerald-500/10'
              : 'border-dashed border-border hover:border-primary/40 bg-background/60 hover:bg-muted/50 text-foreground',
          )}
        >
          <span className="flex items-center gap-1.5">
            {isCustomR2 ? (
              <HardDrive aria-hidden className="size-3.5 text-emerald-500" />
            ) : (
              <KeyRound aria-hidden className="size-3.5 text-primary" />
            )}
            <span>{isCustomR2 ? 'Manage R2 Keys' : 'Use Own R2 Keys'}</span>
          </span>
        </motion.button>
      </CardFooter>
    </Card>
  );
}

interface SidebarFolderListProps {
  label: string;
  href: string;
  color: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

export function SidebarFolderList({
  label,
  href,
  color,
  icon,
}: SidebarFolderListProps) {
  const Icon = icon;
  return (
    <NavLink
      to={href}
      className={({ isActive }) =>
        cn(
          'mx-4 flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/70',
          isActive && 'bg-muted text-foreground font-medium',
        )
      }
    >
      <span
        aria-hidden
        className={cn(
          'size-2 shrink-0 rounded-full ring-2 ring-background',
          color,
        )}
      />
      <Icon aria-hidden className="size-4 shrink-0 opacity-70" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

const FOLDER_COLORS = [
  'bg-blue-500',
  'bg-green-500',
  'bg-pink-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-rose-500',
  'bg-cyan-500',
];

export default function Sidebar({ className }: { className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <SidebarContent className={className} />
    </MotionConfig>
  );
}

function SidebarContent({ className }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { data: folders, isPending: foldersPending } = useQuery(
    trpc.folder.list.queryOptions({ parentId: null }),
  );
  const [isFoldersCollapsed, setIsFoldersCollapsed] = React.useState(false);

  const collapsedDisclosure = shouldReduceMotion
    ? { opacity: 0, filter: SIDEBAR_MOTION.blurDisclosure }
    : { height: 0, opacity: 0, filter: SIDEBAR_MOTION.blurDisclosure };
  const expandedDisclosure = shouldReduceMotion
    ? {
        opacity: 1,
        filter: 'blur(0px)',
        transitionEnd: { filter: 'none' },
      }
    : {
        height: 'auto',
        opacity: 1,
        filter: 'blur(0px)',
        transitionEnd: { filter: 'none' },
      };

  return (
    <aside
      className={cn(
        'flex h-dvh w-70 shrink-0 flex-col justify-between border-r bg-sidebar text-sidebar-foreground select-none',
        className,
      )}
    >
      <div>
        <Link to="/">
          <div className="flex gap-2 items-center px-7 mt-3">
            <Logo />
            <span className="text-2xl font-bold">Aset</span>
          </div>
        </Link>
        <div className="p-4 pr-8">
          <nav className="space-y-1 mt-2">
            {SIDEBAR_ITEMS.map((item) => (
              <SidebarNavItem
                key={item.href}
                item={item}
                shouldReduceMotion={shouldReduceMotion}
              />
            ))}
          </nav>
        </div>
        <div className="space-y-1 mt-2 px-4">
          <button
            type="button"
            aria-expanded={!isFoldersCollapsed}
            onClick={() => setIsFoldersCollapsed((prev) => !prev)}
            className="flex items-center justify-between w-full text-sm font-medium text-muted-foreground hover:text-foreground px-4 py-1.5 rounded-2xl hover:bg-muted/40 transition-colors cursor-pointer group outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
          >
            <span className="flex items-center gap-2">
              <Folder className="size-4 opacity-70" />
              Folders
            </span>
            <ChevronDown
              className={cn(
                'size-4 opacity-70 group-hover:opacity-100 transition-transform duration-[245ms] ease-[cubic-bezier(0.215,0.61,0.355,1)]',
                isFoldersCollapsed && '-rotate-90',
              )}
            />
          </button>

          <AnimatePresence initial={false}>
            {!isFoldersCollapsed && (
              <motion.div
                initial={collapsedDisclosure}
                animate={expandedDisclosure}
                exit={collapsedDisclosure}
                transition={SIDEBAR_MOTION.disclosure}
                style={{ overflow: 'hidden' }}
              >
                <div className="space-y-1 mt-1 pb-1">
                  {foldersPending ? (
                    <p className="px-7 py-1 text-xs text-muted-foreground">
                      Loading…
                    </p>
                  ) : folders && folders.length > 0 ? (
                    folders.map((item, index) => (
                      <SidebarFolderList
                        key={item.id}
                        label={item.name}
                        href={`/dashboard/folder/${item.id}`}
                        color={FOLDER_COLORS[index % FOLDER_COLORS.length]}
                        icon={Folder}
                      />
                    ))
                  ) : (
                    <p className="px-7 py-1 text-xs text-muted-foreground">
                      No folders yet
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="p-4">
        <SidebarStorageCard shouldReduceMotion={shouldReduceMotion} />
      </div>
    </aside>
  );
}
