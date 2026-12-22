import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { formatUSD } from '@/utils/format';
import { speakText, startVoiceRecognition } from '@/utils/voice';

export function VoiceAssistantWidget() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const authReady = useAuthStore((s) => s.authReady);
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const openModal = useUIStore((s) => s.openModal);
  const setChatOpen = useUIStore((s) => s.setChatOpen);
  const addToast = useUIStore((s) => s.addToast);

  const [listening, setListening] = useState(false);

  if (
    !authReady ||
    (!firebaseUser && !sessionToken) ||
    !userProfile ||
    userProfile.kycStatus !== 'approved' ||
    userProfile.status !== 'active'
  ) {
    return null;
  }

  const handleListen = () => {
    setListening(true);
    startVoiceRecognition(
      userProfile.preferredLanguage,
      (transcript) => {
        setListening(false);
        const cmd = transcript.toLowerCase();
        const total = (userProfile.accounts || []).reduce((s, a) => s + a.balance, 0);

        if (cmd.includes('balance') || cmd.includes('account')) {
          const msg = `Your consolidated USD balance is ${formatUSD(total)}.`;
          speakText(msg, userProfile.preferredLanguage, true);
          addToast({ title: 'Voice Balance Summary', description: msg, variant: 'info' });
          navigate('/dashboard/accounts');
        } else if (cmd.includes('transfer') || cmd.includes('send')) {
          openModal('transfer');
          speakText('Opening funds transfer window.', userProfile.preferredLanguage, true);
        } else if (cmd.includes('deposit')) {
          openModal('deposit');
          speakText('Opening USD deposit window.', userProfile.preferredLanguage, true);
        } else if (cmd.includes('bill') || cmd.includes('pay')) {
          navigate('/dashboard/payments');
          speakText('Opening scheduled bill payments.', userProfile.preferredLanguage, true);
        } else if (cmd.includes('card')) {
          navigate('/dashboard/cards');
        } else if (cmd.includes('loan') || cmd.includes('credit')) {
          navigate('/dashboard/loans');
        } else if (cmd.includes('support') || cmd.includes('chat') || cmd.includes('help')) {
          setChatOpen(true);
        } else if (cmd.includes('setting')) {
          navigate('/dashboard/settings');
        } else {
          addToast({
            title: 'Voice Command Recognized',
            description: `"${transcript}" — try "check balance", "transfer money", "pay a bill", or "open support chat".`,
            variant: 'info',
          });
        }
      },
      (err) => {
        setListening(false);
        addToast({ title: 'Voice Banking', description: err, variant: 'info' });
      },
      () => setListening(false)
    );
  };

  return (
    <div className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] left-4 sm:bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:left-5 z-40 no-print">
      <button
        type="button"
        onClick={handleListen}
        aria-label={listening ? t('voice.listening') : 'Voice Banking Assistant'}
        title="Voice Banking Assistant (STT)"
        className={`inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] px-3 sm:px-3.5 py-2.5 rounded-full border shadow-lg text-xs font-semibold transition-all hover:-translate-y-0.5 cursor-pointer ${
          listening
            ? 'bg-[#D4AF37] text-[#06152D] border-[#B48A1E]'
            : 'bg-white text-[#0A2A5E] border-slate-200 hover:bg-slate-50'
        }`}
      >
        {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        <span className="hidden sm:inline">{listening ? t('voice.listening') : 'Voice Banking'}</span>
      </button>
    </div>
  );
}
