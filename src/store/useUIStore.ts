import { create } from 'zustand';
import type { BankAccount, TransactionRecord } from '@/types/banking';

export type ActiveModalType =
  | 'transfer'
  | 'deposit'
  | 'bill'
  | 'loan'
  | 'card'
  | 'receipt'
  | 'statement'
  | 'adminAuth'
  | 'commandPalette'
  | 'whitepaper'
  | 'featureDetail'
  | null;

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

export interface FeatureDetailPayload {
  title: string;
  summary: string;
  sla: string;
  highlights: string[];
  ctaLabel: string;
  ctaPath: string;
}

interface UIState {
  activeModal: ActiveModalType;
  selectedTransaction: TransactionRecord | null;
  selectedAccount: BankAccount | null;
  selectedFeature: FeatureDetailPayload | null;
  chatOpen: boolean;
  voiceWidgetOpen: boolean;
  balanceMasked: boolean;
  toasts: ToastItem[];
  openModal: (modal: ActiveModalType) => void;
  openReceipt: (tx: TransactionRecord) => void;
  openStatement: (account: BankAccount) => void;
  openFeatureDetail: (feature: FeatureDetailPayload) => void;
  closeModal: () => void;
  setChatOpen: (open: boolean) => void;
  setVoiceWidgetOpen: (open: boolean) => void;
  setBalanceMasked: (masked: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeModal: null,
  selectedTransaction: null,
  selectedAccount: null,
  selectedFeature: null,
  chatOpen: false,
  voiceWidgetOpen: false,
  balanceMasked: false,
  toasts: [],
  openModal: (activeModal) => set({ activeModal }),
  openReceipt: (selectedTransaction) => set({ activeModal: 'receipt', selectedTransaction }),
  openStatement: (selectedAccount) => set({ activeModal: 'statement', selectedAccount }),
  openFeatureDetail: (selectedFeature) => set({ activeModal: 'featureDetail', selectedFeature }),
  closeModal: () => set({ activeModal: null, selectedTransaction: null, selectedAccount: null, selectedFeature: null }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  setVoiceWidgetOpen: (voiceWidgetOpen) => set({ voiceWidgetOpen }),
  setBalanceMasked: (balanceMasked) => set({ balanceMasked }),
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { ...toast, id }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
