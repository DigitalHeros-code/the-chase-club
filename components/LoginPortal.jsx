'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Eye, EyeOff, KeyRound, LogIn, MapPin, Ticket } from 'lucide-react';
import FormStage, { StageCard, StagePage } from './FormStage';
import { AGE_RANGES, SIGNUP_GENDERS, AREAS, REASONS, validateSignupAnswers } from '../lib/siteFacts';
import { toMobile } from '../lib/registration';

// One tap per answer: a row of choice buttons.
function ChoiceRow({ id, label, options, value, onPick, wrap = true }) {
  return (
    <div className="form-group">
      <span className="group-label" id={id}>{label}</span>
      <div className={`choice-row${wrap ? ' wrap' : ''}`} role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`choice ${value === o.value ? 'on' : ''}`} onClick={() => onPick(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Password box with a show/hide eye, so nobody has to type it twice blind.
function PasswordField({ id, label, name, value, onChange, placeholder, autoComplete, children }) {
  const [show, setShow] = useState(false);
  return (
    <div className="form-group">
      <div className="stage-label-row"><label htmlFor={id}>{label}</label>{children}</div>
      <div className="stage-pass">
        <input id={id} type={show ? 'text' : 'password'} name={name} required className="input-field" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
    </div>
  );
}

const JOIN_FACTS = [
  { key: 'when', icon: <CalendarDays size={20} />, title: 'Sundays', sub: 'Runs and park games' },
  { key: 'where', icon: <MapPin size={20} />, title: 'Delhi parks', sub: 'Nehru Park, Lodhi Garden, Dwarka' },
  { key: 'price', icon: <Ticket size={20} />, title: 'Free to join', sub: 'Takes about a minute' }
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Opens on sign-up, because the buttons say "Join free"; places that say
// "Sign in" pass start="login".
export default function LoginPortal({ onComplete, onCancel, start = 'register' }) {
  const { login, register, forgotPassword } = useAuth();

  const [tab, setTab] = useState(start); // login | register | forgot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Shared
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register-only
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  // Joining is two short steps: 1 = your details, 2 = four quick questions.
  const [step, setStep] = useState(1);
  const [instagram, setInstagram] = useState('');
  // Four quick questions (age, gender, area, why). Club Admin sees them per
  // member; the site only ever shows totals.
  const [answers, setAnswers] = useState({ ageRange: '', gender: '', area: '', reason: '' });
  const answer = (key) => (value) => { setAnswers((a) => ({ ...a, [key]: value })); setError(''); };

  // Forgot password: step 'email' sends a 6-digit code to that Gmail,
  // step 'code' takes the code plus a new password and signs in.
  const [forgotStep, setForgotStep] = useState('email');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [resendIn, setResendIn] = useState(0);
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Signing up or signing in never needs admin approval — everyone gets
  // straight into the site. Approval only applies to a request to join a
  // run (which unlocks that run's details) or to play the club games.
  const handleAuthResult = (res) => {
    if (!res.success) {
      setError(res.error || 'Something went wrong.');
      return;
    }
    if (onComplete) onComplete(res.user);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await login(email.trim(), password);
    setBusy(false);
    handleAuthResult(res);
  };

  const detailsError = () => {
    if (name.trim().length < 2) return 'Enter your name.';
    if (!EMAIL_RE.test(email.trim())) return 'Enter a valid Gmail address.';
    if (phone.replace(/\D/g, '').length !== 10) return 'Enter a valid 10-digit mobile number.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    return '';
  };

  const goStep = (n) => {
    setStep(n);
    document.querySelector('.stage-main .stage-card')?.scrollIntoView({ block: 'nearest' });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const problem = detailsError();
    setError(problem);
    if (problem) {
      setStep(1);
      return;
    }
    if (step === 1) {
      goStep(2);
      return;
    }
    const { error: answerError } = validateSignupAnswers(answers);
    if (answerError) {
      setError(answerError);
      return;
    }

    setBusy(true);
    const res = await register({ name, email: email.trim(), phone: phone.replace(/\D/g, ''), password, instagram, answers });
    setBusy(false);
    // An email or number that is already taken is fixed on the first step.
    if (!res.success && /email|gmail|mobile|number|already/i.test(res.error || '')) goStep(1);
    handleAuthResult(res);
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter the Gmail address you registered with.');
      return;
    }
    setBusy(true);
    const res = await forgotPassword({ action: 'send', email: email.trim() });
    setBusy(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setForgotStep('code');
    setCode('');
    setResendIn(30);
    setNotice(`We sent a 6-digit code to ${res.sentTo || email.trim()}. It works for 10 minutes. Can't see it? Check Spam or Promotions.`);
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (code.replace(/\D/g, '').length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    if (password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    const res = await forgotPassword({ action: 'reset', email: email.trim(), code: code.replace(/\D/g, ''), password });
    setBusy(false);
    handleAuthResult(res);
  };

  const switchTab = (next) => {
    setTab(next);
    setStep(1);
    setError('');
    setNotice('');
    if (next === 'forgot') {
      setForgotStep('email');
      setPassword('');
      setCode('');
    }
  };

  const messages = (
    <>
      {error && <div className="form-error-banner" role="alert"><AlertCircle size={16} /><span>{error}</span></div>}
      {notice && !error && <div className="form-notice-banner" role="status"><CheckCircle2 size={16} /><span>{notice}</span></div>}
    </>
  );

  if (tab === 'register') {
    return (
      <FormStage label="Join The Chase Club" image="/assets/home/women-running.jpg" onClose={onCancel}>
        <StagePage poster="/assets/home/women-running.jpg" title="Join The Chase Club" facts={JOIN_FACTS} cardTitle={<>Registration <span>{step} of 2</span></>}>
          {messages}
          <form onSubmit={handleRegister} noValidate>
            {step === 1 ? (
              <>
                <p className="stage-lead">Welcome! To join the club, register below.</p>
                <div className="form-group">
                  <label htmlFor="reg-name">Name</label>
                  <input id="reg-name" type="text" required className="input-field" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-email">Email</label>
                  <input id="reg-email" type="email" name="chase-register-email" required className="input-field" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="none" />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-phone">Mobile number</label>
                  <div className="phone-field">
                    <span>+91</span>
                    <input id="reg-phone" type="tel" name="chase-register-phone" required inputMode="numeric" maxLength={14} className="input-field" placeholder="98765 43210" value={phone} onChange={(e) => setPhone(toMobile(e.target.value))} autoComplete="tel-national" />
                  </div>
                </div>
                <PasswordField id="reg-password" label="Password" name="chase-register-password" placeholder="At least 6 characters" value={password} onChange={setPassword} autoComplete="new-password" />
                <button type="submit" className="btn btn-accent btn-block">Continue</button>
              </>
            ) : (
              <>
                <ChoiceRow id="reg-age" label="Your age group" options={AGE_RANGES} value={answers.ageRange} onPick={answer('ageRange')} />
                <ChoiceRow id="reg-gender-q" label="Gender" options={SIGNUP_GENDERS} value={answers.gender} onPick={answer('gender')} />
                <div className="form-group">
                  <label htmlFor="reg-area">Where do you live?</label>
                  <select id="reg-area" className="input-field" value={answers.area} onChange={(e) => answer('area')(e.target.value)} required>
                    <option value="" disabled>Pick your area</option>
                    {AREAS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </div>
                <ChoiceRow id="reg-reason" label="What brings you here?" options={REASONS} value={answers.reason} onPick={answer('reason')} />
                <div className="form-group">
                  <label htmlFor="reg-ig">Instagram (optional)</label>
                  <div className="phone-field">
                    <span>@</span>
                    <input id="reg-ig" type="text" className="input-field" placeholder="yourhandle" value={instagram} onChange={(e) => setInstagram(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                  </div>
                </div>
                <div className="stage-two">
                  <button type="button" className="btn stage-grey" onClick={() => { setError(''); goStep(1); }} disabled={busy} aria-label="Back to your details"><ArrowLeft size={18} /></button>
                  <button type="submit" className="btn btn-accent" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
                </div>
                <p className="stage-fine">
                  By creating an account you agree to our <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.
                </p>
              </>
            )}
          </form>
          <p className="stage-foot">Already a member? <button type="button" className="text-link" onClick={() => switchTab('login')}>Sign in</button></p>
        </StagePage>
      </FormStage>
    );
  }

  if (tab === 'forgot') {
    return (
      <FormStage label="Reset your password" onClose={onCancel}>
        <StageCard icon={<KeyRound size={26} />} title="Reset your password" sub={forgotStep === 'email' ? 'We’ll email you a 6-digit code.' : 'Enter the code and pick a new password.'}>
          {messages}
          <form onSubmit={forgotStep === 'email' ? sendCode : handleReset}>
            <div className="form-group">
              <label htmlFor="forgot-email">Email</label>
              <input id="forgot-email" type="email" name="chase-forgot-email" required className="input-field" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="none" readOnly={forgotStep === 'code'} />
            </div>
            {forgotStep === 'code' && (
              <>
                <div className="form-group">
                  <label htmlFor="forgot-code">6-digit code</label>
                  <input id="forgot-code" type="text" name="chase-forgot-code" required className="input-field otp-field" placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoComplete="one-time-code" inputMode="numeric" maxLength={6} />
                </div>
                <PasswordField id="forgot-password" label="New password" name="chase-forgot-password" placeholder="At least 6 characters" value={password} onChange={setPassword} autoComplete="new-password" />
              </>
            )}
            <button type="submit" className="btn btn-accent btn-block" disabled={busy}>
              {forgotStep === 'email' ? (busy ? 'Sending code…' : 'Send code') : (busy ? 'Saving…' : 'Save and sign in')}
            </button>
            {forgotStep === 'code' && (
              <p className="stage-foot">
                {resendIn > 0
                  ? <span>Resend code in {resendIn}s</span>
                  : <button type="button" className="text-link" disabled={busy} onClick={sendCode}>Resend code</button>}
                {' · '}
                <button type="button" className="text-link" onClick={() => { setForgotStep('email'); setNotice(''); setError(''); }}>Change email</button>
              </p>
            )}
          </form>
          <div className="stage-more">
            <button type="button" className="btn btn-block stage-grey" onClick={() => switchTab('login')}>Back to sign in</button>
          </div>
        </StageCard>
      </FormStage>
    );
  }

  return (
    <FormStage label="Sign in" onClose={onCancel}>
      <StageCard icon={<LogIn size={26} />} title="Welcome to The Chase Club" sub="Please sign in or join below.">
        {messages}
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" name="chase-login-email" required className="input-field" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" autoCapitalize="none" />
          </div>
          <PasswordField id="login-password" label="Password" name="chase-login-password" placeholder="Your password" value={password} onChange={setPassword} autoComplete="current-password">
            <button type="button" className="stage-aside" onClick={() => switchTab('forgot')}>Forgot password?</button>
          </PasswordField>
          <button type="submit" className="btn btn-accent btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="stage-more">
          <button type="button" className="btn btn-block stage-grey" onClick={() => switchTab('register')}>New here? Join free</button>
          <button type="button" className="btn btn-block stage-grey" onClick={onCancel}>Browse as guest</button>
        </div>
      </StageCard>
    </FormStage>
  );
}
