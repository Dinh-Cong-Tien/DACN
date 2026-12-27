import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogIn, ArrowRight, ChevronDown, Search } from 'lucide-react';
import { cn, ROLE_HOME, ROLE_LABEL } from '@/shared/utils';
import { useScrolled } from '@/shared/hooks';
import { useAuthStore } from '@/shared/stores/authStore';
import { useUiStore, toast } from '@/shared/stores/uiStore';
import { Logo, Button, Badge } from '@/shared/components/ui';
import { PUBLIC_NAV, STUDENT_NAV, STUDENT_TOOLS, type MenuLink } from './navConfig';
import { ThemeToggle } from './ThemeToggle';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NavIconTile, NavTopIcon } from './NavIcon';
import { useT } from '@/shared/i18n';
import { UserMenu } from './UserMenu';
import { useResolvedTheme } from '@/shared/stores/themeStore';
import { NotificationBell } from './NotificationBell';

/**
 * Header chung của toàn website (khách và học viên): logo · menu chính có icon 3D · tìm kiếm, thông báo, tài khoản.
 * - Trang chủ: header nằm đè lên hero (trong suốt khi chưa cuộn, kính mờ khi cuộn).
 * - Dưới lg: menu ngăn kéo; học viên có thêm thanh điều hướng đáy.
 */
