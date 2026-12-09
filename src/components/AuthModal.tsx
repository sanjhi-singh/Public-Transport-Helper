import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { Language, TranslationDict } from '../data/translations';
import { formatFirebaseErrorMessage } from '../firebase';
import {
  sendFirebasePasswordReset,
  signInWithFirebaseEmail,
  signInWithFirebaseGoogle,
  signUpWithFirebaseEmail,
} from '../services/firebaseAccountService';
import type { AccountUserProfile } from '../types/account';

interface AuthModalProps {
  t: TranslationDict;
  language: Language;
  highContrast: boolean;
  initialMode?: 'signin' | 'register' | 'forgot';
  onClose: () => void;
  onAuthSuccess: (
    user: AccountUserProfile,
    isNewAccount: boolean,
    extraToast?: string
  ) => void;
}

export function AuthModal({
  t,
  language,
  highContrast,
  initialMode = 'signin',
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'register' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);

  const switchMode = (nextMode: 'signin' | 'register' | 'forgot') => {
    setMode(nextMode);
    setErrorMessage(null);
    setForgotSuccess(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setForgotSuccess(null);
    setIsGoogleLoading(true);
    try {
      const profile = await signInWithFirebaseGoogle({
        preferredLanguage: language,
        highContrastMode: highContrast,
      });
      onAuthSuccess(profile, false);
      onClose();
    } catch (err) {
      setErrorMessage(
        formatFirebaseErrorMessage(err, 'Google sign-in failed. Please try again.')
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setForgotSuccess(null);

    const normalizedEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage(t.authErrorInvalidEmail);
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      try {
        await sendFirebasePasswordReset(normalizedEmail);
        setForgotSuccess(
          'Password reset email sent. Please check your inbox and spam folder.'
        );
      } catch (err) {
        setErrorMessage(
          formatFirebaseErrorMessage(err, 'Unable to send password reset email.')
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && name.trim().length < 2) {
      setErrorMessage(t.authErrorNameRequired);
      return;
    }
    if (password.length < 6) {
      setErrorMessage(t.authErrorShortPassword);
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setErrorMessage(t.authErrorPasswordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        const { profile, verificationEmailSent } = await signUpWithFirebaseEmail({
          fullName: name.trim(),
          email: normalizedEmail,
          password,
          phoneNumber: phone.trim(),
          preferredLanguage: language,
          highContrastMode: highContrast,
        });
        onAuthSuccess(
          profile,
          true,
          verificationEmailSent
            ? 'Account created! A verification link has been sent to your email.'
            : t.authRegisteredToast
        );
      } else {
        const profile = await signInWithFirebaseEmail(normalizedEmail, password, {
          preferredLanguage: language,
          highContrastMode: highContrast,
        });
        onAuthSuccess(profile, false);
      }
      onClose();
    } catch (err) {
      setErrorMessage(
        formatFirebaseErrorMessage(err, t.authErrorWrongCredentials)
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 bw:bg-black/85 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white bw:bg-black rounded-t-2xl sm:rounded-2xl border border-slate-200 bw:border-2 bw:border-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bw:border-white bg-blue-900 bw:bg-black text-white">
          <div className="flex items-start gap-3">
            {mode === 'signin' ? (
              <LogIn className="w-5 h-5 text-emerald-400 bw:text-white shrink-0 mt-0.5" />
            ) : mode === 'register' ? (
              <UserPlus className="w-5 h-5 text-emerald-400 bw:text-white shrink-0 mt-0.5" />
            ) : (
              <KeyRound className="w-5 h-5 text-emerald-400 bw:text-white shrink-0 mt-0.5" />
            )}
            <div>
              <h2 id="auth-modal-title" className="text-lg font-bold">
                {mode === 'signin'
                  ? t.authTitleSignIn
                  : mode === 'register'
                  ? t.authTitleRegister
                  : t.authForgotPasswordTitle}
              </h2>
              <p className="text-xs text-blue-100 bw:text-neutral-300 mt-0.5">
                {t.authSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-blue-100 bw:text-white hover:text-white hover:bg-blue-800 bw:hover:bg-white bw:hover:text-black transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
        >
          {mode !== 'forgot' ? (
            <div
              role="tablist"
              aria-label={t.accountLabel}
              className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 bw:bg-black border border-slate-200 bw:border-white"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                    : 'text-slate-700 hover:text-slate-950 bw:text-white'
                }`}
              >
                {t.signIn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-blue-900 text-white bw:bg-white bw:text-black'
                    : 'text-slate-700 hover:text-slate-950 bw:text-white'
                }`}
              >
                {t.createAccount}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline bw:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.authBackToSignIn}</span>
            </button>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50 text-red-800 bw:bg-black bw:border-white bw:text-white text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 bw:text-white" />
              <span>{errorMessage}</span>
            </div>
          )}

          {forgotSuccess && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 bw:bg-black bw:border-white bw:text-white text-xs font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 bw:text-white" />
              <span>{forgotSuccess}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-full-name"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
              >
                {t.authNameLabel}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 bw:text-neutral-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.authNamePlaceholder}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm text-slate-900 bw:text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
            >
              {t.authEmailLabel}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 bw:text-neutral-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.authEmailPlaceholder}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm text-slate-900 bw:text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-600"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-phone"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
              >
                {t.contactPhoneLabel} ({t.optionalLabel})
              </label>
              <input
                id="auth-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm text-slate-900 bw:text-white placeholder:text-slate-400"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 bw:text-white"
                >
                  {t.authPasswordLabel}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-blue-700 hover:underline bw:text-white"
                  >
                    {t.authForgotPasswordLink}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 bw:text-neutral-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'signin' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.authPasswordPlaceholder}
                  className="w-full min-h-[44px] pl-9 pr-11 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm text-slate-900 bw:text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? t.authHidePassword : t.authShowPassword
                  }
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 bw:text-white absolute right-1 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
              >
                {t.authConfirmPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 bw:text-neutral-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.authConfirmPasswordPlaceholder}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm text-slate-900 bw:text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isGoogleLoading}
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 disabled:opacity-60 bw:bg-white bw:text-black bw:hover:bg-neutral-200 inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{t.authSubmitting}</span>
              </>
            ) : mode === 'signin' ? (
              <>
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{t.authSubmitSignIn}</span>
              </>
            ) : mode === 'register' ? (
              <>
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{t.authSubmitRegister}</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>{t.authForgotSubmit}</span>
              </>
            )}
          </button>

          {mode !== 'forgot' && (
            <>
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 bw:border-neutral-800" />
                <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bw:text-neutral-400">
                  or
                </span>
                <div className="flex-grow border-t border-slate-200 bw:border-neutral-800" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSubmitting || isGoogleLoading}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black hover:bg-slate-50 bw:hover:bg-neutral-900 text-xs font-semibold text-slate-800 bw:text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.25 0-6.01-2.2-7-5.15H.98v3.14C3.01 21.17 7.18 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5 13.99c-.25-.72-.39-1.5-.39-2.29s.14-1.57.39-2.29V6.27H.98A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.28 5.43L5 13.99Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.56c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.3 0 12 0 7.18 0 3.01 2.83.98 6.27l4.02 3.14c.99-2.95 3.75-4.85 7-4.85Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="pt-2 border-t border-slate-100 bw:border-neutral-800 text-center text-xs text-slate-600 bw:text-neutral-300">
                {mode === 'signin' ? (
                  <>
                    <span>{t.authSwitchToRegisterPrompt} </span>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-blue-700 hover:underline bw:text-white"
                    >
                      {t.createAccount}
                    </button>
                  </>
                ) : (
                  <>
                    <span>{t.authSwitchToSignInPrompt} </span>
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-semibold text-blue-700 hover:underline bw:text-white"
                    >
                      {t.signIn}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
