import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/services/firebase/config';
import { logoutAllSessions } from '@/services/api/portalApi';
import {
  adminApproveLoan,
  adminApproveSignup,
  adminApproveTransaction,
  adminCloseChatSession,
  adminCreateCard,
  adminCreateTransaction,
  adminCreateUser,
  adminDeclineLoan,
  adminDeclineTransaction,
  adminDeleteCard,
  adminDeleteTransaction,
  adminDeleteUser,
  adminEditUser,
  adminLogReportExport,
  adminRecordLoanInstallment,
  adminRefundTransaction,
  adminRejectSignup,
  adminSeedJoanReevesIfMissing,
  adminSoftCloseUser,
  adminUpdateCard,
  adminUpdateLoanTerms,
  adminUpdatePlatformSettings,
  adminUpdateTransaction,
} from '@/services/firebase/adminService';
import { JOAN_CANONICAL_EMAIL, sendSupportMessage } from '@/services/firebase/bankingService';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';
import { useAdminStore } from '@/store/useAdminStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { downloadCSV, formatCompactUSD, formatDateLocalized, formatUSD } from '@/utils/format';
import type {
  AccountTier,
  ChatMessage,
  ChatSession,
  LoanRecord,
  PendingLoan,
  PendingSignup,
  PendingTransaction,
  TransactionRecord,
  TransactionType,
  UserProfile,
  UserRole,
  UserStatus,
  VirtualCard,
} from '@/types/banking';

type AdminTab =
  | 'overview'
  | 'kyc'
  | 'pendingTx'
  | 'pendingLoans'
  | 'users'
  | 'ledger'
  | 'loans'
  | 'support'
  | 'settings'
  | 'audit'
  | 'reports';