export const SiteHeader: React.FC = () => {
  const scrolled = useScrolled(12);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAuth = useAuthStore((s) => s.isAuthenticated());
  const logout = useAuthStore((s) => s.logout);
  const setPalette = useUiStore((s) => s.setPalette);
  const isStudent = isAuth && user?.role === 'STUDENT';
  // Số thông báo chưa đọc (tự làm mới mỗi phút; khách chưa đăng nhập không gọi API)

  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    toast.info(t('Đã đăng xuất'), t('Hẹn gặp lại bạn!'));
    navigate('/');
  };

  // Trang chủ: header nằm đè lên hero (trong suốt khi chưa cuộn, kính mờ khi cuộn).
  // Chế độ tối → chữ sáng + giữ bảng màu gốc; chế độ sáng → header sáng như các trang khác.
  const isDark = useResolvedTheme() === 'dark';
  const t = useT();
  const overHero = location.pathname === '/';
  const onDarkHero = overHero && isDark;
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cn(
      'shrink-0 px-2 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all duration-200 inline-flex items-center gap-1',
      isActive ? (onDarkHero ? 'bg-white/10 text-amber-300' : 'bg-slate-900/[0.06] text-indigo-700') : onDarkHero ? 'text-slate-200 hover:bg-white/10 hover:text-white' : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-900'
    );

  // Mục con đang mở: khớp đúng đường dẫn, link có query thì khớp cả query (tránh /courses?exam=TOEIC sáng khi ở /courses/ngu-phap)
  const isHere = (to: string) => {
    const [path, query] = to.split('?');
    return location.pathname === path && (!query || location.search === `?${query}`);
  };

  const dropdown = (label: string, icon: React.ElementType | undefined, items: MenuLink[], active = false, className?: string) => (
    <div key={label} data-tour={`nav:${label}`} className={cn('relative shrink-0 group/menu', className)}>
      <button className={cn('px-2 py-2 rounded-xl text-sm font-bold flex items-center gap-1 transition whitespace-nowrap', active ? (onDarkHero ? 'bg-white/10 text-amber-300' : 'bg-slate-900/[0.06] text-indigo-700') : onDarkHero ? 'text-slate-200 hover:bg-white/10 hover:text-white' : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-900')}>
        <NavTopIcon icon={icon} />
        {t(label)}
        {items.some((i) => i.badge) && !active && <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />}
        <ChevronDown className="hidden xl:block w-3.5 h-3.5 transition-transform group-hover/menu:rotate-180" />
      </button>
      <div className="absolute left-0 top-full pt-2 opacity-0 translate-y-1 pointer-events-none group-hover/menu:opacity-100 group-hover/menu:translate-y-0 group-hover/menu:pointer-events-auto transition-all duration-200 z-50">
        <div className={cn('theme-native bg-white rounded-xl border border-slate-200 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.18)] p-1.5', items.some((i) => i.desc) ? 'w-[340px]' : 'w-64')}>
          {items.map((c, ci) => (
            <React.Fragment key={c.to}>
            {c.group && c.group !== items[ci - 1]?.group && (
              <p className={cn('px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400', ci > 0 ? 'mt-1.5 border-t border-slate-200 pt-2.5' : 'pt-1')}>{t(c.group)}</p>
            )}
            <NavLink to={c.to} end className={() => cn('group/item flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors', isHere(c.to) ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900')}>
              <NavIconTile icon={c.icon} active={isHere(c.to)} size={c.desc ? 'md' : 'sm'} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t(c.label)}</span>
                {c.desc && <span className="block truncate text-[12px] text-slate-500">{t(c.desc)}</span>}
              </span>
              {c.badge && (
                <Badge tone="violet" solid size="xs">
                  {c.badge}
                </Badge>
              )}
            </NavLink>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );

  // ===== Menu desktop: menu chính cho mọi người; học viên đi theo appTo (trang của học viên) =====
  const [studentPrimary] = STUDENT_NAV;
  const hrefOf = (i: { to?: string; appTo?: string }) => (isStudent && i.appTo) || i.to!;
  const here = location.pathname + location.search;
  const mainNav = PUBLIC_NAV.map((i) => {
    const children = i.children?.filter((c) => isStudent || !c.studentOnly).map((c) => ({ ...c, to: hrefOf(c) }));
    // Học viên: Lộ trình / Sổ tay lỗi sai / Lịch ôn / Tiến độ nằm đầu menu Công cụ
    return { ...i, to: hrefOf(i), children: isStudent && i.withStudentTools && children ? [...STUDENT_TOOLS, ...children.map((c) => ({ ...c, group: i.label }))] : children };
  });
  const desktopNav = mainNav.map((item) =>
    item.children ? (
      dropdown(item.label, item.icon, item.children, location.pathname === item.to || item.children.some((c) => here === c.to || (!c.to.includes('?') && location.pathname.startsWith(c.to))))
    ) : (
      <NavLink key={item.label} to={item.to} className={linkCls}>
        <NavTopIcon icon={item.icon} />
        {t(item.label)}
      </NavLink>
    )
  );

  // ===== Menu mobile (phẳng theo nhóm) =====
  const mobileGroups: { title?: string; items: MenuLink[] }[] = [
    { items: mainNav.filter((i) => !i.children).map((i) => ({ to: i.to, label: i.label, icon: i.icon })) },
    ...mainNav.filter((i) => i.children).map((i) => ({ title: i.label, items: i.children! })),
    // Học viên: thêm các nhóm học tập còn lại (bỏ mục đã có ở trên)
    ...(isStudent
      ? STUDENT_NAV.filter((g) => g.title !== 'Công cụ')
          .map((g) => ({ title: g.title, items: g.items.filter((it) => !mainNav.some((m) => m.to === it.to || m.children?.some((c) => c.to === it.to))) }))
          .filter((g) => g.items.length)
      : []),
  ];

  const bottomItems = isStudent ? studentPrimary.items.slice(0, 4) : [];

  return (
    <>
      <header
        className={cn(
          'top-0 z-40 transition-all duration-300 border-b',
          onDarkHero && 'keep-palette',
          overHero
            ? scrolled
              ? cn('fixed inset-x-0 backdrop-blur-xl', isDark ? 'bg-slate-950/75 max-lg:bg-slate-950 border-white/10' : 'bg-cream/90 max-lg:bg-cream border-slate-900/10')
              : 'absolute inset-x-0 bg-transparent border-transparent'
            : scrolled
              ? 'sticky bg-cream/80 max-lg:bg-cream backdrop-blur-xl border-slate-900/10'
              : 'sticky bg-transparent border-transparent'
        )}
      >
        <div className="max-w-7xl min-[1440px]:max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen((o) => !o)} className={cn('lg:hidden p-2 rounded-xl border-2', onDarkHero ? 'border-white/30 bg-white/10 text-white' : 'border-slate-900 bg-white')} aria-label={t('Menu')}>
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Logo size="md" dark={onDarkHero} to="/" />
          </div>

          <nav className="hidden lg:flex items-center gap-0.5">{desktopNav}</nav>

          <div className="flex items-center gap-1.5 md:gap-2">
            <LanguageSwitcher onDark={onDarkHero} className={cn(isAuth && 'hidden sm:block')} />
            <ThemeToggle onDark={onDarkHero} className={cn(isAuth && 'hidden sm:block')} />
            {isAuth && user ? (
              <>
                {/* Màn rộng: ô tìm kiếm có chữ gợi ý + phím tắt (nhìn ra ngay là ô tìm kiếm); màn hẹp hơn: nút kính lúp gọn */}
                <button
                  type="button"
                  onClick={() => setPalette(true)}
                  className={cn(
                    'hidden 2xl:inline-flex h-9 w-44 items-center gap-2 rounded-lg border px-3 text-left text-[13px] transition',
                    onDarkHero ? 'border-white/15 bg-transparent text-slate-300 hover:border-white/30 hover:bg-white/10 hover:text-white' : 'border-slate-900/15 bg-transparent text-slate-500 hover:border-slate-900/30 hover:bg-slate-900/5 hover:text-slate-700',
                  )}
                  data-tour="search"
                  aria-label={t('Tìm kiếm')}
                >
                  <Search className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{t('Tìm kiếm...')}</span>
                  <kbd className={cn('rounded border px-1.5 py-px font-sans text-[10px] font-semibold', onDarkHero ? 'border-white/15 text-slate-400' : 'border-slate-900/10 text-slate-400')}>Ctrl K</kbd>
                </button>
                <button data-tour="search" onClick={() => setPalette(true)} className={cn('hidden sm:inline-flex 2xl:hidden p-2 rounded-xl transition', onDarkHero ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-900/5')} aria-label={t('Tìm kiếm (Ctrl K)')} title={t('Tìm kiếm (Ctrl K)')}>
                  <Search className="w-5 h-5" />
                </button>
                {isStudent && (
                  <span data-tour="bell" className="inline-flex">
                    <NotificationBell allTo="/app/notifications" onDark={onDarkHero} />
                  </span>
                )}
                <UserMenu user={user} onLogout={handleLogout} onDark={onDarkHero} />
                {/* Cùng vị trí nút cam "Học thử miễn phí" của khách */}
                <Button to={isStudent ? '/#goc-hoc-tap' : ROLE_HOME[user.role]} variant="gradient" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />} className="hidden xl:inline-flex">
                  {t(isStudent ? 'Vào học' : 'Trang quản lý')}
                </Button>
              </>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                <Button to="/auth/login" variant="ghost" size="sm" leftIcon={<LogIn className="w-4 h-4" />} className={cn(onDarkHero && '!text-slate-200 hover:!bg-white/10 hover:!text-white')}>
                  <span className="sr-only xl:not-sr-only xl:whitespace-nowrap">{t('Đăng nhập')}</span>
                </Button>
                <Button to="/try" variant="gradient" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  {t('Học thử')}<span className="hidden xl:inline"> {t('miễn phí')}</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {open && (
          <div className="theme-native lg:hidden border-t-2 border-slate-900/10 bg-cream animate-fade-down max-h-[80vh] overflow-y-auto">
            <div className="px-4 py-4 space-y-4">
              {mobileGroups.map((g, gi) => (
                <div key={gi} className="space-y-1">
                  {g.title && <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">{t(g.title)}</p>}
                  {g.items.map((c) => (
                    <NavLink key={c.to} to={c.to} end={c.to === '/'} className={({ isActive }) => cn('flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold', isActive ? 'bg-slate-900/[0.06] text-indigo-700' : 'text-slate-700 hover:bg-slate-900/5')}>
                      <NavIconTile icon={c.icon} size="sm" />
                      <span className="flex-1">{t(c.label)}</span>
                      {c.badge && (
                        <Badge tone="violet" solid size="xs">
                          {c.badge}
                        </Badge>
                      )}
                    </NavLink>
                  ))}
                </div>
              ))}
              {isAuth && (
                <div className="flex items-center justify-between border-t border-slate-900/10 px-3 pt-3 sm:hidden">
                  <button type="button" onClick={() => setPalette(true)} className="inline-flex items-center gap-2 text-sm font-bold text-slate-700">
                    <Search className="w-4 h-4" /> {t('Tìm kiếm')}
                  </button>
                  <span className="flex items-center gap-1">
                    <LanguageSwitcher />
                    <ThemeToggle />
                  </span>
                </div>
              )}
              {!isAuth && (
                <div className="pt-3 flex gap-2">
                  <Button to="/auth/login" variant="outline" fullWidth>
                    {t('Đăng nhập')}
                  </Button>
                  <Button to="/try" variant="gradient" fullWidth>
                    {t('Học thử miễn phí')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Thanh điều hướng dưới cho học viên trên mobile */}
      {isStudent && bottomItems.length > 0 && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900 px-2 pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-5 h-16">
            {bottomItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors', isActive ? 'text-amber-300' : 'text-slate-400')}>
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-[64px]">{t(item.label)}</span>
                </NavLink>
              );
            })}
            <button onClick={() => setOpen(true)} className="flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-slate-400">
              <Menu className="w-5 h-5" />
              {t('Thêm')}
            </button>
          </div>
        </nav>
      )}
    </>
  );
};
