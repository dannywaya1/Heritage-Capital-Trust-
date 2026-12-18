import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';

interface BrandMarkProps {
  tone?: 'dark' | 'light';
  navigateTo?: string;
}

export function BrandMark({ tone = 'dark', navigateTo }: BrandMarkProps) {
  const navigate = useNavigate();
  const bankName = useBankingStore((s) => s.platformSettings.bankName) || 'Heritage Capital Trust';
  const openModal = useUIStore((s) => s.openModal);
  const clickTimestampsRef = useRef<number[]>([]);

  const handleClick = () => {
    const now = Date.now();
    clickTimestampsRef.current = [...clickTimestampsRef.current.filter((t) => now - t < 750), now];
    if (clickTimestampsRef.current.length >= 3) {
      clickTimestampsRef.current = [];
      openModal('adminAuth');
      return;
    }
    if (navigateTo) {
      navigate(navigateTo);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-md px-1 py-0.5 cursor-pointer"
      aria-label={bankName}
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <path
          d="M16 2.5L28 7.2V15.4C28 22.8 22.9 28.4 16 30.2C9.1 28.4 4 22.8 4 15.4V7.2L16 2.5Z"
          fill={tone === 'light' ? '#0A2A5E' : '#0A2A5E'}
          stroke="#D4AF37"
          strokeWidth="1.75"
        />
        <path
          d="M11.5 11V21M20.5 11V21M11.5 16H20.5"
          stroke="#D4AF37"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-serif text-xl font-semibold tracking-tight ${
          tone === 'light' ? 'text-white' : 'text-[#0A2A5E]'
        }`}
      >
        {bankName}
      </span>
    </button>
  );
}