const CANNED_REPLIES = [
  'Thank you for verifying your identity. Your Heritage Capital Trust request is being prioritized.',
  'Our Treasury Desk has reviewed your USD wire transfer and cleared it for settlement.',
  'Please confirm the last four digits of your primary account so we can complete this review.',
];

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const userProfile = useAuthStore((s) => s.userProfile);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const addToast = useUIStore((s) => s.addToast);

  const users = useAdminStore((s) => s.users);
  const pendingSignups = useAdminStore((s) => s.pendingSignups);
  const pendingTransactions = useAdminStore((s) => s.pendingTransactions);
  const pendingLoans = useAdminStore((s) => s.pendingLoans);
  const allTransactions = useAdminStore((s) => s.allTransactions);
  const allLoans = useAdminStore((s) => s.allLoans);
  const allCards = useAdminStore((s) => s.allCards);
  const chatSessions = useAdminStore((s) => s.chatSessions);
  const chatMessagesByChatId = useAdminStore((s) => s.chatMessagesByChatId);
  const auditLogs = useAdminStore((s) => s.auditLogs);
  const contactRequests = useAdminStore((s) => s.contactRequests);

  const platformSettings = useBankingStore((s) => s.platformSettings);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | UserStatus>('all');
  const [txFilterFraudOnly, setTxFilterFraudOnly] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<'all' | 'completed' | 'failed' | 'declined'>('all');
  const [auditFilter, setAuditFilter] = useState('');

  // Action Modals
  const [rejectTarget, setRejectTarget] = useState<PendingSignup | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [declineTxTarget, setDeclineTxTarget] = useState<PendingTransaction | null>(null);
  const [declineTxNote, setDeclineTxNote] = useState('');
  const [loanApproveTarget, setLoanApproveTarget] = useState<PendingLoan | null>(null);
  const [loanApr, setLoanApr] = useState('6.25');
  const [loanNote, setLoanNote] = useState('');

  // Create User Modal State
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('+1 (212) 555-0140');
  const [newAddress, setNewAddress] = useState('New York, NY');
  const [newEmployment, setNewEmployment] = useState('Private Client');
  const [newTier, setNewTier] = useState<AccountTier>('Private');
  const [newRole, setNewRole] = useState<UserRole>('customer');
  const [newStatus, setNewStatus] = useState<UserStatus>('active');
  const [newCheckingBal, setNewCheckingBal] = useState('25000');
  const [newSavingsBal, setNewSavingsBal] = useState('100000');
  const [newCardTypeCreate, setNewCardTypeCreate] = useState<'credit' | 'debit'>('credit');
  const [newCardLimit, setNewCardLimit] = useState('50000');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Edit User, Multi-Account Balances & Cards Modal State
  const [editUserTarget, setEditUserTarget] = useState<UserProfile | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editEmployment, setEditEmployment] = useState('');
  const [editTier, setEditTier] = useState<AccountTier>('Private');
  const [editStatus, setEditStatus] = useState<UserStatus>('active');
  const [editRole, setEditRole] = useState<UserRole>('customer');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editAccountBalances, setEditAccountBalances] = useState<Record<string, string>>({});
  const [addAcctEnabled, setAddAcctEnabled] = useState(false);
  const [addAcctType, setAddAcctType] = useState<'Checking' | 'Savings' | 'Treasury'>('Treasury');
  const [addAcctBal, setAddAcctBal] = useState('0');
  const [editAdjNote, setEditAdjNote] = useState('');
  const [newCardType, setNewCardType] = useState<'debit' | 'credit'>('credit');
  const [newCardDaily, setNewCardDaily] = useState('25000');
  const [newCardMonthly, setNewCardMonthly] = useState('200000');
  const [cardEdits, setCardEdits] = useState<Record<string, { dailyLimit: string; monthlyLimit: string; cardType: 'debit' | 'credit'; status: 'active' | 'frozen' }>>({});

  // Close & Delete User Modals
  const [closeUserTarget, setCloseUserTarget] = useState<UserProfile | null>(null);
  const [closeUserReason, setCloseUserReason] = useState('');
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserProfile | null>(null);
  const [deleteUserReason, setDeleteUserReason] = useState('');

  // Ledger Create / Edit / Refund Modals
  const [createTxOpen, setCreateTxOpen] = useState(false);
  const [txUserId, setTxUserId] = useState('');
  const [txAccountId, setTxAccountId] = useState('');
  const [txRecipient, setTxRecipient] = useState('');
  const [txRecipientAcct, setTxRecipientAcct] = useState('');
  const [txCategory, setTxCategory] = useState('Executive Entry');
  const [txAmount, setTxAmount] = useState('');
  const [txFee, setTxFee] = useState('0');
  const [txType, setTxType] = useState<TransactionType>('credit');
  const [txStatus, setTxStatus] = useState<'completed' | 'declined' | 'failed'>('completed');
  const [txNote, setTxNote] = useState('');
  const [txDateIso, setTxDateIso] = useState(new Date().toISOString().slice(0, 10));
  const [txAdjustBalance, setTxAdjustBalance] = useState(true);

  const [editTxTarget, setEditTxTarget] = useState<TransactionRecord | null>(null);
  const [editTxRecipient, setEditTxRecipient] = useState('');
  const [editTxRecipientAcct, setEditTxRecipientAcct] = useState('');
  const [editTxCategory, setEditTxCategory] = useState('');
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxFee, setEditTxFee] = useState('0');
  const [editTxType, setEditTxType] = useState<TransactionType>('transfer');
  const [editTxStatus, setEditTxStatus] = useState<'completed' | 'declined' | 'failed'>('completed');
  const [editTxNote, setEditTxNote] = useState('');
  const [editTxAdminNote, setEditTxAdminNote] = useState('');
  const [editTxReconcile, setEditTxReconcile] = useState(true);

  const [refundTarget, setRefundTarget] = useState<TransactionRecord | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [selectedLoan, setSelectedLoan] = useState<LoanRecord | null>(null);
  const [loanEditApr, setLoanEditApr] = useState('');
  const [loanEditStatus, setLoanEditStatus] = useState<'active' | 'paid' | 'defaulted'>('active');

  // Support Chat Thread State
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatReply, setChatReply] = useState('');
  const [closeResolution, setCloseResolution] = useState('');

  // Platform Settings Form State
  const [settingsForm, setSettingsForm] = useState(platformSettings);
  useEffect(() => {
    setSettingsForm(platformSettings);
  }, [platformSettings]);

  // Listen to active selected chat messages in Firestore (and merge with backend sync cache)
  useEffect(() => {
    if (!activeChat) {
      setChatMessages([]);
      return;
    }
    if (!firebaseUser) {
      setChatMessages([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'chats', activeChat.id, 'messages'), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => {
        setChatMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })));
      },
      () => {}
    );
    return unsub;
  }, [activeChat?.id, firebaseUser]);

  const displayedChatMessages = useMemo(() => {
    if (!activeChat) return [];
    const backendMsgs = chatMessagesByChatId[activeChat.id] || [];
    const map = new Map<string, ChatMessage>();
    [...chatMessages, ...backendMsgs].forEach((m) => map.set(m.id, m));
    return Array.from(map.values()).sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    );
  }, [activeChat, chatMessages, chatMessagesByChatId]);

  const actor = useMemo(
    () => ({
      uid: firebaseUser?.uid || userProfile?.uid || 'executive',
      email: firebaseUser?.email || userProfile?.email || 'executive@heritagecapital.com',
    }),
    [firebaseUser, userProfile]
  );

  // Live KPIs
  const totalDeposits = useMemo(
    () =>
      users.reduce(
        (sum, u) => sum + (u.accounts || []).reduce((aSum, a) => aSum + (Number(a.balance) || 0), 0),
        0
      ),
    [users]
  );
  const fraudAlerts = useMemo(() => pendingTransactions.filter((p) => p.fraudFlag), [pendingTransactions]);
  const pendingCount = pendingSignups.filter((s) => s.status === 'pending').length + pendingTransactions.length + pendingLoans.filter((l) => l.status === 'pending').length;
  const openChatsCount = chatSessions.filter((c) => c.status === 'open').length;

  const volumeChartData = useMemo(() => {
    const completed = allTransactions.filter((t) => t.status === 'completed');
    const credits = completed.filter((t) => t.type === 'credit' || t.type === 'loan_disbursement' || t.type === 'refund').reduce((s, t) => s + t.amount, 0);
    const debits = completed.filter((t) => t.type === 'transfer' || t.type === 'debit' || t.type === 'bill_payment').reduce((s, t) => s + t.amount, 0);
    return [
      { label: 'Credits', usd: Math.round(credits) },
      { label: 'Transfers', usd: Math.round(debits) },
      { label: 'Pending', usd: Math.round(pendingTransactions.reduce((s, t) => s + t.amount, 0)) },
      { label: 'Loan Book', usd: Math.round(allLoans.reduce((s, l) => s + l.remainingBalance, 0)) },
    ];
  }, [allTransactions, pendingTransactions, allLoans]);

  const openUserEditor = (u: UserProfile) => {
    setEditUserTarget(u);
    setEditUsername(u.username || '');
    setEditName(u.name);
    setEditEmail(u.email);
    setEditPhone(u.phone || '');
    setEditAddress(u.address || '');
    setEditEmployment(u.employment || '');
    setEditTier(u.tier || 'Private');
    setEditStatus(u.status);
    setEditRole(u.role);
    setEditNewPassword('');
    setShowEditPassword(false);
    const balMap: Record<string, string> = {};
    (u.accounts || []).forEach((a) => {
      balMap[a.accountId] = String(a.balance);
    });
    setEditAccountBalances(balMap);
    setAddAcctEnabled(false);
    setAddAcctType('Treasury');
    setAddAcctBal('0');
    setEditAdjNote('');

    const uCards = allCards.filter((c) => c.userId === u.uid);
    const cMap: Record<string, { dailyLimit: string; monthlyLimit: string; cardType: 'debit' | 'credit'; status: 'active' | 'frozen' }> = {};
    uCards.forEach((c) => {
      cMap[c.id] = {
        dailyLimit: String(c.dailyLimit),
        monthlyLimit: String(c.monthlyLimit),
        cardType: c.cardType || 'debit',
        status: c.status,
      };
    });
    setCardEdits(cMap);
  };

  const handleQuickToggleStatus = async (u: UserProfile) => {
    const nextStatus: UserStatus = u.status === 'active' ? 'frozen' : 'active';
    setBusyId(`status_${u.uid}`);
    try {
      await adminEditUser({
        targetUser: u,
        username: u.username,
        name: u.name,
        email: u.email,
        phone: u.phone,
        address: u.address,
        employment: u.employment,
        tier: u.tier,
        status: nextStatus,
        role: u.role,
        actor,
      });
      addToast({
        title: nextStatus === 'frozen' ? 'Account Frozen' : 'Account Activated',
        description: `${u.name} is now ${nextStatus}.`,
        variant: nextStatus === 'frozen' ? 'info' : 'success',
      });
    } catch (err) {
      addToast({ title: 'Action Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUserTarget) return;
    setBusyId(editUserTarget.uid);
    try {
      const parsedBalances: Record<string, number> = {};
      Object.entries(editAccountBalances).forEach(([acctId, val]) => {
        const num = Number.parseFloat(val);
        if (!Number.isNaN(num)) parsedBalances[acctId] = num;
      });
      await adminEditUser({
        targetUser: editUserTarget,
        username: editUsername,
        name: editName,
        email: editEmail,
        phone: editPhone,
        address: editAddress,
        employment: editEmployment,
        tier: editTier,
        status: editStatus,
        role: editRole,
        ...(editNewPassword.trim() ? { newPassword: editNewPassword.trim() } : {}),
        accountBalances: parsedBalances,
        ...(addAcctEnabled
          ? {
              newAccountToAdd: {
                type: addAcctType,
                initialBalance: Number.parseFloat(addAcctBal) || 0,
              },
            }
          : {}),
        adjustmentNote: editAdjNote,
        actor,
      });
      addToast({
        title: 'Client Record Updated',
        description: `${editName} saved & synced across portal${editNewPassword.trim() ? ' (new password active)' : ''}.`,
        variant: 'success',
      });
      setEditNewPassword('');
      setEditUserTarget(null);
    } catch (err) {
      addToast({ title: 'Update Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim() && newPassword.trim().length < 6) {
      addToast({
        title: 'Password Too Short',
        description: 'Initial client password must be at least 6 characters (or leave blank).',
        variant: 'error',
      });
      return;
    }
    setBusyId('create_user');
    try {
      await adminCreateUser(
        {
          username: newUsername,
          name: newName,
          email: newEmail,
          password: newPassword.trim() || undefined,
          phone: newPhone,
          address: newAddress,
          employment: newEmployment,
          tier: newTier,
          role: newRole,
          status: newStatus,
          checkingBalance: Number.parseFloat(newCheckingBal) || 0,
          savingsBalance: Number.parseFloat(newSavingsBal) || 0,
          issueCreditCard: true,
          cardType: newCardTypeCreate,
          cardLimit: Number.parseFloat(newCardLimit) || 50000,
        },
        actor
      );
      addToast({
        title: 'Client Created',
        description: `${newName} added to live directory${newPassword.trim() ? ' with active credential login.' : '.'}`,
        variant: 'success',
      });
      setCreateUserOpen(false);
      setNewUsername('');
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setShowNewPassword(false);
    } catch (err) {
      addToast({ title: 'Creation Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCardSave = async (card: VirtualCard) => {
    const edits = cardEdits[card.id];
    if (!edits) return;
    setBusyId(card.id);
    try {
      await adminUpdateCard(
        card,
        {
          cardType: edits.cardType,
          dailyLimit: Number.parseFloat(edits.dailyLimit) || card.dailyLimit,
          monthlyLimit: Number.parseFloat(edits.monthlyLimit) || card.monthlyLimit,
          status: edits.status,
        },
        actor
      );
      addToast({ title: 'Card Updated', description: `Card *${card.last4} limits synced.`, variant: 'success' });
    } catch (err) {
      addToast({ title: 'Card Update Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueCardForUser = async () => {
    if (!editUserTarget) return;
    const primaryAcct = editUserTarget.accounts?.[0];
    if (!primaryAcct) return;
    setBusyId('new_card');
    try {
      await adminCreateCard(
        {
          userId: editUserTarget.uid,
          accountId: primaryAcct.accountId,
          cardType: newCardType,
          cardholderName: editName || editUserTarget.name,
          tier: editTier,
          dailyLimit: Number.parseFloat(newCardDaily) || 25000,
          monthlyLimit: Number.parseFloat(newCardMonthly) || 200000,
        },
        actor
      );
      addToast({ title: 'Card Issued', description: `New ${newCardType} card issued to ${editUserTarget.name}.`, variant: 'success' });
    } catch (err) {
      addToast({ title: 'Card Issue Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerateReport = async (type: 'deposits' | 'loans' | 'users' | 'audit') => {
    try {
      if (type === 'deposits') {
        const rows = users.flatMap((u) =>
          (u.accounts || []).map((a) => ({
            UserID: u.uid,
            ClientName: u.name,
            Email: u.email,
            AccountType: a.type,
            AccountNumber: a.number,
            BalanceUSD: a.balance.toFixed(2),
          }))
        );
        downloadCSV('HCT_Executive_Deposits_Report.csv', rows);
        await adminLogReportExport('deposits', rows.length, actor);
      } else if (type === 'loans') {
        const rows = allLoans.map((l) => ({
          LoanID: l.id,
          Borrower: l.userName || l.userId,
          Product: l.product,
          PrincipalUSD: l.amount.toFixed(2),
          RemainingUSD: l.remainingBalance.toFixed(2),
          APR: l.interestRate,
          Status: l.status,
        }));
        downloadCSV('HCT_Executive_Loans_Report.csv', rows);
        await adminLogReportExport('loans', rows.length, actor);
      } else if (type === 'users') {
        const rows = users.map((u) => ({
          UID: u.uid,
          Name: u.name,
          Email: u.email,
          Role: u.role,
          Tier: u.tier || 'Standard',
          Status: u.status,
        }));
        downloadCSV('HCT_Executive_Clients_Report.csv', rows);
        await adminLogReportExport('users', rows.length, actor);
      } else {
        const rows = auditLogs.map((a) => ({
          Timestamp: formatDateLocalized(a.timestamp),
          Admin: a.adminEmail || a.adminId,
          Action: a.action,
          Target: a.target,
          Summary: a.summary,
        }));
        downloadCSV('HCT_Executive_Audit_Log.csv', rows);
        await adminLogReportExport('audit', rows.length, actor);
      }
      addToast({ title: 'Executive Report Downloaded', variant: 'success' });
    } catch (err) {
      addToast({ title: 'Report Error', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    }
  };

  const navTabs: Array<{ id: AdminTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'kyc', label: 'Pending KYC', count: pendingSignups.filter((s) => s.status === 'pending').length },
    { id: 'pendingTx', label: 'Pending Transfers', count: pendingTransactions.length },
    { id: 'pendingLoans', label: 'Pending Loans', count: pendingLoans.filter((l) => l.status === 'pending').length },
    { id: 'users', label: 'User Management' },
    { id: 'ledger', label: 'Global Ledger' },
    { id: 'loans', label: 'Loan Servicing' },
    { id: 'support', label: 'Support Console', count: openChatsCount },
    ...(isAdmin
      ? [
          { id: 'settings' as AdminTab, label: 'Platform Settings' },
          { id: 'audit' as AdminTab, label: 'Audit Logs' },
          { id: 'reports' as AdminTab, label: 'Reports' },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Executive Header */}
      <header className="bg-[#06152D] text-white border-b border-white/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <BrandMark tone="light" navigateTo="/admin" />
          <span className="hidden md:inline-block text-xs text-[#D4AF37] border-l border-white/15 pl-4 whitespace-nowrap">
            Executive Control Plane
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 text-xs shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white min-h-[40px] px-2 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Client View</span>
          </button>
          <button
            type="button"
            onClick={() => void logoutAllSessions().then(() => navigate('/'))}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white min-h-[40px] px-2 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
        {/* Responsive Sidebar / Mobile Tab Strip */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Executive Console Sections"
            className="bg-white border border-slate-200 rounded-2xl p-2 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible"
          >
            {navTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 lg:w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#0A2A5E] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                      tab === item.id ? 'bg-[#D4AF37] text-[#06152D]' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        {/* Workspace */}
        <section className="lg:col-span-9 space-y-6 min-w-0">
          {/* 9.1 OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Quick Executive Action & Platform Status Strip */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-semibold text-[#0A2A5E] truncate">
                    {platformSettings.bankName} · {platformSettings.maintenanceMode ? 'Maintenance Mode Active' : 'Global Clearing Active'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Wire Fee {formatUSD(platformSettings.wireFeeUsd)} · Daily Limit {formatCompactUSD(platformSettings.dailyTransferLimitUsd)}
                    {platformSettings.announcement ? ` · Notice: ${platformSettings.announcement}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('users');
                      setCreateUserOpen(true);
                    }}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#D4AF37]" /> New Client
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const defaultUser = users.find((u) => u.email.toLowerCase() === JOAN_CANONICAL_EMAIL) || users[0];
                      setTab('ledger');
                      setTxUserId(defaultUser?.uid || '');
                      setTxAccountId(defaultUser?.accounts?.[0]?.accountId || '');
                      setTxRecipient('');
                      setTxRecipientAcct('');
                      setTxCategory('Executive Entry');
                      setTxAmount('');
                      setTxFee('0');
                      setTxType('credit');
                      setTxStatus('completed');
                      setTxNote('');
                      setTxAdjustBalance(true);
                      setCreateTxOpen(true);
                    }}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap"
                  >
                    Record Entry
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setTab('settings')}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#0A2A5E]" /> Global Controls
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Total USD Deposits</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#0A2A5E] mt-1">
                    {formatUSD(totalDeposits)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Registered Accounts</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
                    {users.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Pending Approvals</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-1">
                    {pendingCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs text-slate-500">Open Support Threads</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
                    {openChatsCount}
                  </p>
                </div>
              </div>

              {/* Fraud Alerts Panel */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <h2 className="font-serif text-xl font-semibold text-slate-900">
                      Real-Time Threshold &amp; Fraud Alerts
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('pendingTx')}
                    className="text-xs font-semibold text-[#1E4B8F] hover:underline"
                  >
                    Review Queue
                  </button>
                </div>
                {fraudAlerts.length === 0 ? (
                  <p className="text-xs text-slate-500">No flagged threshold transactions awaiting review.</p>
                ) : (
                  <div className="space-y-2.5">
                    {fraudAlerts.map((alert) => (
                      <div key={alert.id} className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-rose-950">
                            {alert.userName} → {alert.recipientName}
                          </p>
                          <p className="text-rose-700">{alert.fraudReason}</p>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-rose-900">
                          {formatUSD(alert.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Volume Chart & Contact Inquiries */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
                  <h3 className="font-serif text-xl font-semibold text-slate-900 mb-4">
                    Platform USD Liquidity Breakdown
                  </h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={volumeChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11 }} width={58} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactUSD(Number(v))} />
                        <Tooltip formatter={(v) => formatUSD(Number(v ?? 0))} />
                        <Bar dataKey="usd" fill="#0A2A5E" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
                  <h3 className="font-serif text-xl font-semibold text-slate-900 mb-3">
                    Public Advisory Inquiries
                  </h3>
                  {contactRequests.length === 0 ? (
                    <p className="text-xs text-slate-500">No consultation requests logged yet.</p>
                  ) : (
                    <div className="space-y-3 max-h-56 overflow-y-auto">
                      {contactRequests.map((req) => (
                        <div key={req.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                          <p className="font-semibold text-slate-900">{req.subject}</p>
                          <p className="text-slate-500">{req.name} · {req.email}</p>
                          <p className="text-slate-700 mt-1 line-clamp-2">{req.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9.2 PENDING KYC / SIGNUPS */}
          {tab === 'kyc' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-slate-900">Pending KYC Onboarding</h2>
              {pendingSignups.filter((s) => s.status === 'pending').length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No KYC applications pending review.</p>
              ) : (
                <div className="space-y-3">
                  {pendingSignups
                    .filter((s) => s.status === 'pending')
                    .map((signup) => (
                      <div key={signup.uid} className="p-4 rounded-xl border border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-900">{signup.name}</p>
                            <p className="text-xs text-slate-500">
                              {signup.email} · {signup.tier} {signup.accountType} · Lang: {signup.preferredLanguage.toUpperCase()}
                            </p>
                            <p className="text-xs text-slate-600 mt-1">
                              {signup.address} · {signup.employment} · ID {signup.nationalIdMasked}
                            </p>
                            {signup.kycDocs && signup.kycDocs.length > 0 && (
                              <p className="text-[11px] font-mono text-[#1E4B8F] mt-1">
                                Docs: {signup.kycDocs.map((d) => d.name).join(', ')}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === signup.uid}
                              onClick={async () => {
                                setBusyId(signup.uid);
                                try {
                                  const acctNum = await adminApproveSignup(signup, actor);
                                  addToast({
                                    title: 'Client Activated',
                                    description: `${signup.name} assigned account ${acctNum}`,
                                    variant: 'success',
                                  });
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                            >
                              Approve &amp; Activate
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(signup);
                                setRejectReason('');
                              }}
                              className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* 9.3 PENDING TRANSACTIONS */}
          {tab === 'pendingTx' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-semibold text-slate-900">Pending Transfer Authorization</h2>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={txFilterFraudOnly}
                    onChange={(e) => setTxFilterFraudOnly(e.target.checked)}
                  />
                  Flagged threshold alerts only
                </label>
              </div>
              {pendingTransactions.filter((t) => !txFilterFraudOnly || t.fraudFlag).length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No pending transfers in queue.</p>
              ) : (
                <div className="space-y-3">
                  {pendingTransactions
                    .filter((t) => !txFilterFraudOnly || t.fraudFlag)
                    .map((ptx) => (
                      <div key={ptx.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              {ptx.userName || ptx.userId} → {ptx.recipientName}
                            </p>
                            {ptx.fraudFlag && (
                              <span className="text-[11px] font-semibold text-rose-700">· Threshold Flagged</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            Type: {ptx.type} · Ref: {ptx.recipientAccount} · Fee: {formatUSD(ptx.fee)}
                          </p>
                          {ptx.note && <p className="text-xs text-slate-600">Memo: {ptx.note}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums text-base font-bold text-[#0A2A5E]">
                            {formatUSD(ptx.amount)}
                          </span>
                          <button
                            type="button"
                            disabled={busyId === ptx.id}
                            onClick={async () => {
                              setBusyId(ptx.id);
                              try {
                                await adminApproveTransaction(ptx, 'Cleared by Executive Desk', actor);
                                addToast({ title: 'Transaction Settled', variant: 'success' });
                              } catch (err) {
                                addToast({
                                  title: 'Settlement Blocked',
                                  description: err instanceof Error ? err.message : 'Error.',
                                  variant: 'error',
                                });
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeclineTxTarget(ptx);
                              setDeclineTxNote('');
                            }}
                            className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* 9.4 PENDING LOANS */}
          {tab === 'pendingLoans' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-slate-900">Loan Underwriting Queue</h2>
              {pendingLoans.filter((l) => l.status === 'pending').length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No loan applications pending underwriting.</p>
              ) : (
                <div className="space-y-3">
                  {pendingLoans
                    .filter((l) => l.status === 'pending')
                    .map((pl) => (
                      <div key={pl.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {pl.userName || pl.userId} — {pl.product}
                          </p>
                          <p className="text-xs text-slate-500">
                            {pl.termMonths} mos · Income: {formatUSD(pl.annualIncome)}/yr · {pl.purpose}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums text-base font-bold text-[#0A2A5E]">
                            {formatUSD(pl.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLoanApproveTarget(pl);
                              setLoanApr(String(pl.interestRate || 6.25));
                              setLoanNote('');
                            }}
                            className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Underwrite &amp; Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminDeclineLoan(pl, 'Underwriting criteria not met', actor);
                              addToast({ title: 'Loan Declined', variant: 'info' });
                            }}
                            className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* 9.5 USER MANAGEMENT */}
          {tab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-semibold text-slate-900">Client &amp; Staff Directory</h2>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter name, username, email..."
                      className="w-full pl-8 pr-3 py-2 min-h-[40px] text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <select
                    aria-label="Filter clients by status"
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value as 'all' | UserStatus)}
                    className="px-3 py-2 min-h-[40px] text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="frozen">Frozen</option>
                    <option value="closed">Closed</option>
                  </select>
                  {!users.some((u) => u.email.toLowerCase() === JOAN_CANONICAL_EMAIL) && (
                    <button
                      type="button"
                      onClick={async () => {
                        const created = await adminSeedJoanReevesIfMissing(actor, true);
                        addToast({
                          title: created ? 'Client Restored' : 'Already Present',
                          description: created ? 'Joan Luiser (joanreeves) provisioned with Checking, Savings, Card & Ledger.' : '',
                          variant: 'success',
                        });
                      }}
                      className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Provision Joan Luiser
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCreateUserOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#D4AF37]" /> Create Client
                  </button>
                </div>
              </div>

              {(() => {
                const filteredUsers = users.filter((u) => {
                  if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false;
                  const q = userSearch.toLowerCase();
                  return (
                    u.name.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    (u.username || '').toLowerCase().includes(q)
                  );
                });

                return (
                  <>
                    {/* Mobile-First Client Management Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredUsers.map((u) => {
                        const total = (u.accounts || []).reduce((s, a) => s + a.balance, 0);
                        const uCards = allCards.filter((c) => c.userId === u.uid);
                        const maxCredit = uCards.reduce((m, c) => Math.max(m, c.monthlyLimit || 0), 0);
                        return (
                          <div key={u.uid} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-sm text-slate-900 truncate">
                                  {u.name}
                                  {u.username && (
                                    <span className="ml-1.5 font-mono text-[11px] font-normal text-[#1E4B8F]">
                                      @{u.username}
                                    </span>
                                  )}
                                </p>
                                <p className="text-slate-500 truncate">{u.email}</p>
                                <p className="text-[11px] text-slate-600 capitalize mt-0.5">
                                  {u.role} · {u.tier || 'Standard'}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono tabular-nums font-bold text-sm text-[#0A2A5E]">{formatUSD(total)}</p>
                                <p
                                  className={`capitalize font-semibold mt-0.5 ${
                                    u.status === 'active'
                                      ? 'text-emerald-700'
                                      : u.status === 'frozen'
                                      ? 'text-amber-700'
                                      : 'text-rose-700'
                                  }`}
                                >
                                  {u.status}
                                </p>
                              </div>
                            </div>

                            <div className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-slate-700 space-y-1">
                              <div>{(u.accounts || []).map((a) => `${a.type}: ${formatCompactUSD(a.balance)}`).join(' · ')}</div>
                              {uCards.length > 0 && (
                                <div className="text-[#0A2A5E]">
                                  {uCards.length} Card{uCards.length > 1 ? 's' : ''} · Limit {formatUSD(maxCredit)}
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <button
                                type="button"
                                onClick={() => openUserEditor(u)}
                                className="px-3 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white font-semibold text-center"
                              >
                                Edit / Cards
                              </button>
                              {u.status !== 'closed' && (
                                <button
                                  type="button"
                                  disabled={busyId === `status_${u.uid}`}
                                  onClick={() => void handleQuickToggleStatus(u)}
                                  className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold text-center"
                                >
                                  {u.status === 'active' ? 'Freeze' : 'Activate'}
                                </button>
                              )}
                              {u.status !== 'closed' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCloseUserTarget(u);
                                    setCloseUserReason('');
                                  }}
                                  className="px-3 py-2 min-h-[40px] rounded-lg border border-amber-300 text-amber-800 font-semibold text-center"
                                >
                                  Close
                                </button>
                              )}
                              {u.uid !== firebaseUser?.uid && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteUserTarget(u);
                                    setDeleteUserReason('');
                                  }}
                                  className="px-3 py-2 min-h-[40px] rounded-lg border border-rose-300 text-rose-700 font-semibold text-center"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="text-left px-4 py-2.5 font-semibold">Client &amp; Username</th>
                            <th className="text-left px-4 py-2.5 font-semibold">Role / Tier</th>
                            <th className="text-left px-4 py-2.5 font-semibold">Accounts &amp; Credit</th>
                            <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                            <th className="text-right px-4 py-2.5 font-semibold">Total USD</th>
                            <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredUsers.map((u) => {
                            const total = (u.accounts || []).reduce((s, a) => s + a.balance, 0);
                            const uCards = allCards.filter((c) => c.userId === u.uid);
                            const maxCredit = uCards.reduce((m, c) => Math.max(m, c.monthlyLimit || 0), 0);
                            return (
                              <tr key={u.uid} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3">
                                  <p className="font-semibold text-slate-900">
                                    {u.name}
                                    {u.username && (
                                      <span className="ml-1.5 font-mono text-[11px] font-normal text-[#1E4B8F]">
                                        @{u.username}
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-slate-500">{u.email}</p>
                                </td>
                                <td className="px-4 py-3 capitalize">
                                  {u.role} · {u.tier || 'Standard'}
                                </td>
                                <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                                  <div>{(u.accounts || []).map((a) => `${a.type}: ${formatCompactUSD(a.balance)}`).join(' · ')}</div>
                                  {uCards.length > 0 && (
                                    <div className="text-[#0A2A5E]">
                                      {uCards.length} Card{uCards.length > 1 ? 's' : ''} · Limit {formatUSD(maxCredit)}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3 capitalize font-semibold">
                                  <span
                                    className={
                                      u.status === 'active'
                                        ? 'text-emerald-700'
                                        : u.status === 'frozen'
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                    }
                                  >
                                    {u.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                                  {formatUSD(total)}
                                </td>
                                <td className="px-4 py-3 text-right space-x-2.5 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => openUserEditor(u)}
                                    className="text-[#0A2A5E] font-semibold hover:underline"
                                  >
                                    Edit / Cards
                                  </button>
                                  {u.status !== 'closed' && (
                                    <button
                                      type="button"
                                      disabled={busyId === `status_${u.uid}`}
                                      onClick={() => void handleQuickToggleStatus(u)}
                                      className="text-slate-700 font-semibold hover:underline"
                                    >
                                      {u.status === 'active' ? 'Freeze' : 'Activate'}
                                    </button>
                                  )}
                                  {u.status !== 'closed' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCloseUserTarget(u);
                                        setCloseUserReason('');
                                      }}
                                      className="text-amber-700 font-semibold hover:underline"
                                    >
                                      Close
                                    </button>
                                  )}
                                  {u.uid !== firebaseUser?.uid && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDeleteUserTarget(u);
                                        setDeleteUserReason('');
                                      }}
                                      className="text-rose-700 font-semibold hover:underline"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* 9.6 GLOBAL TRANSACTIONS LEDGER */}
          {tab === 'ledger' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-semibold text-slate-900">Global USD Ledger</h2>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Search client or recipient..."
                    className="flex-1 sm:w-52 px-3 py-2 min-h-[40px] text-xs border border-slate-300 rounded-lg"
                  />
                  <select
                    aria-label="Filter ledger by status"
                    value={ledgerStatusFilter}
                    onChange={(e) => setLedgerStatusFilter(e.target.value as 'all' | 'completed' | 'failed' | 'declined')}
                    className="px-3 py-2 min-h-[40px] text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                    <option value="declined">Declined</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const defaultUser = users.find((u) => u.email.toLowerCase() === JOAN_CANONICAL_EMAIL) || users[0];
                      setTxUserId(defaultUser?.uid || '');
                      setTxAccountId(defaultUser?.accounts?.[0]?.accountId || '');
                      setTxRecipient('');
                      setTxRecipientAcct('');
                      setTxCategory('Executive Entry');
                      setTxAmount('');
                      setTxFee('0');
                      setTxType('credit');
                      setTxStatus('completed');
                      setTxNote('');
                      setTxAdjustBalance(true);
                      setCreateTxOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#D4AF37]" /> Record Entry
                  </button>
                </div>
              </div>

              {(() => {
                const filteredTx = allTransactions
                  .filter((t) => {
                    if (ledgerStatusFilter !== 'all' && t.status !== ledgerStatusFilter) return false;
                    const q = ledgerSearch.toLowerCase();
                    return (
                      (t.userName || '').toLowerCase().includes(q) ||
                      t.recipientName.toLowerCase().includes(q) ||
                      (t.note || '').toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 80);

                return (
                  <>
                    {/* Mobile Ledger Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredTx.map((tx) => (
                        <div key={tx.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">{tx.recipientName}</p>
                              <p className="text-slate-600 truncate">{tx.userName || tx.userId}</p>
                              <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                                {formatDateLocalized(tx.createdAt, 'en', 'MMM d, yyyy')} · {tx.type.replace('_', ' ')}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono tabular-nums font-bold text-sm text-[#0A2A5E]">{formatUSD(tx.amount)}</p>
                              <p
                                className={`capitalize font-semibold ${
                                  tx.status === 'completed'
                                    ? 'text-emerald-700'
                                    : tx.status === 'failed' || tx.status === 'declined'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {tx.status}
                              </p>
                            </div>
                          </div>
                          {tx.note && <p className="text-[11px] text-slate-600">{tx.note}</p>}
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditTxTarget(tx);
                                setEditTxRecipient(tx.recipientName);
                                setEditTxRecipientAcct(tx.recipientAccount || '');
                                setEditTxCategory(tx.category || 'Transfer');
                                setEditTxAmount(String(tx.amount));
                                setEditTxFee(String(tx.fee || 0));
                                setEditTxType(tx.type);
                                setEditTxStatus(tx.status);
                                setEditTxNote(tx.note || '');
                                setEditTxAdminNote(tx.adminNote || '');
                                setEditTxReconcile(true);
                              }}
                              className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A2A5E] text-white font-semibold"
                            >
                              <Edit2 className="w-3 h-3" /> Edit
                            </button>
                            {tx.status === 'completed' && tx.type !== 'refund' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundTarget(tx);
                                  setRefundReason('');
                                }}
                                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[#1E4B8F] font-semibold"
                              >
                                <RefreshCw className="w-3 h-3" /> Refund
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminDeleteTransaction(tx, actor);
                                  addToast({ title: 'Ledger Entry Deleted', variant: 'info' });
                                } catch (err) {
                                  addToast({
                                    title: 'Delete Failed',
                                    description: err instanceof Error ? err.message : 'Unable to delete transaction.',
                                    variant: 'error',
                                  });
                                }
                              }}
                              className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold"
                            >
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="text-left px-4 py-2.5">Date</th>
                            <th className="text-left px-4 py-2.5">Client</th>
                            <th className="text-left px-4 py-2.5">Counterparty &amp; Note</th>
                            <th className="text-left px-4 py-2.5">Status</th>
                            <th className="text-right px-4 py-2.5">Amount</th>
                            <th className="text-right px-4 py-2.5">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredTx.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                                {formatDateLocalized(tx.createdAt, 'en', 'MMM d, yyyy')}
                              </td>
                              <td className="px-4 py-2.5 font-medium text-slate-900">{tx.userName || tx.userId}</td>
                              <td className="px-4 py-2.5">
                                <p className="font-medium text-slate-900">{tx.recipientName}</p>
                                {tx.note && <p className="text-[11px] text-slate-500 truncate max-w-[260px]">{tx.note}</p>}
                              </td>
                              <td className="px-4 py-2.5 capitalize font-semibold">
                                <span
                                  className={
                                    tx.status === 'completed'
                                      ? 'text-emerald-700'
                                      : tx.status === 'failed' || tx.status === 'declined'
                                      ? 'text-rose-700'
                                      : 'text-amber-700'
                                  }
                                >
                                  {tx.status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                                {formatUSD(tx.amount)}
                              </td>
                              <td className="px-4 py-2.5 text-right space-x-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditTxTarget(tx);
                                    setEditTxRecipient(tx.recipientName);
                                    setEditTxRecipientAcct(tx.recipientAccount || '');
                                    setEditTxCategory(tx.category || 'Transfer');
                                    setEditTxAmount(String(tx.amount));
                                    setEditTxFee(String(tx.fee || 0));
                                    setEditTxType(tx.type);
                                    setEditTxStatus(tx.status);
                                    setEditTxNote(tx.note || '');
                                    setEditTxAdminNote(tx.adminNote || '');
                                    setEditTxReconcile(true);
                                  }}
                                  className="inline-flex items-center gap-1 text-[#0A2A5E] font-semibold hover:underline"
                                >
                                  <Edit2 className="w-3 h-3" /> Edit
                                </button>
                                {tx.status === 'completed' && tx.type !== 'refund' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRefundTarget(tx);
                                      setRefundReason('');
                                    }}
                                    className="inline-flex items-center gap-1 text-[#1E4B8F] font-semibold hover:underline"
                                  >
                                    <RefreshCw className="w-3 h-3" /> Refund
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await adminDeleteTransaction(tx, actor);
                                      addToast({ title: 'Ledger Entry Deleted', variant: 'info' });
                                    } catch (err) {
                                      addToast({
                                        title: 'Delete Failed',
                                        description: err instanceof Error ? err.message : 'Unable to delete transaction.',
                                        variant: 'error',
                                      });
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-rose-700 font-semibold hover:underline"
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* 9.7 LOANS MANAGEMENT */}
          {tab === 'loans' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-slate-900">Disbursed Loan Portfolio</h2>
              {allLoans.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No active loans disbursed yet.</p>
              ) : (
                <div className="space-y-3">
                  {allLoans.map((loan) => (
                    <div key={loan.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {loan.userName || loan.userId} — {loan.product}
                        </p>
                        <p className="text-slate-500">
                          Principal {formatUSD(loan.amount)} · Remaining {formatUSD(loan.remainingBalance)} · {loan.interestRate}% APR · Status: {loan.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLoan(loan);
                          setLoanEditApr(String(loan.interestRate));
                          setLoanEditStatus(loan.status);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#0A2A5E] text-white font-semibold"
                      >
                        Manage Repayments &amp; Terms
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 9.8 SUPPORT CONSOLE */}
          {tab === 'support' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
              <div className="md:col-span-4 border-r border-slate-200 divide-y divide-slate-100 overflow-y-auto">
                <div className="p-4 bg-slate-50 font-semibold text-xs text-slate-700 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#0A2A5E]" /> Client Support Queue
                </div>
                {chatSessions.length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No support conversations yet.</p>
                ) : (
                  chatSessions.map((cs) => (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => setActiveChat(cs)}
                      className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${
                        activeChat?.id === cs.id ? 'bg-[#0A2A5E]/5' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">{cs.userName}</span>
                        {cs.unreadForAdmin > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#06152D] font-mono text-[10px] font-bold">
                            {cs.unreadForAdmin}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-1">{cs.lastMessage}</p>
                      <p className="text-[10px] text-slate-400 mt-1 capitalize">Status: {cs.status}</p>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-8 flex flex-col">
                {!activeChat ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-8">
                    Select a client thread to respond or resolve.
                  </div>
                ) : (
                  <>
                    <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{activeChat.userName}</p>
                        <p className="text-[11px] text-slate-500">{activeChat.userEmail}</p>
                      </div>
                      {activeChat.status === 'open' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={closeResolution}
                            onChange={(e) => setCloseResolution(e.target.value)}
                            placeholder="Resolution summary..."
                            className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminCloseChatSession(
                                  activeChat.id,
                                  activeChat.userId,
                                  closeResolution || 'Resolved by specialist',
                                  actor
                                );
                                setCloseResolution('');
                                addToast({ title: 'Support Session Closed', variant: 'success' });
                              } catch (err) {
                                addToast({
                                  title: 'Close Failed',
                                  description: err instanceof Error ? err.message : 'Unable to close session.',
                                  variant: 'error',
                                });
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-white"
                          >
                            Close Session
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 p-4 overflow-y-auto space-y-2.5 max-h-[340px]">
                      {displayedChatMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl text-xs max-w-[85%] ${
                            m.senderRole === 'customer'
                              ? 'bg-slate-100 text-slate-900'
                              : m.senderRole === 'system'
                              ? 'bg-amber-50 text-amber-900 mx-auto text-center'
                              : 'bg-[#0A2A5E] text-white ml-auto'
                          }`}
                        >
                          <p>{m.text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="px-4 pt-2 flex flex-wrap gap-1.5 border-t border-slate-100">
                      {CANNED_REPLIES.map((canned) => (
                        <button
                          key={canned}
                          type="button"
                          onClick={() => setChatReply(canned)}
                          className="text-[11px] px-2 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 truncate max-w-[220px]"
                        >
                          {canned}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!chatReply.trim()) return;
                        try {
                          await sendSupportMessage({
                            chatId: activeChat.id,
                            senderId: actor.uid,
                            senderRole: 'admin',
                            senderName: 'Heritage Executive Specialist',
                            text: chatReply.trim(),
                          });
                          window.dispatchEvent(new Event('hct-admin-sync'));
                          setChatReply('');
                          addToast({ title: 'Reply Sent', variant: 'success' });
                        } catch (err) {
                          addToast({
                            title: 'Reply Failed',
                            description: err instanceof Error ? err.message : 'Unable to deliver reply.',
                            variant: 'error',
                          });
                        }
                      }}
                      className="p-4 flex gap-2"
                    >
                      <input
                        type="text"
                        value={chatReply}
                        onChange={(e) => setChatReply(e.target.value)}
                        placeholder="Write specialist reply..."
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
                      >
                        Send Reply
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 9.9 PLATFORM SETTINGS */}
          {tab === 'settings' && isAdmin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await adminUpdatePlatformSettings(settingsForm, actor);
                  addToast({ title: 'Global Settings Propagated', description: 'Live across all connected clients.', variant: 'success' });
                } catch (err) {
                  addToast({
                    title: 'Settings Update Failed',
                    description: err instanceof Error ? err.message : 'Unable to update global settings.',
                    variant: 'error',
                  });
                }
              }}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#0A2A5E]" />
                <h2 className="font-serif text-2xl font-semibold text-slate-900">Global Platform Configuration</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block font-semibold text-slate-700 mb-1">Institution Name</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.bankName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, bankName: e.target.value })}
                    className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Wire Fee (USD)</label>
                  <input
                    type="number"
                    min="0"
                    max="500"
                    step="0.01"
                    value={settingsForm.wireFeeUsd}
                    onChange={(e) => setSettingsForm({ ...settingsForm, wireFeeUsd: Number(e.target.value) })}
                    className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ACH Fee (USD)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={settingsForm.achFeeUsd}
                    onChange={(e) => setSettingsForm({ ...settingsForm, achFeeUsd: Number(e.target.value) })}
                    className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Daily Transfer Limit (USD)</label>
                  <input
                    type="number"
                    min="100"
                    value={settingsForm.dailyTransferLimitUsd}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, dailyTransferLimitUsd: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fraud Alert Threshold (USD)</label>
                  <input
                    type="number"
                    min="100"
                    value={settingsForm.fraudAlertThresholdUsd}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, fraudAlertThresholdUsd: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">Global Announcement Banner</label>
                <input
                  type="text"
                  value={settingsForm.announcement || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })}
                  placeholder="Optional live notice displayed across client portals"
                  className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg"
                />
              </div>
              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">Terms &amp; Custody Disclosure</label>
                <textarea
                  rows={3}
                  value={settingsForm.termsAndConditions || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, termsAndConditions: e.target.value })}
                  placeholder="Institutional custody and wire clearing disclosures..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.maintenanceMode}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })}
                />
                Enable Scheduled Maintenance Mode (broadcasts maintenance notice globally)
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
              >
                Save &amp; Propagate Globally
              </button>
            </form>
          )}

          {/* 9.10 AUDIT LOG */}
          {tab === 'audit' && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#0A2A5E]" />
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Immutable Executive Audit Log</h2>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    placeholder="Filter action or admin..."
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => void handleGenerateReport('audit')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs max-h-[520px] overflow-y-auto">
                {auditLogs
                  .filter(
                    (a) =>
                      a.action.toLowerCase().includes(auditFilter.toLowerCase()) ||
                      a.summary.toLowerCase().includes(auditFilter.toLowerCase())
                  )
                  .map((log) => (
                    <div key={log.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-[#0A2A5E]">{log.action}</span>
                        <span className="font-mono text-slate-400">{formatDateLocalized(log.timestamp)}</span>
                      </div>
                      <p className="text-slate-800">{log.summary}</p>
                      <p className="text-[11px] text-slate-500">
                        Actor: {log.adminEmail || log.adminId} · Target: {log.target}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 9.11 REPORTS */}
          {tab === 'reports' && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <h2 className="font-serif text-2xl font-semibold text-slate-900">Institutional Reports</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { type: 'deposits' as const, title: 'USD Deposit & Custody Ledger', desc: 'All client accounts and USD balances' },
                  { type: 'loans' as const, title: 'Disbursed Loan Book', desc: 'Active principals, APRs, and remaining balances' },
                  { type: 'users' as const, title: 'Client & Staff Registry', desc: 'KYC statuses, tiers, and account statuses' },
                  { type: 'audit' as const, title: 'Executive Audit Compliance Export', desc: 'Complete immutable administrative action trail' },
                ].map((rep) => (
                  <div key={rep.type} className="p-5 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rep.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{rep.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateReport(rep.type)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Export
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Reject KYC Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setRejectTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-slate-900">Reject KYC Application</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Mandatory compliance rejection reason..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRejectTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!rejectReason.trim()) return;
                  try {
                    await adminRejectSignup(rejectTarget, rejectReason, actor);
                    setRejectTarget(null);
                    addToast({ title: 'Application Rejected', variant: 'info' });
                  } catch (err) {
                    addToast({ title: 'Rejection Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decline Transaction Modal */}
      {declineTxTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setDeclineTxTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-slate-900">Decline Transfer</h3>
            <textarea
              rows={3}
              value={declineTxNote}
              onChange={(e) => setDeclineTxNote(e.target.value)}
              placeholder="Mandatory reason displayed to the client..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setDeclineTxTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!declineTxNote.trim()) return;
                  try {
                    await adminDeclineTransaction(declineTxTarget, declineTxNote, actor);
                    setDeclineTxTarget(null);
                    addToast({ title: 'Transaction Declined', variant: 'info' });
                  } catch (err) {
                    addToast({ title: 'Decline Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve Loan Modal */}
      {loanApproveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setLoanApproveTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-slate-900">Underwrite &amp; Disburse Loan</h3>
            <div className="text-xs space-y-3">
              <div>
                <label className="block font-semibold mb-1">Approved APR (%)</label>
                <input
                  type="number"
                  step="0.05"
                  value={loanApr}
                  onChange={(e) => setLoanApr(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Underwriting Note</label>
                <input
                  type="text"
                  value={loanNote}
                  onChange={(e) => setLoanNote(e.target.value)}
                  placeholder="Approved for immediate USD disbursement"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setLoanApproveTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminApproveLoan(loanApproveTarget, Number(loanApr) || 6.25, loanNote, actor);
                    setLoanApproveTarget(null);
                    addToast({ title: 'Loan Approved & Disbursed', variant: 'success' });
                  } catch (err) {
                    addToast({ title: 'Disbursement Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
              >
                Disburse {formatUSD(loanApproveTarget.amount)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Client Modal */}
      {createUserOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setCreateUserOpen(false)}>
          <form
            onSubmit={(e) => void handleCreateClient(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white rounded-2xl p-5 sm:p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-slate-900">Create Client Portfolio</h3>
              <button type="button" onClick={() => setCreateUserOpen(false)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Username</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="clienthandle"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Full Legal Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Address</label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Occupation / Entity</label>
                <input
                  type="text"
                  value={newEmployment}
                  onChange={(e) => setNewEmployment(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Tier</label>
                <select value={newTier} onChange={(e) => setNewTier(e.target.value as AccountTier)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="Personal">Personal</option>
                  <option value="Premium">Premium</option>
                  <option value="Private">Private</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Role</label>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="customer">Customer</option>
                  <option value="support">Support</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value as UserStatus)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="active">Active</option>
                  <option value="frozen">Frozen</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Checking (USD)</label>
                <input type="number" step="0.01" value={newCheckingBal} onChange={(e) => setNewCheckingBal(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Savings (USD)</label>
                <input type="number" step="0.01" value={newSavingsBal} onChange={(e) => setNewSavingsBal(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Initial Card Type</label>
                <select value={newCardTypeCreate} onChange={(e) => setNewCardTypeCreate(e.target.value as 'credit' | 'debit')} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="credit">Private Credit Card</option>
                  <option value="debit">USD Debit Card</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Card Monthly / Credit Limit</label>
                <input type="number" step="100" value={newCardLimit} onChange={(e) => setNewCardLimit(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Initial Account Password (Credential Login)</label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters (allows immediate email/username sign-in)"
                  className="w-full px-3 py-2 pr-9 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCreateUserOpen(false)} className="px-4 py-2 min-h-[40px] text-slate-600">Cancel</button>
              <button type="submit" disabled={busyId === 'create_user'} className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white font-semibold">
                Create Client Portfolio
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User, Multi-Account Balances & Cards CRUD Modal */}
      {editUserTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setEditUserTarget(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full bg-white rounded-2xl p-5 sm:p-6 space-y-6 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-serif text-xl font-semibold text-slate-900">Edit Client, Balances &amp; Cards</h3>
                <p className="text-[11px] text-slate-500 font-mono">UID: {editUserTarget.uid}</p>
              </div>
              <button type="button" onClick={() => setEditUserTarget(null)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveUserEdit(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Username</label>
                  <input type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Full Name</label>
                  <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Email</label>
                  <input type="email" required value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Phone</label>
                  <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Address</label>
                  <input type="text" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Occupation / Entity</label>
                  <input type="text" value={editEmployment} onChange={(e) => setEditEmployment(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tier</label>
                  <select value={editTier} onChange={(e) => setEditTier(e.target.value as AccountTier)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="Personal">Personal</option>
                    <option value="Premium">Premium</option>
                    <option value="Private">Private</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as UserStatus)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="active">Active</option>
                    <option value="frozen">Frozen</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Role</label>
                  <select value={editRole} onChange={(e) => setEditRole(e.target.value as UserRole)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="customer">Customer</option>
                    <option value="support">Support</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-slate-900">Deposit Account Balances (USD)</p>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1E4B8F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addAcctEnabled}
                      onChange={(e) => setAddAcctEnabled(e.target.checked)}
                    />
                    + Open Additional USD Account
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(editUserTarget.accounts || []).map((a) => (
                    <div key={a.accountId} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <label className="block font-semibold text-slate-700">
                        {a.type} ({a.number})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={editAccountBalances[a.accountId] ?? String(a.balance)}
                        onChange={(e) =>
                          setEditAccountBalances((prev) => ({ ...prev, [a.accountId]: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                  ))}
                </div>

                {addAcctEnabled && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-800 mb-1">New Account Type</label>
                      <select value={addAcctType} onChange={(e) => setAddAcctType(e.target.value as 'Checking' | 'Savings' | 'Treasury')} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white">
                        <option value="Checking">Checking</option>
                        <option value="Savings">Savings</option>
                        <option value="Treasury">Treasury</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-800 mb-1">Opening Balance (USD)</label>
                      <input type="number" step="0.01" min="0" value={addAcctBal} onChange={(e) => setAddAcctBal(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono bg-white" />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Ledger Adjustment Note</label>
                  <input
                    type="text"
                    value={editAdjNote}
                    onChange={(e) => setEditAdjNote(e.target.value)}
                    placeholder="Reason for balance adjustment (logged to client ledger)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Set / Reset Client Password (Optional)</label>
                  <div className="relative">
                    <input
                      type={showEditPassword ? 'text' : 'password'}
                      value={editNewPassword}
                      onChange={(e) => setEditNewPassword(e.target.value)}
                      placeholder="Leave blank to keep existing password"
                      className="w-full px-3 py-2 pr-9 border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword((v) => !v)}
                      aria-label={showEditPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showEditPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button type="submit" disabled={busyId === editUserTarget.uid} className="px-4 py-2.5 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white font-semibold">
                  Save Profile &amp; Balances
                </button>
              </div>
            </form>

            {/* Full Cards & Credit Limits CRUD Section */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <CreditCard className="w-4 h-4 text-[#0A2A5E]" />
                <span>Cards &amp; Credit Limits CRUD</span>
              </div>

              <div className="space-y-2.5">
                {allCards
                  .filter((c) => c.userId === editUserTarget.uid)
                  .map((card) => {
                    const draft = cardEdits[card.id] || {
                      dailyLimit: String(card.dailyLimit),
                      monthlyLimit: String(card.monthlyLimit),
                      cardType: (card.cardType || 'debit') as 'debit' | 'credit',
                      status: card.status,
                    };
                    return (
                      <div key={card.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div className="sm:col-span-2">
                          <span className="font-mono font-semibold text-slate-900 block">*{card.last4}</span>
                          <span className="text-[10px] text-slate-500">Exp {card.expiry}</span>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-slate-500 mb-0.5">Type</label>
                          <select
                            value={draft.cardType}
                            onChange={(e) =>
                              setCardEdits((prev) => ({
                                ...prev,
                                [card.id]: { ...draft, cardType: e.target.value as 'debit' | 'credit' },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                          >
                            <option value="credit">Credit</option>
                            <option value="debit">Debit</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-slate-500 mb-0.5">Daily ($)</label>
                          <input
                            type="number"
                            value={draft.dailyLimit}
                            onChange={(e) =>
                              setCardEdits((prev) => ({
                                ...prev,
                                [card.id]: { ...draft, dailyLimit: e.target.value },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-slate-500 mb-0.5">Monthly / Limit ($)</label>
                          <input
                            type="number"
                            value={draft.monthlyLimit}
                            onChange={(e) =>
                              setCardEdits((prev) => ({
                                ...prev,
                                [card.id]: { ...draft, monthlyLimit: e.target.value },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] text-slate-500 mb-0.5">Status</label>
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setCardEdits((prev) => ({
                                ...prev,
                                [card.id]: { ...draft, status: e.target.value as 'active' | 'frozen' },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                          >
                            <option value="active">Active</option>
                            <option value="frozen">Frozen</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2 flex gap-1.5 justify-end">
                          <button
                            type="button"
                            disabled={busyId === card.id}
                            onClick={() => void handleCardSave(card)}
                            className="px-3 py-1.5 rounded bg-[#0A2A5E] text-white font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminDeleteCard(card, actor);
                                addToast({ title: 'Card Deleted', variant: 'info' });
                              } catch (err) {
                                addToast({ title: 'Card Delete Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                              }
                            }}
                            className="px-2.5 py-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="p-3 rounded-xl border border-dashed border-slate-300 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Issue Card Type</label>
                  <select value={newCardType} onChange={(e) => setNewCardType(e.target.value as 'debit' | 'credit')} className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white">
                    <option value="credit">Credit Card</option>
                    <option value="debit">Debit Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Daily Limit ($)</label>
                  <input type="number" value={newCardDaily} onChange={(e) => setNewCardDaily(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Credit / Monthly Limit ($)</label>
                  <input type="number" value={newCardMonthly} onChange={(e) => setNewCardMonthly(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono" />
                </div>
                <button
                  type="button"
                  disabled={busyId === 'new_card'}
                  onClick={() => void handleIssueCardForUser()}
                  className="px-3 py-2 rounded-lg bg-[#0A2A5E] text-white font-semibold"
                >
                  + Issue Card
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Soft Close User Modal */}
      {closeUserTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setCloseUserTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-rose-900">Close Client Account</h3>
            <p className="text-xs text-slate-600">
              Soft-closing preserves immutable financial ledger records while disabling banking operations for {closeUserTarget.name}.
            </p>
            <input
              type="text"
              value={closeUserReason}
              onChange={(e) => setCloseUserReason(e.target.value)}
              placeholder="Mandatory compliance closure reason..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setCloseUserTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!closeUserReason.trim()) return;
                  try {
                    await adminSoftCloseUser(closeUserTarget, closeUserReason, actor);
                    setCloseUserTarget(null);
                    addToast({ title: 'Account Soft-Closed', variant: 'info' });
                  } catch (err) {
                    addToast({ title: 'Close Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm Account Closure
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete User Modal */}
      {deleteUserTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setDeleteUserTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-rose-900">Delete Client Record</h3>
            <p className="text-xs text-slate-600">
              Permanently deletes {deleteUserTarget.name} ({deleteUserTarget.email}), linked cards, and ledger records from Firestore.
            </p>
            <input
              type="text"
              value={deleteUserReason}
              onChange={(e) => setDeleteUserReason(e.target.value)}
              placeholder="Deletion audit reason..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteUserTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminDeleteUser(deleteUserTarget, deleteUserReason || 'Administrative deletion', actor);
                    setDeleteUserTarget(null);
                    addToast({ title: 'Client Record Deleted', variant: 'info' });
                  } catch (err) {
                    addToast({ title: 'Delete Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Ledger Entry Modal */}
      {createTxOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setCreateTxOpen(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const target = users.find((u) => u.uid === txUserId);
              if (!target || !target.accounts?.[0]) return;
              const chosenAccountId = txAccountId || target.accounts[0].accountId;
              try {
                await adminCreateTransaction(
                  {
                    userId: target.uid,
                    userName: target.name,
                    fromAccountId: chosenAccountId,
                    recipientName: txRecipient,
                    recipientAccount: txRecipientAcct,
                    category: txCategory,
                    amount: Number.parseFloat(txAmount) || 0,
                    fee: Number.parseFloat(txFee) || 0,
                    type: txType,
                    status: txStatus,
                    note: txNote,
                    dateIso: txDateIso ? `${txDateIso}T12:00:00Z` : undefined,
                    adjustBalance: txAdjustBalance,
                  },
                  actor
                );
                setCreateTxOpen(false);
                addToast({ title: 'Ledger Entry Recorded', variant: 'success' });
              } catch (err) {
                addToast({ title: 'Ledger Entry Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white rounded-2xl p-5 sm:p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-slate-900">Record Ledger Transaction</h3>
              <button type="button" onClick={() => setCreateTxOpen(false)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Client</label>
                <select
                  value={txUserId}
                  onChange={(e) => {
                    const nextUid = e.target.value;
                    setTxUserId(nextUid);
                    const nextUser = users.find((u) => u.uid === nextUid);
                    setTxAccountId(nextUser?.accounts?.[0]?.accountId || '');
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Source / Target Account</label>
                <select
                  value={txAccountId}
                  onChange={(e) => setTxAccountId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {(users.find((u) => u.uid === txUserId)?.accounts || []).map((a) => (
                    <option key={a.accountId} value={a.accountId}>
                      {a.type} ({a.number}) · {formatCompactUSD(a.balance)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Counterparty / Description</label>
                <input type="text" required value={txRecipient} onChange={(e) => setTxRecipient(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Counterparty Account / Ref</label>
                <input type="text" value={txRecipientAcct} onChange={(e) => setTxRecipientAcct(e.target.value)} placeholder="WIRE- / ACH-" className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Amount (USD)</label>
                <input type="number" step="0.01" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Fee (USD)</label>
                <input type="number" step="0.01" min="0" value={txFee} onChange={(e) => setTxFee(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <input type="text" value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Type</label>
                <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="credit">Credit</option>
                  <option value="transfer">Transfer</option>
                  <option value="debit">Debit</option>
                  <option value="bill_payment">Bill Payment</option>
                  <option value="admin_adjustment">Adjustment</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={txStatus} onChange={(e) => setTxStatus(e.target.value as 'completed' | 'declined' | 'failed')} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                  <option value="declined">Declined</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Entry Date</label>
                <input type="date" value={txDateIso} onChange={(e) => setTxDateIso(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Memo</label>
              <input type="text" value={txNote} onChange={(e) => setTxNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={txAdjustBalance} onChange={(e) => setTxAdjustBalance(e.target.checked)} />
              Apply completed entry amount to selected account balance
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCreateTxOpen(false)} className="px-4 py-2 min-h-[40px] text-slate-600">Cancel</button>
              <button type="submit" className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white font-semibold">Record Entry</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Ledger Entry Modal */}
      {editTxTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setEditTxTarget(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await adminUpdateTransaction(
                  editTxTarget,
                  {
                    recipientName: editTxRecipient,
                    recipientAccount: editTxRecipientAcct,
                    category: editTxCategory,
                    amount: Number.parseFloat(editTxAmount) || 0,
                    fee: Number.parseFloat(editTxFee) || 0,
                    type: editTxType,
                    status: editTxStatus,
                    note: editTxNote,
                    adminNote: editTxAdminNote,
                    reconcileBalance: editTxReconcile,
                  },
                  actor
                );
                setEditTxTarget(null);
                addToast({ title: 'Ledger Entry Updated', variant: 'success' });
              } catch (err) {
                addToast({ title: 'Ledger Update Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white rounded-2xl p-5 sm:p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-slate-900">Edit Ledger Transaction</h3>
              <button type="button" onClick={() => setEditTxTarget(null)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Counterparty</label>
                <input type="text" required value={editTxRecipient} onChange={(e) => setEditTxRecipient(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Account / Reference</label>
                <input type="text" value={editTxRecipientAcct} onChange={(e) => setEditTxRecipientAcct(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Amount (USD)</label>
                <input type="number" step="0.01" required value={editTxAmount} onChange={(e) => setEditTxAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Fee (USD)</label>
                <input type="number" step="0.01" min="0" value={editTxFee} onChange={(e) => setEditTxFee(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <input type="text" value={editTxCategory} onChange={(e) => setEditTxCategory(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Type</label>
                <select value={editTxType} onChange={(e) => setEditTxType(e.target.value as TransactionType)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="credit">Credit</option>
                  <option value="transfer">Transfer</option>
                  <option value="debit">Debit</option>
                  <option value="bill_payment">Bill Payment</option>
                  <option value="admin_adjustment">Adjustment</option>
                  <option value="refund">Refund</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={editTxStatus} onChange={(e) => setEditTxStatus(e.target.value as 'completed' | 'declined' | 'failed')} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                  <option value="declined">Declined</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Memo</label>
              <input type="text" value={editTxNote} onChange={(e) => setEditTxNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Executive Note</label>
              <input type="text" value={editTxAdminNote} onChange={(e) => setEditTxAdminNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={editTxReconcile} onChange={(e) => setEditTxReconcile(e.target.checked)} />
              Automatically reconcile customer balance delta on save
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditTxTarget(null)} className="px-4 py-2 min-h-[40px] text-slate-600">Cancel</button>
              <button type="submit" className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Refund Transaction Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setRefundTarget(null)}>
          <div className="max-w-md w-full bg-white rounded-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-xl font-semibold text-slate-900">Issue Atomic USD Refund</h3>
            <p className="text-xs text-slate-600">
              Reverses {formatUSD(refundTarget.amount + (refundTarget.fee || 0))} back to {refundTarget.userName || refundTarget.userId}.
            </p>
            <input
              type="text"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Refund authorization reason..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRefundTarget(null)} className="text-xs text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!refundReason.trim()) return;
                  try {
                    await adminRefundTransaction(refundTarget, refundReason, actor);
                    setRefundTarget(null);
                    addToast({ title: 'Refund Credited', variant: 'success' });
                  } catch (err) {
                    addToast({ title: 'Refund Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
              >
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loan Servicing Modal */}
      {selectedLoan && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setSelectedLoan(null)}>
          <div className="max-w-2xl w-full bg-white rounded-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-slate-900">
                Service Loan — {selectedLoan.product}
              </h3>
              <button type="button" onClick={() => setSelectedLoan(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="flex flex-wrap items-end gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <label className="block font-semibold mb-1">APR (%)</label>
                <input type="number" step="0.05" value={loanEditApr} onChange={(e) => setLoanEditApr(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono w-24" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={loanEditStatus} onChange={(e) => setLoanEditStatus(e.target.value as 'active' | 'paid' | 'defaulted')} className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white">
                  <option value="active">Active</option>
                  <option value="paid">Paid</option>
                  <option value="defaulted">Defaulted</option>
                </select>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminUpdateLoanTerms(selectedLoan, { interestRate: Number(loanEditApr), status: loanEditStatus }, actor);
                    addToast({ title: 'Loan Terms Updated', variant: 'success' });
                    setSelectedLoan(null);
                  } catch (err) {
                    addToast({ title: 'Loan Update Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                  }
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#0A2A5E] text-white font-semibold"
              >
                Update Terms
              </button>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {selectedLoan.repaymentSchedule.map((row) => (
                <div key={row.installmentNumber} className="py-2.5 flex items-center justify-between">
                  <span className="font-mono">
                    #{row.installmentNumber} · {row.dueDate} · {formatUSD(row.amount)}
                  </span>
                  {row.paid ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <Check className="w-3.5 h-3.5" /> Paid ({row.paidAt})
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminRecordLoanInstallment(selectedLoan, row.installmentNumber, actor);
                          addToast({ title: `Installment #${row.installmentNumber} Recorded Paid`, variant: 'success' });
                          setSelectedLoan(null);
                        } catch (err) {
                          addToast({ title: 'Payment Record Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
                        }
                      }}
                      className="px-2.5 py-1 rounded border border-slate-300 font-semibold hover:bg-slate-50"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
