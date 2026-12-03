import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { LANGUAGES, LANGUAGE_NAMES, type Language, useLocale } from '@/i18n';
import { useAccountLanguage, useLanguagePreference } from '@/lib/language';
import { useMe } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { type ThemePreference, useThemeStore } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  BadgePercent,
  BarChart3,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  ScrollText,
  ShieldCheck,
  Store,
  UserRound,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { lastRestaurant } from '@/lib/last-restaurant';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useNavigate, useParams } from 'react-router';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end={item.end ?? false}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-inverse text-inverse-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            <item.icon className="size-4.5" aria-hidden />
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { rid } = useParams();
  const navigate = useNavigate();
  const me = useMe();
  const restaurants = [...(me.data?.memberships ?? [])].sort((a, b) =>
    a.restaurant.name.localeCompare(b.restaurant.name),
  );
  const base = rid ? `/r/${rid}` : null;
  useEffect(() => {
    if (rid) lastRestaurant.set(rid);
  }, [rid]);
  const restaurantNav: NavItem[] = base
    ? [
        { to: base, label: t('nav.overview'), icon: LayoutDashboard, end: true },
        { to: `${base}/orders`, label: t('nav.orders'), icon: ClipboardList },
        { to: `${base}/menu`, label: t('nav.menu'), icon: UtensilsCrossed },
        { to: `${base}/analytics`, label: t('nav.analytics'), icon: BarChart3 },
        { to: `${base}/promotions`, label: t('nav.promotions'), icon: BadgePercent },
        { to: `${base}/team`, label: t('nav.team'), icon: Users },
        { to: `${base}/restaurant`, label: t('nav.restaurant'), icon: Store },
        { to: `${base}/subscription`, label: t('nav.subscription'), icon: CreditCard },
      ]
    : [];
  const platformNav: NavItem[] = [
    { to: '/platform', label: t('nav.platformOverview'), icon: ShieldCheck, end: true },
    { to: '/platform/restaurants', label: t('nav.restaurants'), icon: Store },
    { to: '/platform/users', label: t('nav.users'), icon: UserRound },
    { to: '/platform/audit', label: t('nav.audit'), icon: ScrollText },
  ];
  return (
    <nav aria-label={t('nav.main')} className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-2.5 px-2">
        <img src="/logo-mark.svg" alt="" className="size-9" />
        <div>
          <p className="font-display text-lg font-extrabold leading-none">pickuply</p>
          <p className="text-xs text-muted-foreground">{t('app.tagline')}</p>
        </div>
      </div>
      {restaurants.length > 0 ? (
        <Select
          value={rid ?? ''}
          onValueChange={(v) => {
            void navigate(`/r/${v}`);
            onNavigate?.();
          }}
        >
          <SelectTrigger className="w-full" aria-label={t('nav.restaurant')}>
            <SelectValue placeholder={t('nav.restaurant')} />
          </SelectTrigger>
          <SelectContent>
            {restaurants.map((m) => (
              <SelectItem key={m.restaurant.id} value={m.restaurant.id}>
                {m.restaurant.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {restaurantNav.length > 0 ? (
        <NavList items={restaurantNav} {...(onNavigate ? { onNavigate } : {})} />
      ) : null}
      {me.data?.platformRole === 'SUPER_ADMIN' ? (
        <div className="space-y-2">
          <p className="px-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('nav.platform')}
          </p>
          <NavList items={platformNav} {...(onNavigate ? { onNavigate } : {})} />
        </div>
      ) : null}
    </nav>
  );
}

function UserMenu() {
  const { t } = useTranslation();
  const { lang } = useLocale();
  const changeLanguage = useLanguagePreference();
  const me = useMe();
  const signOut = useSession((s) => s.signOut);
  const navigate = useNavigate();
  const theme = useThemeStore();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {me.data?.firstName.charAt(0) ?? '?'}
          </span>
          <span className="hidden text-sm sm:inline">
            {me.data ? `${me.data.firstName} ${me.data.lastName}` : ''}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{me.data?.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t('common.theme')}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={theme.preference}
          onValueChange={(v) => {
            theme.set(v as ThemePreference);
          }}
        >
          {(['system', 'light', 'dark'] as const).map((p) => (
            <DropdownMenuRadioItem key={p} value={p}>
              {t(`common.${p}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t('common.language')}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={lang}
          onValueChange={(v) => {
            changeLanguage(v as Language);
          }}
        >
          {LANGUAGES.map((l) => (
            <DropdownMenuRadioItem key={l} value={l} lang={l} dir="auto">
              {LANGUAGE_NAMES[l]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            void signOut().then(() => navigate('/login'));
          }}
        >
          <LogOut className="size-4 rtl:-scale-x-100" /> {t('common.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const { rtl } = useLocale();
  useAccountLanguage();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="hidden border-e bg-card lg:block">
        <div className="sticky top-0 h-dvh overflow-y-auto">
          <Sidebar />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label={t('nav.openMenu')}
              >
                <MenuIcon className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side={rtl ? 'right' : 'left'} className="w-72 p-0">
              <SheetTitle className="sr-only">{t('nav.openMenu')}</SheetTitle>
              <Sidebar
                onNavigate={() => {
                  setOpen(false);
                }}
              />
            </SheetContent>
          </Sheet>
          <div className="flex-1" />
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
