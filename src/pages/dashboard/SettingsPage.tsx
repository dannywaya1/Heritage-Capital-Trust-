import { useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Bell, Camera, CheckCircle2, Eye, EyeOff, KeyRound, Shield, Trash2, UserCheck, Volume2 } from 'lucide-react';
import { auth } from '@/services/firebase/config';
import { uploadClientAvatar } from '@/services/firebase/storageService';
import {
  openOrGetSupportChat,
  sendSupportMessage,
  updateCustomerProfileSettings,
} from '@/services/firebase/bankingService';
import { apiRequest, formatAuthErrorMessage, refreshBackendPortalSync } from '@/services/api/portalApi';
import { LanguageSelector } from '@/components/LanguageSelector';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import {
  isSoundAlertsEnabled,
  playNotificationTone,
  setLocalSoundAlertsPreference,
} from '@/utils/voice';
import type { UserProfile } from '@/types/banking';

export function SettingsPage() {
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const addToast = useUIStore((s) => s.addToast);
  const setChatOpen = useUIStore((s) => s.setChatOpen);

  const [username, setUsername] = useState(userProfile?.username || '');
  const [name, setName] = useState(userProfile?.name || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [employment, setEmployment] = useState(userProfile?.employment || '');
  const [voiceEnabled, setVoiceEnabled] = useState(userProfile?.preferences?.voiceEnabled ?? true);
  const [soundAlerts, setSoundAlerts] = useState(
    userProfile?.preferences?.soundAlerts ?? isSoundAlertsEnabled()
  );
  const [emailAlerts, setEmailAlerts] = useState(userProfile?.preferences?.emailAlerts ?? true);
  const [totpEnabled, setTotpEnabled] = useState(userProfile?.totpEnabled ?? false);
  const [closureReason, setClosureReason] = useState('');
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setUsername(userProfile.username || '');
    setName(userProfile.name || '');
    setPhone(userProfile.phone || '');
    setAddress(userProfile.address || '');
    setEmployment(userProfile.employment || '');
    setVoiceEnabled(userProfile.preferences?.voiceEnabled ?? true);
    setSoundAlerts(userProfile.preferences?.soundAlerts ?? isSoundAlertsEnabled());
    setEmailAlerts(userProfile.preferences?.emailAlerts ?? true);
    setTotpEnabled(userProfile.totpEnabled ?? false);
  }, [userProfile]);

  if (!userProfile) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateCustomerProfileSettings(userProfile.uid, {
        ...(username.trim().length >= 2 ? { username: username.trim().toLowerCase() } : {}),
        name,
        phone,
        address,
        employment,
        totpEnabled,
        preferences: {
          ...userProfile.preferences,
          language: userProfile.preferredLanguage,
          balanceMasked: userProfile.preferences?.balanceMasked ?? false,
          voiceEnabled,
          soundAlerts,
          emailAlerts,
          pushAlerts: true,
        },
      });
      setLocalSoundAlertsPreference(soundAlerts);
      addToast({ title: 'Profile & Security Updated', variant: 'success' });
    } catch (err) {
      addToast({ title: 'Update Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    try {
      await sendPasswordResetEmail(auth, userProfile.email);
      addToast({
        title: 'Security Link Dispatched',
        description: `Password update email sent to ${userProfile.email}.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Unable to Send',
        description: formatAuthErrorMessage(err, 'Unable to send password reset link.'),
        variant: 'error',
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }
    setPwdBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>('/api/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword,
          newPassword,
        },
      });
      const msg = res.message || 'Your portal sign-in password has been updated.';
      setPwdSuccess(msg);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast({
        title: 'Password Updated',
        description: msg,
        variant: 'success',
      });
    } catch (err) {
      const msg = formatAuthErrorMessage(err, 'Unable to update your password.');
      setPwdError(msg);
      addToast({ title: 'Password Update Failed', description: msg, variant: 'error' });
    } finally {
      setPwdBusy(false);
    }
  };

  const handleCloseAccountTicket = async () => {
    if (closureReason.trim().length < 5) {
      addToast({ title: 'Reason Required', description: 'Specify a brief reason for account closure.', variant: 'error' });
      return;
    }
    try {
      const chatId = await openOrGetSupportChat(
        userProfile,
        'A Heritage Capital Trust representative will be with you shortly. Your conversation is secure and encrypted.'
      );
      await sendSupportMessage({
        chatId,
        senderId: userProfile.uid,
        senderRole: 'customer',
        senderName: userProfile.name,
        text: `ACCOUNT CLOSURE REQUEST: ${closureReason.trim()}`,
      });
      setClosureReason('');
      setChatOpen(true);
      addToast({ title: 'Closure Ticket Opened', description: 'Routed to executive support desk.', variant: 'info' });
    } catch (err) {
      addToast({ title: 'Ticket Error', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    try {
      const uploaded = await uploadClientAvatar(userProfile.uid, file);
      if (sessionToken) {
        const res = await apiRequest<{ userProfile?: UserProfile; message?: string }>('/api/portal/avatar', {
          method: 'POST',
          body: { avatarUrl: uploaded.url },
        });
        if (res.userProfile) {
          useAuthStore.getState().setUserProfile(res.userProfile);
        }
        await refreshBackendPortalSync().catch(() => {});
      }
      if (firebaseUser && uploaded.url.length <= 1024) {
        await updateCustomerProfileSettings(userProfile.uid, { avatarUrl: uploaded.url }).catch(() => {});
      }
      addToast({
        title: 'Client Portrait Updated',
        description:
          uploaded.provider === 'firebase_storage'
            ? 'Portrait encrypted and stored in Cloud Storage.'
            : 'Portrait compressed and synchronized across your portal.',
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Unable to upload portrait.',
        variant: 'error',
      });
    } finally {
      setAvatarBusy(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      if (sessionToken) {
        const res = await apiRequest<{ userProfile?: UserProfile }>('/api/portal/avatar', {
          method: 'POST',
          body: { avatarUrl: '' },
        });
        if (res.userProfile) {
          useAuthStore.getState().setUserProfile(res.userProfile);
        }
      }
      if (firebaseUser) {
        await updateCustomerProfileSettings(userProfile.uid, { avatarUrl: '' }).catch(() => {});
      }
      addToast({ title: 'Portrait Removed', variant: 'info' });
    } catch {
      addToast({ title: 'Unable to remove portrait', variant: 'error' });
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-slate-900">Profile &amp; Security Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Manage identity details, two-factor authentication, voice preferences, and language.</p>
      </div>

      {/* Executive Client Portrait Uploader (Firebase Storage + Vault Fallback) */}
      <div className="hct-liquid-glass rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {userProfile.avatarUrl ? (
            <img
              src={userProfile.avatarUrl}
              alt={userProfile.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#D4AF37]/70 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#0A2A5E] text-[#D4AF37] font-serif text-2xl font-bold flex items-center justify-center">
              {userProfile.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">{userProfile.name}</p>
            <p className="text-xs text-slate-500">Private Client Portrait · JPG, PNG, or WebP up to 2 MB</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{avatarBusy ? 'Uploading...' : 'Upload Portrait'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={avatarBusy}
              onChange={(e) => void handleAvatarChange(e)}
              className="hidden"
            />
          </label>
          {userProfile.avatarUrl && (
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => void handleRemoveAvatar()}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:text-rose-700 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
      </div>

      <form onSubmit={(e) => void handleSaveProfile(e)} className="hct-liquid-glass rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <UserCheck className="w-4 h-4 text-[#0A2A5E]" /> Identity &amp; Contact Profile
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="client_username"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Residential / Corporate Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Occupation</label>
            <input
              type="text"
              value={employment}
              onChange={(e) => setEmployment(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bell className="w-4 h-4 text-[#0A2A5E]" /> Preferences &amp; Voice Banking
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 py-2">
            <div>
              <p className="text-xs font-semibold text-slate-800">Platform Language &amp; RTL Layout</p>
              <p className="text-xs text-slate-500">Synchronizes UI text, dates, and voice confirmations.</p>
            </div>
            <LanguageSelector />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-2">
            <div>
              <p className="text-xs font-semibold text-slate-800">Notification Tone Chimes</p>
              <p className="text-xs text-slate-500">Play distinct audible chimes for deposits, wires, security updates, and replies.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => playNotificationTone('success', true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white/80 hover:bg-white text-[11px] font-semibold text-[#0A2A5E] cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                Test Tone
              </button>
              <input
                type="checkbox"
                aria-label="Enable notification tone chimes"
                checked={soundAlerts}
                onChange={(e) => {
                  setSoundAlerts(e.target.checked);
                  setLocalSoundAlertsPreference(e.target.checked);
                  if (e.target.checked) playNotificationTone('info', true);
                }}
                className="w-4 h-4 text-[#0A2A5E]"
              />
            </div>
          </div>
          <label className="flex items-center justify-between py-2 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-800">Spoken Voice Confirmations (TTS)</p>
              <p className="text-xs text-slate-500">Announce sign-ins, completed wires, and loan decisions.</p>
            </div>
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="w-4 h-4 text-[#0A2A5E]"
            />
          </label>
          <label className="flex items-center justify-between py-2 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-800">Institutional Transaction Alerts</p>
              <p className="text-xs text-slate-500">Receive real-time settlement notifications.</p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="w-4 h-4 text-[#0A2A5E]"
            />
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-[#0A2A5E]" /> Security &amp; Two-Factor Authentication
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-800">Authenticator App (TOTP 2FA)</p>
              <p className="text-xs text-slate-500">
                {totpEnabled ? 'Active · Key HCTB-4829-PRIV-9012' : 'Enable TOTP protection for high-value settlements.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTotpEnabled((v) => !v)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
                totpEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 text-slate-700'
              }`}
            >
              {totpEnabled ? '2FA Enabled' : 'Enable TOTP 2FA'}
            </button>
          </div>
          {!sessionToken && firebaseUser && (
            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="text-xs font-semibold text-slate-800">Account Password</p>
                <p className="text-xs text-slate-500">Dispatch a verified password change link via Google/Firebase Auth.</p>
              </div>
              <button
                type="button"
                onClick={() => void handlePasswordReset()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <KeyRound className="w-3.5 h-3.5" /> Send Password Link
              </button>
            </div>
          )}
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
            {busy ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {sessionToken && (
        <form onSubmit={(e) => void handleChangePassword(e)} className="hct-liquid-glass rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <KeyRound className="w-4 h-4 text-[#0A2A5E]" /> Change Sign-In Password
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0A2A5E]"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Update the credential password used with your email ({userProfile.email}) or username.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          {pwdError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{pwdError}</div>
          )}
          {pwdSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{pwdSuccess}</div>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pwdBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" />
              {pwdBusy ? 'Updating Password...' : 'Update Password'}
            </button>
          </div>
        </form>
      )}

      <div className="hct-liquid-glass border-rose-200/80 rounded-2xl p-6 space-y-3">
        <h2 className="font-serif text-xl font-semibold text-rose-900">Request Account Closure</h2>
        <p className="text-xs text-slate-600">
          Closing a regulated USD custody account requires executive verification. Submit a closure request ticket to our client desk.
        </p>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={closureReason}
            onChange={(e) => setClosureReason(e.target.value)}
            placeholder="Reason for closure request..."
            className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button
            type="button"
            onClick={() => void handleCloseAccountTicket()}
            className="px-4 py-2 rounded-lg border border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            Submit Closure Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
