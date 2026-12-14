import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Clock3,
  Folder,
  Home,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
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

  const storage = data?.storage;
  const totalMb = storage?.totalStorage ?? 0;
  const usedMb = storage?.usedStorage ?? 0;
  const percent =
    totalMb > 0 ? Math.min(100, Math.round((usedMb / totalMb) * 100)) : 0;

  return (
    <Card size="sm" className="bg-card/60">
      <CardHeader className="pb-0">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Home aria-hidden className="size-4 text-primary" />
          Storage
          <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
            {isPending ? '—' : `${percent}%`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Progress value={percent} />
        <p className="text-xs text-muted-foreground">
          {isPending ? (
            'Loading storage…'
          ) : (
            <>
              You&apos;ve used{' '}
              <span className="font-medium text-foreground tabular-nums">
                {mbToGb(usedMb)} GB
              </span>{' '}
              of{' '}
              <span className="font-medium text-foreground tabular-nums">
                {mbToGb(totalMb)} GB
              </span>{' '}
              total storage.
            </>
          )}
        </p>
      </CardContent>
      <CardFooter className="pt-0">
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
            'w-full cursor-pointer transition-colors active:translate-y-0',
          )}
        >
          Upgrade Plan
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
