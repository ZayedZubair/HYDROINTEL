import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import aerialFloodImg from '../assets/images/webp/aerial_flood.webp';
import { KP_LOCATION_NAMES } from '../data/kpLocations';
import { api } from '../lib/api';
import type { AppRoute, UserProfile } from '../types';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot-password';
<<<<<<< HEAD
=======
  persistenceMode?: 'supabase' | 'demo_local' | null;
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  onNavigate: (route: AppRoute) => void;
  onAuthSuccess: (user: UserProfile) => void;
  onContinueGuest: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
<<<<<<< HEAD
=======
  persistenceMode,
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  onNavigate,
  onAuthSuccess,
  onContinueGuest,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Peshawar');
  const [organization, setOrganization] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Forgot password states
  const [resetStage, setResetStage] = useState<'request' | 'verify'>('request');
  const [resetCode, setResetCode] = useState('');
  const [demoIssuedCode, setDemoIssuedCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        onAuthSuccess(res.user);
      } else if (mode === 'register') {
        const res = await api.register({ fullName, email, password, city, organization });
        onAuthSuccess(res.user);
      } else if (resetStage === 'request') {
        const res = await api.forgotPassword(email);
        setSuccessMsg(res.message);
        if (res.demoVerificationCode) {
          setDemoIssuedCode(res.demoVerificationCode);
          setResetCode(res.demoVerificationCode);
        }
        setResetStage('verify');
      } else {
        const res = await api.resetPassword({ email, code: resetCode, newPassword });
        setSuccessMsg(res.message);
        setTimeout(() => onNavigate('login'), 900);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'login'
      ? 'Sign in to HYDROINTEL'
      : mode === 'register'
      ? 'Create your account'
      : 'Reset your password';

  const subtitle =
    mode === 'login'
      ? 'Access saved prediction history, generated PDF reports, and personal dashboard settings.'
      : mode === 'register'
      ? 'Save flood risk evaluations and preparedness reports across sessions.'
      : 'Demo mode uses a temporary on-screen verification code instead of outbound email.';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F4F7FB] dark:bg-[#07101D] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Left cinematic visual panel */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between p-12 overflow-hidden bg-[#060E1A]">
        <img
          src={aerialFloodImg}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,16,29,0.72) 0%, rgba(7,16,29,0.42) 45%, rgba(7,16,29,0.92) 100%)',
          }}
        />
        <div className="relative z-10">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-white cursor-pointer"
          >
            <BrandLogo size={34} />
          </button>
        </div>
        <div className="relative z-10 max-w-lg">
          <p className="text-xs font-medium text-[#7DD3FC] mb-3">
            Environmental Intelligence Platform
          </p>
          <h2 className="font-display text-3xl xl:text-4xl font-bold text-white leading-tight text-balance">
            Predict Smarter. Prepare Better.
          </h2>
          <p className="mt-4 text-sm text-slate-200/85 leading-relaxed">
            Explore Khyber Pakhtunkhwa river basins, evaluate environmental risk parameters, inspect historical CSV datasets, and generate structured preparedness PDF reports.
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 space-y-2 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>Peshawar · Nowshera · Charsadda</span>
              <span aria-hidden="true">·</span>
              <span>Swat · Mardan · D.I. Khan</span>
            </div>
            <p className="text-slate-400">
              Created &amp; Developed by{' '}
              <span className="font-semibold text-white tracking-wide">ZAYED ZUBAIR</span>
            </p>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-10">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-[#94A3B8] hover:text-[#1677C8] dark:hover:text-[#28A7E8] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Homepage</span>
            </button>
            <div className="lg:hidden">
              <BrandLogo size={26} />
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8]">{subtitle}</p>

<<<<<<< HEAD
          {/* Transparent Demo Authentication Notice */}
          <div className="mt-5 rounded-lg p-3.5 bg-[#1677C8]/8 dark:bg-[#28A7E8]/10 border border-[#1677C8]/20 dark:border-[#28A7E8]/25 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#1677C8] dark:text-[#28A7E8] shrink-0 mt-0.5" />
            <span>
              <strong>Demo Mode Authentication:</strong> Accounts are stored locally on the application server with salted <span className="font-mono">scrypt</span> password hashes (never plain text). This is a demo-mode authentication service, not production SSO.
            </span>
=======
          {/* Transparent Authentication Storage Notice */}
          <div className="mt-5 rounded-lg p-3.5 bg-[#1677C8]/8 dark:bg-[#28A7E8]/10 border border-[#1677C8]/20 dark:border-[#28A7E8]/25 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#1677C8] dark:text-[#28A7E8] shrink-0 mt-0.5" />
            {persistenceMode === 'supabase' ? (
              <span>
                <strong>Persistent Cloud Storage Active:</strong> Accounts, sessions, predictions, and reports are stored securely in Supabase PostgreSQL with salted <span className="font-mono">scrypt</span> password hashes (never plain text).
              </span>
            ) : (
              <span>
                <strong>Demo Mode Authentication:</strong> Accounts use salted <span className="font-mono">scrypt</span> password hashes (never plain text) in temporary local server storage. Configure Supabase PostgreSQL environment variables for permanent cloud storage.
              </span>
            )}
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
          </div>

          {error && (
            <div className="mt-4 rounded-lg p-3 text-sm bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mt-4 rounded-lg p-3 text-sm bg-[#0DAD83]/12 border border-[#0DAD83]/30 text-[#0A8A68] dark:text-[#6EE7B7]">
              {successMsg}
              {demoIssuedCode && (
                <div className="mt-2 font-mono text-base font-bold tracking-widest">
                  Code: {demoIssuedCode}
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-fullname" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ayesha Khan"
                  autoComplete="name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.com"
                autoComplete="email"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-city" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                    Preferred District
                  </label>
                  <select
                    id="auth-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                  >
                    {KP_LOCATION_NAMES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="auth-org" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                    Organization (Optional)
                  </label>
                  <input
                    id="auth-org"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Organization name"
                    autoComplete="organization"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'register') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMsg(null);
                        setResetStage('request');
                        onNavigate('forgot-password');
                      }}
                      className="text-xs text-[#0284C7] dark:text-[#28A7E8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'forgot-password' && resetStage === 'verify' && (
              <>
                <div>
                  <label htmlFor="auth-reset-code" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="auth-reset-code"
                    type="text"
                    required
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-new-password" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-300">
                    New Password
                  </label>
                  <input
                    id="auth-new-password"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                  ? 'Create Account'
                  : resetStage === 'request'
                  ? 'Issue Verification Code'
                  : 'Update Password'}
              </span>
            </button>
          </form>

          {/* Guest Access Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs text-slate-500 dark:text-slate-400">No account required</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            onClick={onContinueGuest}
            className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172235] text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-[#1677C8] dark:hover:border-[#28A7E8] transition-colors cursor-pointer"
          >
            Continue as Guest
          </button>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
            {mode === 'login' ? (
              <>
                New to HYDROINTEL?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    onNavigate('register');
                  }}
                  className="font-semibold text-[#0284C7] dark:text-[#28A7E8] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    onNavigate('login');
                  }}
                  className="font-semibold text-[#0284C7] dark:text-[#28A7E8] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </p>

          <p className="lg:hidden mt-8 pt-5 border-t border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-slate-400">
            Created &amp; Developed by{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200 tracking-wide">
              ZAYED ZUBAIR
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
