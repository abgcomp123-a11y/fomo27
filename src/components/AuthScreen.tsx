import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, LogIn, Cloud, Lock, User, X, Loader2, HardDrive } from 'lucide-react';

interface AuthScreenProps {
  currentUsername: string | null;
  isGuest?: boolean;
  initialMode?: 'login' | 'register';
  canCancel?: boolean;
  onCancel?: () => void;
  onPlayAsGuest: () => void;
  onSignIn: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onCreateAccount: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  currentUsername,
  isGuest = false,
  initialMode,
  canCancel = false,
  onCancel,
  onPlayAsGuest,
  onSignIn,
  onCreateAccount,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(
    initialMode ?? (currentUsername ? 'login' : 'register')
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await onSignIn(username, password)
          : await onCreateAccount(username, password);
      if (!res.ok) {
        setError(res.error || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] min-h-[100dvh] w-full max-w-full overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#04060b]/96 backdrop-blur-md flex items-start sm:items-center justify-center px-3 sm:px-6 pt-4 pb-28 sm:pb-6 text-white">
      <div className="relative w-[94vw] max-w-2xl my-auto bg-gradient-to-br from-[#0b1324] via-[#080d1a] to-[#060912] border border-amber-500/40 rounded-3xl shadow-[0_0_50px_rgba(6,182,212,0.18)] overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {canCancel && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-slate-900/90 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            title="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Left Club Identity Panel */}
        <div className="md:col-span-5 bg-gradient-to-b from-cyan-950/50 via-slate-900/80 to-slate-950 p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase tracking-widest mb-3">
              <Cloud className="w-3.5 h-3.5" /> FC Cloud Save
            </div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg">
                <Shield className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <h1 className="text-lg font-black tracking-wide uppercase text-white leading-tight">
                  FOMO27
                </h1>
                <p className="text-[11px] text-cyan-300 font-bold">Club &amp; Online Rivals</p>
              </div>
            </div>
            <p className="text-xs text-slate-300 mt-3 leading-relaxed">
              Sign in or create a Club Account to sync your OVR, Rank-Up Points, card ranks, Starting XI, and play real-time online Head-to-Head matches.
            </p>
          </div>

          <div className="mt-5 space-y-1.5 text-[11px] text-slate-300">
            <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span>Instant cloud inventory &amp; Rank-Up sync</span>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
              <span>Quick Match &amp; 4-digit Friend Codes</span>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              <span>Play as Guest offline anytime</span>
            </div>
          </div>
        </div>

        {/* Right Login / Create Form */}
        <div className="md:col-span-7 p-6 flex flex-col justify-center">
          {currentUsername && (
            <div className="mb-3 px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-[11px] text-cyan-200 flex items-center justify-between">
              <span>Signed in as</span>
              <span className="font-black text-white uppercase">{currentUsername}</span>
            </div>
          )}

          {!currentUsername && isGuest && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-[11px] text-amber-200 flex items-center justify-between gap-2">
              <span className="font-bold">Guest Session Active</span>
              <span className="text-[10px] text-amber-300/90">Create account to keep progress</span>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                mode === 'login'
                  ? 'bg-cyan-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                mode === 'register'
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                Club Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. messi_fc10"
                  autoComplete="username"
                  maxLength={20}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                3–20 characters (letters, numbers, underscores)
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 4 chars)"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none transition-colors"
                />
              </div>
            </div>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-red-500/15 border border-red-400/40 text-xs font-semibold text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:brightness-110'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:brightness-110'
              } disabled:opacity-60`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting to Cloud...
                </>
              ) : mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  Enter My Club
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {isGuest ? 'Create Account & Save Progress' : 'Create Club & Start'}
                </>
              )}
            </button>
          </form>

          {/* Play as Guest Option */}
          <div className="mt-3 pt-3 border-t border-slate-800/90">
            <button
              type="button"
              disabled={submitting}
              onClick={onPlayAsGuest}
              className="w-full py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/60 text-amber-200 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <HardDrive className="w-4 h-4 text-amber-400" />
              Play as Guest
            </button>
            <p className="text-[10px] text-slate-500 text-center mt-1.5">
              Offline &amp; local save — link a Cloud Account anytime to play Online H2H.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
