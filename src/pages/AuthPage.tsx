import React, { useState } from 'react';
import { 
  Code2, 
  Mail, 
  Lock, 
  User, 
  AtSign, 
  Phone,
  ArrowRight, 
  CheckCircle2, 
  KeyRound, 
  RefreshCw,
  ArrowLeft,
  Eye,
  EyeOff,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';

interface CountryCode {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
}

const COUNTRY_CODES: CountryCode[] = [
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳' },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { code: 'AE', name: 'UAE', dialCode: '+971', flag: '🇦🇪' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬' },
  { code: 'JP', name: 'Japan', dialCode: '+81', flag: '🇯🇵' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', flag: '🇧🇷' },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', flag: '🇳🇬' },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', flag: '🇵🇰' },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', flag: '🇿🇦' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', flag: '🇳🇱' },
  { code: 'ES', name: 'Spain', dialCode: '+34', flag: '🇪🇸' },
  { code: 'IT', name: 'Italy', dialCode: '+39', flag: '🇮🇹' },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', flag: '🇨🇭' },
  { code: 'SE', name: 'Sweden', dialCode: '+46', flag: '🇸🇪' },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: '🇵🇭' },
  { code: 'VN', name: 'Vietnam', dialCode: '+84', flag: '🇻🇳' },
  { code: 'ID', name: 'Indonesia', dialCode: '+62', flag: '🇮🇩' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾' },
  { code: 'KR', name: 'South Korea', dialCode: '+82', flag: '🇰🇷' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', flag: '🇳🇿' },
  { code: 'IE', name: 'Ireland', dialCode: '+353', flag: '🇮🇪' },
  { code: 'MX', name: 'Mexico', dialCode: '+52', flag: '🇲🇽' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦' },
  { code: 'EG', name: 'Egypt', dialCode: '+20', flag: '🇪🇬' },
  { code: 'TR', name: 'Turkey', dialCode: '+90', flag: '🇹🇷' }
];

export const AuthPage: React.FC = () => {
  const { 
    currentView, 
    setCurrentView, 
    login, 
    register, 
    verifyOtp, 
    pendingAuthEmail,
    addToast 
  } = useApp();

  // Register form state - starts empty
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [selectedCountryCode, setSelectedCountryCode] = useState('+91');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Login form state - starts empty (or prefilled with pendingAuthEmail if just registered)
  const [loginEmail, setLoginEmail] = useState(pendingAuthEmail || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // OTP state
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(45);
  const [tempOtpCode, setTempOtpCode] = useState('482910');

  // Forgot / Reset password state - starts empty
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'reset'>('request');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  // Handle Register
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regUsername.trim() || !regPassword.trim()) {
      addToast('Please fill in all required registration fields.', 'error');
      return;
    }
    if (regPassword.length < 6) {
      addToast('Password must be at least 6 characters long.', 'warning');
      return;
    }
    setLoading(true);
    const fullPhone = regPhone.trim() ? `${selectedCountryCode} ${regPhone.trim()}` : '';
    const success = await register(regName, regUsername, regEmail, regPassword, fullPhone);
    setLoading(false);
    if (success) {
      setLoginEmail(regEmail);
      const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
      setTempOtpCode(generatedOtp);
    }
  };

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      addToast('Please enter your email/username and password.', 'error');
      return;
    }
    setLoading(true);
    await login(loginEmail, loginPassword);
    setLoading(false);
  };

  // Handle OTP submission -> redirects to Login page as requested!
  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6) {
      addToast('Please enter the full 6-digit verification code.', 'warning');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const verified = verifyOtp(code);
      if (verified) {
        setLoginEmail(pendingAuthEmail || regEmail);
        setLoginPassword('');
      }
    }, 400);
  };

  // Handle OTP digit change
  const handleOtpChange = (index: number, val: string) => {
    if (val.length > 1) val = val.slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = val;
    setOtpDigits(newDigits);

    // Auto-focus next input
    if (val && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`);
      nextInput?.focus();
    }
  };

  // Handle Reset Password
  const handleResetRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      addToast('Please enter your email address.', 'error');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setResetStep('reset');
      addToast('Password reset code sent to ' + forgotEmail, 'info');
    }, 600);
  };

  const handlePasswordResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim() || newPassword.length < 6) {
      addToast('Please enter a new password (min 6 characters).', 'warning');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      addToast('Password reset successfully! Please sign in.', 'success');
      setCurrentView('login');
    }, 600);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-6 sm:py-12 px-3 sm:px-6 lg:px-8 bg-grid-pattern relative overflow-x-hidden w-full">
      
      {/* Background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] sm:w-[500px] h-[280px] sm:h-[350px] bg-teal-500/10 dark:bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Brand */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10">
        <div 
          onClick={() => setCurrentView('landing')}
          className="inline-flex items-center gap-2.5 cursor-pointer group mb-3"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-teal-600 dark:bg-teal-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform">
            <Code2 className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <span className="font-extrabold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white font-display">
            Dev<span className="text-teal-600 dark:text-teal-400">Collab</span>
          </span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
          Developer Collaboration & Networking Platform
        </p>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-lg relative z-10 px-0">
        <div className="bg-white dark:bg-slate-900 py-6 sm:py-8 px-4 sm:px-10 shadow-xl border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl w-full">
          
          {/* ================= REGISTER VIEW ================= */}
          {currentView === 'register' && (
            <div>
              <div className="mb-5 sm:mb-6">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  Create Developer Account
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Connect with complementary engineers and build projects together.
                </p>
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    placeholder="e.g. John Doe"
                    icon={<User className="w-4 h-4" />}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                  />

                  <Input
                    label="Username"
                    placeholder="e.g. johndoe_dev"
                    icon={<AtSign className="w-4 h-4" />}
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    required
                  />
                </div>

                <Input
                  label="Email Address"
                  type="email"
                  placeholder="e.g. john@example.com"
                  icon={<Mail className="w-4 h-4" />}
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  required
                />

                {/* Mobile Number with Country Dial Code Selector */}
                <div className="w-full">
                  <label className="block text-sm font-semibold tracking-wide text-slate-700 dark:text-slate-300 mb-1.5">
                    Mobile Number (Optional)
                  </label>
                  <div className="flex gap-2">
                    {/* Country Code Select */}
                    <div className="w-[125px] sm:w-36 shrink-0 relative">
                      <select
                        value={selectedCountryCode}
                        onChange={(e) => setSelectedCountryCode(e.target.value)}
                        className="w-full h-[42px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-300 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all cursor-pointer appearance-none truncate pr-7"
                        aria-label="Select Country Code"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option
                            key={`${c.code}-${c.dialCode}`}
                            value={c.dialCode}
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            {c.flag} {c.dialCode} ({c.name})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>

                    {/* Phone digits input */}
                    <div className="flex-1 min-w-0 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="98765 43210"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9\s-]/g, ''))}
                        className="w-full h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-300 dark:border-slate-800 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-normal">
                    Country code + phone for account verification and optional communication.
                  </p>
                </div>

                <Input
                  label="Password"
                  type={showRegPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  icon={<Lock className="w-4 h-4" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      tabIndex={-1}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  helperText="At least 6 characters with numbers and symbols."
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full mt-3 text-base"
                  loading={loading}
                  iconRight={<ArrowRight className="w-4 h-4" />}
                >
                  Create Account & Verify
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Already registered?{' '}
                  <button
                    onClick={() => setCurrentView('login')}
                    className="font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </div>
          )}

          {/* ================= OTP VERIFICATION VIEW ================= */}
          {currentView === 'verify_otp' && (
            <div>
              <div className="mb-5 sm:mb-6 text-center">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto mb-3">
                  <KeyRound className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  Verify Your Account
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  We sent a 6-digit verification code to <strong className="text-slate-900 dark:text-slate-100">{pendingAuthEmail}</strong>.
                </p>
              </div>

              {/* Temporary Verification Code Helper for Testing (Auto-Answer Removed) */}
              <div className="mb-5 sm:mb-6 p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 text-center shadow-sm">
                <div className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-2">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Temporary Verification Code (Testing)</span>
                </div>
                <div className="inline-flex items-center justify-center px-5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700/60 shadow-sm">
                  <span className="font-mono text-2xl font-black tracking-widest text-amber-600 dark:text-amber-400 select-all">
                    {tempOtpCode}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Please type the 6 digits above into the input boxes below.
                </p>
              </div>

              <form onSubmit={handleOtpSubmit} className="space-y-5 sm:space-y-6">
                
                {/* 6-box responsive input for mobile & desktop */}
                <div className="flex justify-center gap-1 sm:gap-2.5 max-w-full mx-auto">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`otp-input-${idx}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      className="w-9 xs:w-10 sm:w-12 h-11 xs:h-12 sm:h-14 text-center text-base sm:text-xl font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 shadow-inner"
                    />
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs text-teal-800 dark:text-teal-300 text-center font-medium">
                  Enter the 6-digit verification code to confirm your developer account.
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full text-base font-semibold"
                  loading={loading}
                >
                  Verify & Proceed to Login
                </Button>

                <div className="flex items-center justify-between text-xs sm:text-sm text-slate-500 font-medium">
                  <span>Resend code in {otpTimer}s</span>
                  <button
                    type="button"
                    onClick={() => {
                      const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
                      setTempOtpCode(newOtp);
                      addToast(`New verification code: ${newOtp}`, 'info');
                    }}
                    className="text-teal-600 dark:text-teal-400 hover:underline font-semibold cursor-pointer"
                  >
                    Resend Code
                  </button>
                </div>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  onClick={() => setCurrentView('register')}
                  className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to registration</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= LOGIN VIEW ================= */}
          {currentView === 'login' && (
            <div>
              <div className="mb-6">
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Welcome Back, Developer
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Sign in to access your connections, messages, and projects.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <Input
                  label="Email or Username"
                  placeholder="e.g. developer@domain.com or username"
                  icon={<Mail className="w-4 h-4" />}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-semibold tracking-wide text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setCurrentView('forgot_password')}
                      className="text-xs text-teal-600 dark:text-teal-400 hover:underline cursor-pointer font-medium"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    type={showLoginPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    icon={<Lock className="w-4 h-4" />}
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        tabIndex={-1}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full mt-3 text-base"
                  loading={loading}
                >
                  Sign In to DevCollab
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Don't have an account?{' '}
                  <button
                    onClick={() => setCurrentView('register')}
                    className="font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Register New Account
                  </button>
                </p>
              </div>
            </div>
          )}

          {/* ================= FORGOT / RESET PASSWORD VIEW ================= */}
          {(currentView === 'forgot_password' || currentView === 'reset_password') && (
            <div>
              <div className="mb-6">
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {resetStep === 'request' ? 'Reset Your Password' : 'Enter New Password'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {resetStep === 'request'
                    ? "Enter your verified email address or username and we'll send you a password reset code."
                    : 'Create a new secure password for your account.'}
                </p>
              </div>

              {resetStep === 'request' ? (
                <form onSubmit={handleResetRequest} className="space-y-4">
                  <Input
                    label="Email Address or Username"
                    type="text"
                    placeholder="e.g. developer@domain.com"
                    icon={<Mail className="w-4 h-4" />}
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full mt-3 text-base"
                    loading={loading}
                  >
                    Send Reset Code
                  </Button>
                </form>
              ) : (
                <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
                  <Input
                    label="Verification Code"
                    placeholder="123456"
                    icon={<KeyRound className="w-4 h-4" />}
                    defaultValue="123456"
                    required
                  />

                  <Input
                    label="New Password"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    icon={<Lock className="w-4 h-4" />}
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        tabIndex={-1}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    helperText="At least 6 characters."
                    required
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full mt-3 text-base"
                    loading={loading}
                  >
                    Update Password & Sign In
                  </Button>
                </form>
              )}

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  onClick={() => setCurrentView('login')}
                  className="text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
