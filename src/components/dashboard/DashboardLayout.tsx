import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Command,
  CreditCard,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Shield,
  Wallet,
  X,
} from 'lucide-react';
import { logoutAllSessions } from '@/services/api/portalApi';
import { markNotificationRead } from '@/services/firebase/bankingService';
import { BrandMark } from '@/components/BrandMark';
import { LanguageSelector } from '@/components/LanguageSelector';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { formatDateLocalized } from '@/utils/format';

export function DashboardLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userProfile = useAuthStore((s) => s.userProfile);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const notifications = useBankingStore((s) => s.notifications);
  const platformSettings = useBankingStore((s) => s.platformSettings);
  const openModal = useUIStore((s) => s.openModal);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems = [
    { to: '/dashboard', label: t('dashboard.overview'), icon: LayoutDashboard, end: true },
    { to: '/dashboard/accounts', label: t('dashboard.accounts'), icon: Wallet },
    { to: '/dashboard/transactions', label: t('dashboard.transactions'), icon: Receipt },
    { to: '/dashboard/loans', label: t('dashboard.loans'), icon: Landmark },
    { to: '/dashboard/payments', label: t('dashboard.payments'), icon: FileText },
    { to: '/dashboard/cards', label: t('dashboard.cards'), icon: CreditCard },
    { to: '/dashboard/settings', label: t('dashboard.settings'), icon: Settings },
  ];

  const handleLogout = async () => {
    await logoutAllSessions();
    navigate('/');
  };

  return (
    <div className="min-h-screen hct-ambient-canvas flex">
      {/* Desktop Liquid Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 hct-glass border-r border-white/75 z-30 no-print">
        <div className="h-16 px-5 flex items-center border-b border-slate-200/70">
          <BrandMark navigateTo="/dashboard" />
        </div>

        <nav aria-label="Client Portal Navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    isActive
                      ? 'hct-hero-gradient text-white shadow-md'
                      : 'text-slate-600 hover:bg-white/75 hover:text-[#0A2A5E]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => openModal('adminAuth')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#0A2A5E] hct-liquid-glass hover:bg-white transition-colors mt-4 cursor-pointer"
            >
              <Shield className="w-4 h-4 text-[#D4AF37]" />
              <span>Executive Console</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200/70 space-y-3">
          <button
            type="button"
            onClick={() => openModal('commandPalette')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg hct-liquid-glass text-xs text-slate-600 hover:text-[#0A2A5E] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Command className="w-3.5 h-3.5" /> Quick Search
            </span>
            <kbd className="font-mono text-[10px]">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-rose-700 hover:bg-rose-50/80 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('dashboard.signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 lg:hidden bg-slate-950/55 backdrop-blur-sm flex"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-72 max-w-[85vw] h-full hct-liquid-modal p-5 flex flex-col justify-between shadow-2xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <BrandMark navigateTo="/dashboard" />
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-4 p-3 rounded-xl hct-liquid-glass text-xs">
                  <p className="font-semibold text-slate-900 truncate">
                    {userProfile?.name}
                    {userProfile?.username ? ` (@${userProfile.username})` : ''}
                  </p>
                  <p className="text-slate-500 truncate mt-0.5">{userProfile?.email}</p>
                </div>

                <nav aria-label="Mobile Portal Navigation" className="mt-4 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                            isActive ? 'bg-[#0A2A5E] text-white' : 'text-slate-600 hover:bg-white/70'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openModal('adminAuth');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#0A2A5E] border border-slate-200 mt-3"
                    >
                      <Shield className="w-4 h-4 text-[#D4AF37]" />
                      <span>Executive Console</span>
                    </button>
                  )}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openModal('commandPalette');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
                >
                  <Command className="w-4 h-4" /> Quick Search
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" /> {t('dashboard.signOut')}
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 hct-glass border-b border-white/75 px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-4 no-print">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 hidden sm:block truncate">
              <span className="font-semibold text-slate-900">{userProfile?.tier || 'Private'} Client</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>USD Treasury Custody</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSelector compact />

            {/* Real-Time Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hct-liquid-glass hover:bg-white text-slate-700 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#06152D] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] hct-liquid-modal rounded-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Notifications</span>
                    <span className="text-[11px] text-slate-500">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read && userProfile) {
                              void markNotificationRead(userProfile.uid, n.id);
                            }
                            if (n.link) navigate(n.link);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.read ? 'bg-[#0A2A5E]/[0.03]' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.body}</p>
                          <p className="text-[10px] text-slate-400 font-mono mt-1">
                            {formatDateLocalized(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#0A2A5E] text-[#D4AF37] flex items-center justify-center text-xs font-bold shrink-0">
                {(userProfile?.name || 'C').slice(0, 1).toUpperCase()}
              </div>
              <div className="text-xs leading-tight max-w-[180px]">
                <p className="font-semibold text-slate-900 truncate">
                  {userProfile?.name}
                  {userProfile?.username ? ` (@${userProfile.username})` : ''}
                </p>
                <p className="text-slate-500 truncate">{userProfile?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-5">
          {(platformSettings.maintenanceMode || platformSettings.announcement) && (
            <div
              className={`rounded-xl px-4 py-3 text-xs border flex flex-wrap items-center justify-between gap-2 no-print ${
                platformSettings.maintenanceMode
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-[#0A2A5E]/5 border-[#0A2A5E]/15 text-[#0A2A5E]'
              }`}
            >
              <p className="font-medium">
                {platformSettings.maintenanceMode
                  ? 'Scheduled Maintenance Notice: Some automated clearing windows may experience brief holds.'
                  : platformSettings.announcement}
              </p>
              <span className="font-mono text-[11px] opacity-80">{platformSettings.bankName}</span>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
