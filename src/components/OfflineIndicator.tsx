import { useEffect, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { readOfflineQueue, subscribeOfflineQueue } from '@/utils/offlineQueue';
import { flushOfflineQueue } from '@/services/api/portalApi';
import { useUIStore } from '@/store/useUIStore';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const addToast = useUIStore((s) => s.addToast);
  const [queuedCount, setQueuedCount] = useState(() => readOfflineQueue().length);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setQueuedCount(readOfflineQueue().length);
    return subscribeOfflineQueue(() => {
      setQueuedCount(readOfflineQueue().length);
    });
  }, []);

  const handleManualSync = async () => {
    if (!isOnline || syncing) return;
    setSyncing(true);
    try {
      const synced = await flushOfflineQueue();
      if (synced > 0) {
        addToast({
          title: 'Offline Queue Synchronized',
          description: `${synced} queued ${synced === 1 ? 'operation' : 'operations'} settled with the Heritage ledger.`,
          variant: 'success',
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  if (isOnline && queuedCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-4 z-50 no-print flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium shadow-xl border backdrop-blur-md transition-all ${
        !isOnline
          ? 'bg-[#06152D]/95 border-amber-400/50 text-amber-100'
          : 'bg-[#0A2A5E]/95 border-[#D4AF37]/50 text-white'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0 animate-pulse" />
          <span>
            Offline Vault Active — Cached data enabled
            {queuedCount > 0 ? ` · ${queuedCount} queued` : ''}
          </span>
        </>
      ) : (
        <>
          <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span>{queuedCount} queued {queuedCount === 1 ? 'update' : 'updates'} ready</span>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleManualSync()}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#06152D] text-[11px] font-bold hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing' : 'Sync Now'}
          </button>
        </>
      )}
    </div>
  );
}
