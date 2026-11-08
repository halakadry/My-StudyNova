import { useState, useEffect, useRef } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import api from '../services/api';
import { setTwoFactorToken } from '../services/twoFactor';
import { useLanguage } from '../i18n/useLanguage';
import LanguageMenu from '../components/LanguageMenu';
import './Dashboard.css';

// Step 2 of login: enter the 6-digit code that was emailed to the user
function VerifyCode({ user, onVerified }) {
  const { t, lang, dir } = useLanguage();
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(true);
  const [email, setEmail] = useState(user.email);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef(null);
  const sentOnce = useRef(false);

  const sendCode = async () => {
    setSending(true);
    setError('');
    setInfo('');
    try {
      const res = await api.post('/2fa/send', { language: lang });
      if (res.data.email) setEmail(res.data.email);
      if (sentOnce.current) setInfo(t('codeSent'));
      setCooldown(60);
    } catch (err) {
      const data = err.response?.data || {};
      if (data.code === 'WAIT') {
        // A code was sent less than a minute ago - it is still valid
        if (data.email) setEmail(data.email);
        setCooldown(60);
        if (sentOnce.current) setError(t('errCodeWait'));
      } else {
        setError(t('errCodeSend'));
      }
    } finally {
      sentOnce.current = true;
      setSending(false);
      inputRef.current?.focus();
    }
  };

  // Send the first code as soon as the screen opens
  useEffect(() => {
    sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown for "send a new code"
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = async (e) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setVerifying(true);
    setError('');
    setInfo('');
    try {
      const res = await api.post('/2fa/verify', { code, remember });
      if (res.data.token) setTwoFactorToken(user.uid, res.data.token);
      onVerified();
    } catch (err) {
      const data = err.response?.data || {};
      if (data.code === 'WRONG') setError(t('errCodeWrong', { n: data.attemptsLeft }));
      else if (data.code === 'EXPIRED') setError(t('errCodeExpired'));
      else if (data.code === 'TOO_MANY') setError(t('errCodeTooMany'));
      else setError(t('errCodeSend'));
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="db-page" dir={dir} lang={lang}>
      <div className="db-verify">
        <div className="db-verify-top">
          <div className="db-logo-text" dir="ltr">
            Study<span>Nova</span>
          </div>
          <LanguageMenu />
        </div>

        <div className="db-panel db-verify-card">
          <h1 className="db-section-title" style={{ fontSize: 24 }}>
            {t('verifyTitle')}
          </h1>
          <p className="db-subtle" style={{ margin: '0 0 20px' }}>
            {t('verifyHint', { email })}
          </p>

          <form onSubmit={verify} className="db-support-form">
            <div className="db-field">
              <label htmlFor="verify-code">{t('codeLabel')}</label>
              <input
                ref={inputRef}
                id="verify-code"
                className="db-input db-code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                dir="ltr"
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>

            <label className="db-check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {t('rememberDevice')}
            </label>

            {error && (
              <div className="db-error" style={{ margin: 0 }} role="alert">
                {error}
              </div>
            )}
            {info && <p className="db-success" style={{ margin: 0 }}>{info}</p>}

            <button type="submit" className="db-btn db-btn-primary" disabled={verifying || code.length !== 6}>
              {verifying ? t('verifying') : t('verifyBtn')}
            </button>
          </form>

          <div className="db-verify-links">
            <button
              type="button"
              className="db-btn db-btn-small db-btn-ghost"
              onClick={sendCode}
              disabled={sending || cooldown > 0}
            >
              {cooldown > 0 ? t('resendIn', { n: cooldown }) : t('resendCode')}
            </button>
            <button type="button" className="db-btn db-btn-small db-btn-ghost" onClick={() => signOut(auth)}>
              {t('logOut')}
            </button>
          </div>

          <p className="db-item-meta" style={{ marginTop: 14 }}>
            {t('checkSpam')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default VerifyCode;