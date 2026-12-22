import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  CreditCard,
  Database,
  FileText,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  Receipt,
  Search,
  Settings,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  icon: typeof LayoutDashboard;
  action: () => void;
}

export function CommandPalette() {
  const navigate = useNavigate();
  const activeModal = useUIStore((s) => s.activeModal);
  const openModal = useUIStore((s) => s.openModal);
  const openAdminAuth = useUIStore((s) => s.openAdminAuth);
  const closeModal = useUIStore((s) => s.closeModal);
  const setChatOpen = useUIStore((s) => s.setChatOpen);
  const userProfile = useAuthStore((s) => s.userProfile);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isSupport = useAuthStore((s) => s.isSupport);
  const adminSessionToken = useAuthStore((s) => s.adminSessionToken);
  const [query, setQuery] = useState('');

  const open = activeModal === 'commandPalette';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) closeModal();
        else openModal('commandPalette');
      } else if (e.key === 'Escape' && open) {
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, openModal, closeModal]);

  const items: CommandItem[] = useMemo(() => {
    const list: CommandItem[] = [];
    const goToExecutive = (path: string) => {
      if (adminSessionToken) navigate(path);
      else openAdminAuth(path);
    };
    if (userProfile?.kycStatus === 'approved') {
      list.push(
        { id: 'ov', label: 'Dashboard Overview', section: 'Navigation', icon: LayoutDashboard, action: () => navigate('/dashboard') },
        { id: 'ac', label: 'USD Accounts & Statements', section: 'Navigation', icon: Wallet, action: () => navigate('/dashboard/accounts') },
        { id: 'tx', label: 'Transaction Ledger', section: 'Navigation', icon: Receipt, action: () => navigate('/dashboard/transactions') },
        { id: 'ln', label: 'Loans & Credit Facilities', section: 'Navigation', icon: Landmark, action: () => navigate('/dashboard/loans') },
        { id: 'py', label: 'Bills & Scheduled Payees', section: 'Navigation', icon: FileText, action: () => navigate('/dashboard/payments') },
        { id: 'cd', label: 'Virtual & Private Cards', section: 'Navigation', icon: CreditCard, action: () => navigate('/dashboard/cards') },
        { id: 'st', label: 'Security & Profile Settings', section: 'Navigation', icon: Settings, action: () => navigate('/dashboard/settings') },
        { id: 'tr', label: 'New USD Wire or ACH Transfer', section: 'Quick Actions', icon: ArrowRightLeft, action: () => openModal('transfer') },
        { id: 'dp', label: 'Deposit USD Funds', section: 'Quick Actions', icon: Wallet, action: () => openModal('deposit') },
        { id: 'ch', label: 'Open Private Client Support Chat', section: 'Concierge', icon: MessageSquare, action: () => setChatOpen(true) }
      );
    } else {
      list.push(
        { id: 'hm', label: 'Heritage Capital Trust Home', section: 'Public', icon: Landmark, action: () => navigate('/') },
        { id: 'cp', label: 'Banking Capabilities & Modeler', section: 'Public', icon: ArrowRightLeft, action: () => navigate('/capabilities') },
        { id: 'pl', label: 'Account Tiers & Yield Estimator', section: 'Public', icon: Wallet, action: () => navigate('/plans') },
        { id: 'sc', label: 'Custody Security & Governance', section: 'Public', icon: Shield, action: () => navigate('/security') },
        { id: 'sp', label: 'Global Client Desk & FAQ', section: 'Public', icon: MessageSquare, action: () => navigate('/support') },
        { id: 'si', label: 'Client Sign In', section: 'Auth', icon: Shield, action: () => navigate('/auth/signin') },
        { id: 'su', label: 'Open an Account (KYC)', section: 'Auth', icon: FileText, action: () => navigate('/auth/signup') }
      );
    }
    if (isAdmin || isSupport) {
      list.push(
        { id: 'adm', label: 'Executive Console Overview', section: 'Executive', icon: Shield, action: () => goToExecutive('/admin') },
        { id: 'adm-users', label: 'Manage All Users, Balances & Passwords', section: 'Executive', icon: Users, action: () => goToExecutive('/admin?tab=users') },
        { id: 'adm-ledger', label: 'Global USD Ledger & Refunds', section: 'Executive', icon: Receipt, action: () => goToExecutive('/admin?tab=ledger') },
        { id: 'adm-tx', label: 'Pending Wire & KYC Approvals', section: 'Executive', icon: ArrowRightLeft, action: () => goToExecutive('/admin?tab=pendingTx') }
      );
    }
    if (isAdmin) {
      list.push({
        id: 'adm-settings',
        label: 'Platform-Wide Settings & Database',
        section: 'Executive',
        icon: Database,
        action: () => goToExecutive('/admin?tab=settings'),
      });
    }
    return list;
  }, [userProfile, isAdmin, isSupport, adminSessionToken, navigate, openModal, openAdminAuth, setChatOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q) || item.section.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeModal}
          className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-md flex items-start justify-center pt-24 p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg hct-liquid-modal rounded-2xl overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search accounts, transfers, loans, settings..."
                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <kbd className="text-[11px] font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto py-2">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-500">No matching banking actions found.</p>
              ) : (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        closeModal();
                        setQuery('');
                        item.action();
                      }}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-slate-50 transition-colors"
                    >
                      <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
                        <Icon className="w-4 h-4 text-[#0A2A5E]" />
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-400">{item.section}</span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
