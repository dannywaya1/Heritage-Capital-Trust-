import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '@/locales/i18n';
import { useAuthStore } from '@/store/useAuthStore';
import { updateCustomerProfileSettings } from '@/services/firebase/bankingService';
import type { SupportedLanguage } from '@/types/banking';

interface LanguageSelectorProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function LanguageSelector({ variant = 'light', compact = false }: LanguageSelectorProps) {
  const { i18n } = useTranslation();
  const userProfile = useAuthStore((s) => s.userProfile);

  const currentLang = (i18n.language?.slice(0, 2) || 'en') as SupportedLanguage;

  const handleChange = async (nextLang: SupportedLanguage) => {
    await i18n.changeLanguage(nextLang);
    if (userProfile) {
      try {
        await updateCustomerProfileSettings(userProfile.uid, {
          preferredLanguage: nextLang,
          preferences: {
            language: nextLang,
            balanceMasked: userProfile.preferences?.balanceMasked ?? false,
            voiceEnabled: userProfile.preferences?.voiceEnabled ?? true,
            emailAlerts: userProfile.preferences?.emailAlerts ?? true,
            pushAlerts: userProfile.preferences?.pushAlerts ?? true,
          },
        });
      } catch {
        // Local i18n update remains active even if profile sync is unavailable
      }
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <Globe className={`w-3.5 h-3.5 shrink-0 ${variant === 'dark' ? 'text-slate-300' : 'text-slate-500'}`} />
      <select
        aria-label="Select Language"
        value={currentLang}
        onChange={(e) => void handleChange(e.target.value as SupportedLanguage)}
        className={`text-xs font-medium rounded-md border focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] cursor-pointer whitespace-nowrap ${
          compact ? 'px-2 py-1' : 'px-2 py-1.5'
        } ${
          variant === 'dark'
            ? 'bg-[#0A2A5E] text-white border-white/20'
            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
        }`}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code} className="text-slate-900 bg-white">
            {compact ? lang.code.toUpperCase() : lang.native}
          </option>
        ))}
      </select>
    </div>
  );
}
