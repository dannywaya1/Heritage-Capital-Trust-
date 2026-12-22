import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { MessageSquare, Send, Shield, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '@/services/firebase/config';
import {
  clearChatUnreadForCustomer,
  openOrGetSupportChat,
  sendSupportMessage,
} from '@/services/firebase/bankingService';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { formatDateLocalized } from '@/utils/format';
import { playSupportChime, speakText } from '@/utils/voice';
import type { ChatMessage, ChatSession } from '@/types/banking';

export function SupportChatWidget() {
  const { t } = useTranslation();
  const authReady = useAuthStore((s) => s.authReady);
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const storeChatSession = useBankingStore((s) => s.chatSession);
  const storeChatMessages = useBankingStore((s) => s.chatMessages);
  const chatOpen = useUIStore((s) => s.chatOpen);
  const setChatOpen = useUIStore((s) => s.setChatOpen);
  const addToast = useUIStore((s) => s.addToast);

  const [fsSession, setFsSession] = useState<ChatSession | null>(null);
  const [fsMessages, setFsMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  const uid = firebaseUser?.uid || userProfile?.uid;
  const chatId = uid ? `chat_${uid}` : null;
  const isBackendSessionOnly = Boolean(sessionToken && !firebaseUser);
  const canListenFirestore = Boolean(
    firebaseUser && (firebaseUser.emailVerified || userProfile?.kycStatus === 'approved')
  );

  const session = isBackendSessionOnly ? storeChatSession : fsSession || storeChatSession;
  const messages = isBackendSessionOnly
    ? storeChatMessages
    : fsMessages.length > 0
    ? fsMessages
    : storeChatMessages;

  // Backend-session support reply chimes
  useEffect(() => {
    if (!isBackendSessionOnly) return;
    if (prevMsgCountRef.current > 0 && storeChatMessages.length > prevMsgCountRef.current) {
      const newest = storeChatMessages[storeChatMessages.length - 1];
      if (newest && (newest.senderRole === 'admin' || newest.senderRole === 'support')) {
        playSupportChime();
        addToast({
          title: 'Support Specialist Replied',
          description: newest.text.slice(0, 90),
          variant: 'info',
          tone: false,
        });
        speakText(
          t('voice.newSupportMessage'),
          userProfile?.preferredLanguage || 'en',
          userProfile?.preferences?.voiceEnabled ?? true
        );
      }
    }
    prevMsgCountRef.current = storeChatMessages.length;
  }, [isBackendSessionOnly, storeChatMessages, addToast, t, userProfile]);

  // Listen to user's chat messages in Firestore when Firebase Auth is active
  useEffect(() => {
    if (!uid || !chatId || !canListenFirestore || isBackendSessionOnly) return;

    const unsubMessages = onSnapshot(
      query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
        setFsMessages(list);

        if (prevMsgCountRef.current > 0 && list.length > prevMsgCountRef.current) {
          const newest = list[list.length - 1];
          if (newest && (newest.senderRole === 'admin' || newest.senderRole === 'support')) {
            playSupportChime();
            addToast({
              title: 'Support Specialist Replied',
              description: newest.text.slice(0, 90),
              variant: 'info',
              tone: false,
            });
            speakText(
              t('voice.newSupportMessage'),
              userProfile?.preferredLanguage || 'en',
              userProfile?.preferences?.voiceEnabled ?? true
            );
          }
        }
        prevMsgCountRef.current = list.length;
      },
      () => {}
    );

    return () => unsubMessages();
  }, [uid, chatId, canListenFirestore, isBackendSessionOnly, addToast, t, userProfile]);

  // Listen to user's chat session metadata in Firestore
  useEffect(() => {
    if (!uid || !chatId || !canListenFirestore || isBackendSessionOnly) return;
    const unsub = onSnapshot(
      doc(db, 'chats', chatId),
      (snap) => {
        setFsSession(snap.exists() ? { id: snap.id, ...(snap.data() as Omit<ChatSession, 'id'>) } : null);
      },
      () => {}
    );
    return () => unsub();
  }, [uid, chatId, canListenFirestore, isBackendSessionOnly]);

  useEffect(() => {
    if (chatOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (chatId && session && session.unreadForUser > 0) {
        void clearChatUnreadForCustomer(chatId);
      }
    }
  }, [chatOpen, messages.length, chatId, session]);

  if (!authReady || (!firebaseUser && !sessionToken)) return null;

  const handleOpenChat = async () => {
    setChatOpen(true);
    if (userProfile) {
      try {
        await openOrGetSupportChat(userProfile, t('chat.greeting'));
      } catch {
        // Session will initialize when ready
      }
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !userProfile || !chatId) return;
    setBusy(true);
    try {
      await openOrGetSupportChat(userProfile, t('chat.greeting'));
      await sendSupportMessage({
        chatId,
        senderId: userProfile.uid,
        senderRole: 'customer',
        senderName: userProfile.name,
        text: text.trim(),
      });
      setText('');
    } catch (err) {
      addToast({
        title: 'Message Delivery Failed',
        description: err instanceof Error ? err.message : 'Unable to send message.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const unread = session?.unreadForUser || 0;

  return (
    <div className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] right-4 sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:right-5 z-40 no-print">
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="mb-3 w-[calc(100vw-2rem)] sm:w-[380px] max-w-[380px] h-[min(480px,70vh)] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="bg-[#0A2A5E] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-[#D4AF37]" />
                <div>
                  <p className="font-serif text-lg font-semibold leading-tight">{t('chat.title')}</p>
                  <p className="text-[11px] text-slate-300">256-Bit Encrypted Specialist Line</p>
                </div>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} className="p-1 text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
              {messages.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  {t('chat.greeting')}
                </div>
              ) : (
                messages.map((msg) => {
                  const isCustomer = msg.senderRole === 'customer';
                  const isSystem = msg.senderRole === 'system';
                  if (isSystem) {
                    return (
                      <div key={msg.id} className="text-center text-[11px] text-slate-500 px-3 py-1.5 bg-slate-100 rounded-lg">
                        {msg.text}
                      </div>
                    );
                  }
                  return (
                    <div key={msg.id} className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          isCustomer
                            ? 'bg-[#0A2A5E] text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        {!isCustomer && (
                          <p className="text-[10px] font-semibold text-[#1E4B8F] mb-0.5">
                            {msg.senderName || 'Heritage Specialist'}
                          </p>
                        )}
                        <p>{msg.text}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono mt-1">
                        {formatDateLocalized(msg.createdAt, 'en', 'h:mm a')}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={(e) => void handleSend(e)} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('chat.placeholder')}
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
              />
              <button
                type="submit"
                disabled={busy || !text.trim()}
                aria-label={t('chat.send')}
                className="p-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        aria-label="Open Private Client Desk Chat"
        onClick={() => (chatOpen ? setChatOpen(false) : void handleOpenChat())}
        className="relative w-13 h-13 rounded-full hct-gold-gradient text-[#06152D] shadow-xl flex items-center justify-center hover:brightness-105 transition-transform hover:scale-105"
      >
        <MessageSquare className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-[#0A2A5E] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
