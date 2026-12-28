import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { hmsApi } from '../store/api';
import { UserRole } from '../types';
import { getClinicMapUrl, isValidPhone10, sanitizePhone10 } from '../utils';
import { Footer } from '../layout/Footer';
import { ClinicGallery } from '../shared/ClinicGallery';
import { CLINIC_NAME, CLINIC_TAGLINE, ClinicLogo } from '../shared/ClinicLogo';

export const LoginPage: React.FC = () => {
  const { login, register, accountExists, resetPassword, settings } = useHMS();
  const [modalOpen, setModalOpen] = useState(true);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [loginMethod, setLoginMethod] = useState<'mobile' | 'email'>('email');
  const [submitting, setSubmitting] = useState(false);
  const [showLoginPhone, setShowLoginPhone] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [remember] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Clean empty login inputs (no prefilled doctor name/number)
  const [phoneLogin, setPhoneLogin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Sign Up fields — stored for future visits
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('patient');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>(
    'Prefer not to say'
  );
  const [bloodGroup, setBloodGroup] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [insuranceId, setInsuranceId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const openAuthModal = (targetMode: 'login' | 'signup') => {
    setMode(targetMode);
    setError('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const openForgotMode = () => {
    setMode('forgot');
    setForgotStep('request');
    setForgotIdentifier('');
    setOtpInput('');
    setNewPassword('');
    setConfirmPassword('');
    setGeneratedOtp('');
    setError('');
    setSuccessMsg('');
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const id = forgotIdentifier.trim();
    if (!id) {
      setError('Please enter your registered mobile number, email, or Unique ID.');
      return;
    }
    const apiRes = await hmsApi.requestOtp(id);
    if (!apiRes.networkError) {
      if (!apiRes.ok) {
        setError(apiRes.error || 'Could not generate OTP.');
        return;
      }
      if (apiRes.smsSent) {
        // Real SMS sent to user's phone — NEVER expose or auto-fill OTP on screen!
        setGeneratedOtp('__SERVER_SMS__');
        setOtpInput('');
        setForgotStep('verify');
        setSuccessMsg(
          `6-digit OTP sent to ${apiRes.maskedPhone || 'your registered mobile number'} via WhatsApp / SMS. Valid for 5 minutes.`
        );
        return;
      }
      if (apiRes.otp) {
        setGeneratedOtp(apiRes.otp);
        setOtpInput('');
        setForgotStep('verify');
        setSuccessMsg(`Verification Code: ${apiRes.otp}`);
        return;
      }
    }
    if (!accountExists(id)) {
      setError('No account found with this mobile number or email.');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setForgotStep('verify');
    setSuccessMsg(`Verification Code: ${code}`);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (otpInput.trim().length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (generatedOtp === '__SERVER_SMS__') {
      const apiReset = await hmsApi.resetPassword(forgotIdentifier, newPassword, otpInput.trim());
      if (!apiReset.ok) {
        setError(apiReset.error || 'Invalid or expired OTP.');
        return;
      }
    } else {
      if (otpInput.trim() !== generatedOtp) {
        setError('Invalid verification code. Please check and try again.');
        return;
      }
      const res = resetPassword(forgotIdentifier, newPassword, otpInput.trim());
      if (!res.ok) {
        setError(res.error || 'Could not reset password.');
        return;
      }
    }
    setMode('login');
    setPassword('');
    setError('');
    setSuccessMsg('Password reset successful! Please sign in with your new password.');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    const identifier = (loginMethod === 'mobile' ? phoneLogin : email).trim();
    if (loginMethod === 'mobile' && !isValidPhone10(identifier)) {
      setError('Please enter an exact 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await login(identifier, password, remember);
      if (!res.ok) setError(res.error || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    if (!fullName.trim() || !regEmail.trim() || !regPhone.trim() || regPassword.length < 6) {
      setError('Please enter your name, email, mobile number, and a password (min 6 characters).');
      return;
    }
    if (!isValidPhone10(regPhone)) {
      setError('Mobile number must be exactly 10 digits.');
      return;
    }
    if (emergencyContact && emergencyContact.length !== 10) {
      setError('Emergency contact must be exactly 10 digits (or leave empty).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await register({
        name: fullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        role: regRole,
        dateOfBirth: dob || undefined,
        gender,
        bloodGroup: bloodGroup || undefined,
        address: address || undefined,
        emergencyContact: emergencyContact || undefined,
        insuranceId: insuranceId || undefined,
        specialization:
          regRole === 'doctor' || regRole === 'staff' ? specialization || undefined : undefined,
        licenseNumber: regRole === 'doctor' ? licenseNumber || undefined : undefined,
      });
      if (!res.ok) setError(res.error || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-brand-50/50 to-sky-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Subtle Top Header */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <ClinicLogo size={40} className="shadow-sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight text-slate-900 dark:text-white sm:text-base">
              {CLINIC_NAME}
            </p>
            <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
              {CLINIC_TAGLINE}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-secondary px-3 py-2 text-xs sm:px-4 sm:text-sm"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="btn-primary px-3 py-2 text-xs sm:px-4 sm:text-sm"
          >
            Register
          </button>
        </div>
      </header>

      {/* Clean Minimal Center Hero (visible behind/when popup closed) */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-88px)] max-w-4xl flex-col items-center justify-center px-6 pb-16 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 dark:bg-brand-900/30 dark:text-brand-300 dark:ring-brand-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Your Health is our priority
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
          {settings.clinicName}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
          Book appointments, view online medical reports, manage doctor schedules, and share feedback — all in one secure portal.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-primary px-6 py-3"
          >
            <UserCheck className="h-4 w-4" />
            Sign In to Portal
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="btn-secondary px-6 py-3"
          >
            <UserPlus className="h-4 w-4" />
            New User Registration
          </button>
        </div>

        <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-medium text-slate-600 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300">
          <Clock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
          {settings.workingHours}
        </p>
        <a
          href={getClinicMapUrl(settings.address, settings.mapUrl)}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50/90 px-4 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300"
        >
          <MapPin className="h-3.5 w-3.5" />
          {settings.address} • Open in Google Maps
        </a>
      </main>

      <div className="relative z-10 pb-12">
        <ClinicGallery onBookClick={() => openAuthModal('login')} />
      </div>

      <Footer minimal />

      {/* Centered Login / Register Popup Modal (Mobile & Desktop) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'login' ? 'Sign In' : 'Create Account'}
        >
          <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close popup"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2.5 pr-8">
              <ClinicLogo size={40} className="shadow-sm" />
              <div>
                <h2 className="text-lg font-bold leading-tight text-slate-900 dark:text-white">
                  {mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Reset Password'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {CLINIC_NAME}
                </p>
              </div>
            </div>

            {/* Sign In / Create Account Switcher (hidden on forgot screen) */}
            {mode !== 'forgot' && (
              <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === 'login'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === 'signup'
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Account
                </button>
              </div>
            )}

            {successMsg && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
                {successMsg}
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}

            {mode === 'forgot' ? (
              forgotStep === 'request' ? (
                <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Enter your registered mobile number or email address to receive a 6-digit verification code.
                  </p>
                  <div>
                    <label className="label" htmlFor="forgot-id">
                      Mobile Number or Email
                    </label>
                    <input
                      id="forgot-id"
                      type="text"
                      className="input"
                      placeholder="Enter registered mobile or email"
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full py-3">
                    <KeyRound className="h-4 w-4" />
                    Send Verification Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setSuccessMsg('');
                    }}
                    className="btn-ghost w-full text-xs"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Sign In
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="mt-5 space-y-3.5">
                  <div>
                    <label className="label" htmlFor="forgot-otp">
                      6-Digit Verification Code
                    </label>
                    <input
                      id="forgot-otp"
                      type="text"
                      inputMode="numeric"
                      minLength={6}
                      maxLength={6}
                      pattern="[0-9]{6}"
                      className="input tracking-widest"
                      placeholder="Enter 6-digit code"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="forgot-new-pwd">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-new-pwd"
                        type={showNewPwd ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Min 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                      >
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="forgot-confirm-pwd">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-confirm-pwd"
                        type={showConfirmPwd ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Re-enter new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="btn-primary w-full py-3">
                    Update Password
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('request');
                      setError('');
                      setSuccessMsg('');
                    }}
                    className="btn-ghost w-full text-xs"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Mobile / Email
                  </button>
                </form>
              )
            ) : mode === 'login' ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                {/* Unique ID / Email vs Mobile Number Toggle */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 p-1 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('email');
                      setError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                      loginMethod === 'email'
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Unique ID / Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('mobile');
                      setError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                      loginMethod === 'mobile'
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Mobile Number
                  </button>
                </div>

                {loginMethod === 'mobile' ? (
                  <div>
                    <label className="label" htmlFor="login-phone">
                      Mobile Number
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                        +91
                      </span>
                      <input
                        id="login-phone"
                        name="login-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        minLength={10}
                        maxLength={10}
                        pattern="[0-9]{10}"
                        style={
                          showLoginPhone
                            ? undefined
                            : ({ WebkitTextSecurity: 'disc' } as React.CSSProperties)
                        }
                        className="input pl-12 pr-20 tracking-wider"
                        placeholder="10-digit mobile"
                        value={phoneLogin}
                        onChange={(e) => setPhoneLogin(sanitizePhone10(e.target.value))}
                        required
                      />
                      <span className="pointer-events-none absolute right-9 text-[10px] font-semibold text-slate-400">
                        {phoneLogin.length}/10
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLoginPhone((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showLoginPhone ? 'Hide mobile number' : 'Show mobile number'}
                        title={showLoginPhone ? 'Hide mobile number' : 'Show mobile number'}
                      >
                        {showLoginPhone ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="label" htmlFor="login-email">
                      Unique ID or Email
                    </label>
                    <input
                      id="login-email"
                      name="login-identifier"
                      type="text"
                      autoComplete="username"
                      className="input"
                      placeholder="Enter Unique ID (e.g., HCC-PT-1234) or Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="label mb-0" htmlFor="login-password">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={openForgotMode}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline dark:text-brand-400"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="login-password"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="input pr-10"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="mt-5 space-y-3.5">
                <div>
                  <label className="label">Account Type</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['patient', 'doctor', 'staff'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegRole(r)}
                        className={`rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize transition ${
                          regRole === r
                            ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Full Name *</label>
                    <input
                      className="input"
                      placeholder="Enter full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Mobile Number * ({regPhone.length}/10)</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      className="input tracking-wider"
                      placeholder="10-digit number"
                      value={regPhone}
                      onChange={(e) => setRegPhone(sanitizePhone10(e.target.value))}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Email *</label>
                    <input
                      type="email"
                      className="input"
                      placeholder="Enter email address"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Password *</label>
                    <div className="relative">
                      <input
                        type={showRegPwd ? 'text' : 'password'}
                        className="input pr-10"
                        placeholder="Min 6 characters"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPwd((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label={showRegPwd ? 'Hide password' : 'Show password'}
                      >
                        {showRegPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {regRole === 'patient' ? (
                  <div className="grid gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-2">
                    <div>
                      <label className="label">Date of Birth</label>
                      <input
                        type="date"
                        className="input"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Gender</label>
                      <select
                        className="input"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as typeof gender)}
                      >
                        <option>Prefer not to say</option>
                        <option>Female</option>
                        <option>Male</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Blood Group</label>
                      <select
                        className="input"
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                      >
                        <option value="">Select (optional)</option>
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Insurance ID</label>
                      <input
                        className="input"
                        placeholder="Optional"
                        value={insuranceId}
                        onChange={(e) => setInsuranceId(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label">Emergency / Attendant Contact ({emergencyContact.length}/10)</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        minLength={10}
                        maxLength={10}
                        pattern="[0-9]{10}"
                        className="input tracking-wider"
                        placeholder="10-digit contact (optional)"
                        value={emergencyContact}
                        onChange={(e) => setEmergencyContact(sanitizePhone10(e.target.value))}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-2">
                    <div>
                      <label className="label">Specialization / Title</label>
                      <input
                        className="input"
                        placeholder="Optional"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                      />
                    </div>
                    {regRole === 'doctor' && (
                      <div>
                        <label className="label">License / Registration ID</label>
                        <input
                          className="input"
                          placeholder="Optional"
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="label">Address</label>
                  <input
                    className="input"
                    placeholder="City, area (optional)"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
