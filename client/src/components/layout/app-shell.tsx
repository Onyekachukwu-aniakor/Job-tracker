// Responsive app frame:
//   ≥1280px  dark rounded sidebar with labels (xl)
//   768–1279 dark 76px icon rail with tooltips (md)
//   <768px   top bar + floating bottom tab bar with a central "Add" button
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import {
  BriefcaseBusiness,
  Building2,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useLogout, useMe } from '@/hooks/api';
import { Avatar } from '@/components/common';
import { LogoMark } from '@/components/logo';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CommandPalette } from './command-palette';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/jobs', label: 'All jobs', icon: BriefcaseBusiness },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/cover-letters', label: 'Cover letters', icon: FileText },
];

function UserMenu({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  if (!user) return null;

  const onLogout = () =>
    logout.mutate(undefined, {
      onSuccess: () => toast.success('Logged out. See you soon!'),
      onSettled: () => navigate('/login', { replace: true }),
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-full text-left transition-colors',
            compact ? 'p-0' : 'w-full p-2 pr-4',
            !compact && (dark ? 'bg-sand-800 hover:bg-sand-700' : 'bg-background hover:bg-sand-200'),
          )}
        >
          <Avatar name={user.name} className="bg-sage-200 text-sage-800" />
          {!compact && (
            <span className="flex min-w-0 flex-col">
              <span className={cn('truncate text-[13px] font-bold', dark && 'text-cream')}>{user.name}</span>
              <span className={cn('truncate text-xs', dark ? 'text-sand-400' : 'text-sand-700')}>{user.email}</span>
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={compact ? 'bottom' : 'top'} className="w-60 rounded-3xl p-2">
        <DropdownMenuLabel className="flex flex-col px-3">
          <span className="font-bold">{user.name}</span>
          <span className="truncate text-xs font-normal text-sand-700">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="rounded-full px-3 py-2">
          <Link to="/cover-letters">
            <FileText strokeWidth={2.75} /> Cover letters
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onLogout} className="rounded-full px-3 py-2 text-destructive focus:text-destructive">
          <LogOut strokeWidth={2.75} /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Active state is computed here (not via NavLink's className function) because
 *  TooltipTrigger's asChild merges className as a string. */
function SideNavItem({ item }: { item: NavItem }) {
  const active = !!useMatch({ path: item.to, end: !!item.end });
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={item.to}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex items-center gap-3 rounded-full transition-colors',
            'size-12 justify-center xl:h-11 xl:w-auto xl:justify-start xl:px-4',
            active ? 'bg-cream font-bold text-ink' : 'text-sand-400 hover:bg-sand-800 hover:text-cream',
          )}
        >
          <item.icon className="size-5 shrink-0" strokeWidth={2.75} />
          <span className="hidden text-sm xl:inline">{item.label}</span>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" className="xl:hidden">
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

function SideNav() {
  return (
    <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] shrink-0 flex-col gap-2 rounded-4xl bg-ink px-3 py-5 text-cream md:flex md:w-[76px] xl:w-[248px] xl:px-4 xl:py-6">
      <Link to="/" className="mb-5 flex items-center gap-3 self-center xl:self-start xl:px-2" aria-label="Job Tracker home">
        <LogoMark />
        <span className="hidden font-heading text-xl xl:inline">Job Tracker</span>
      </Link>
      <nav aria-label="Main" className="flex flex-col items-center gap-1.5 xl:items-stretch">
        {NAV.map((item) => (
          <SideNavItem key={item.to} item={item} />
        ))}
      </nav>
      <div className="mt-auto flex justify-center xl:block">
        <div className="xl:hidden">
          <UserMenu compact />
        </div>
        <div className="hidden xl:block">
          <UserMenu dark />
        </div>
      </div>
    </aside>
  );
}

function BottomNav() {
  const items = [NAV[0], NAV[1], null, NAV[2], NAV[3]] as const;
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-3 bottom-3 z-40 rounded-full bg-ink shadow-soft-lg md:hidden"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {items.map((item) =>
          item ? (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={item.label}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px] font-semibold transition-colors',
                  isActive ? 'text-cream' : 'text-sand-500',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn('grid h-7 w-12 place-items-center rounded-full', isActive && 'bg-sand-800')}>
                    <item.icon className="size-5" strokeWidth={2.75} />
                  </span>
                  {item.label.replace('All jobs', 'Jobs')}
                </>
              )}
            </NavLink>
          ) : (
            <Link
              key="add"
              to="/jobs/new"
              aria-label="Add job"
              className="-mt-7 grid size-14 place-items-center rounded-full bg-terracotta text-cream shadow-soft-lg ring-4 ring-cream active:bg-terracotta-700"
            >
              <Plus className="size-6" strokeWidth={2.75} />
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

export function AppShell() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();

  // ⌘K / Ctrl+K opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll to top on page change.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] gap-4 p-0 md:gap-6 md:p-4">
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-cream/90 px-4 py-3 backdrop-blur md:static md:bg-transparent md:px-2 md:pt-2 md:pb-0 md:backdrop-blur-none">
          <Link to="/" className="flex items-center gap-2 md:hidden" aria-label="Job Tracker home">
            <LogoMark className="size-8" />
            <span className="font-heading text-lg">Job Tracker</span>
          </Link>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="ml-auto hidden h-11 w-full max-w-sm cursor-pointer items-center gap-2.5 rounded-full bg-surface px-4 text-sm text-sand-700 transition-colors hover:bg-sand-300/60 md:ml-0 md:flex"
          >
            <Search className="size-4" strokeWidth={2.75} />
            Search jobs, companies, notes
            <kbd className="ml-auto rounded-md bg-cream px-2 py-0.5 text-[11px] font-bold">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <Button
            variant="secondary"
            size="icon"
            className="ml-auto md:hidden"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search"
          >
            <Search strokeWidth={2.75} />
          </Button>
          <div className="md:hidden">
            <UserMenu compact />
          </div>
          <Button asChild className="ml-auto hidden md:inline-flex">
            <Link to="/jobs/new">
              <Plus strokeWidth={2.75} /> Add job
            </Link>
          </Button>
        </header>

        <main className="flex flex-1 flex-col px-4 pt-2 pb-28 md:px-2 md:pt-6 md:pb-8">
          <Outlet />
        </main>
      </div>
      <BottomNav />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
