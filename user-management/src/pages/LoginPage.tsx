import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LanguageSelect from '../components/LanguageSelect'
import PasswordInput from '../components/PasswordInput'
import { clearAdminToken, clearCurrentUser, isCurrentUser, isSessionToken, saveCurrentUser } from '../auth/session'
import { apiUrl } from '../api'
import { useLanguage } from '../i18n/LanguageContext'
import './LoginPage.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [mobileNumber, setMobileNumber] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError(false)
    const formData = new FormData(event.currentTarget)
    clearCurrentUser()
    clearAdminToken()

    try {
      const response = await fetch(apiUrl('/api/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobileNumber: String(formData.get('mobile') ?? '').trim(),
          password: String(formData.get('password') ?? ''),
        }),
      })
      setError(!response.ok)
      if (!response.ok) {
        setMessage(response.status === 403 ? t('paymentPendingLogin') : t('loginError'))
      }
      if (response.ok) {
        const data: unknown = await response.json()
        if (
          !data
          || typeof data !== 'object'
          || !('user' in data)
          || !isCurrentUser(data.user)
          || !('token' in data)
          || !isSessionToken(data.token)
        ) {
          setError(true)
          setMessage(t('loginProfileLoadError'))
          return
        }

        saveCurrentUser(data.user, data.token)
        navigate('/dashboard')
      }
    } catch {
      setError(true)
      setMessage(t('connectionError'))
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual" aria-label="Welcome">
        <div className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">N</span>
          <span>Nesavallar Nalasangam</span>
        </div>
        <div className="login-welcome">
          <span className="login-eyebrow">{t('loginEyebrow')}</span>
          <h1>{t('loginGreeting')}</h1>
          <p>{t('loginWelcomeText')}</p>
        </div>
        <div className="login-decoration" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="login-visual-footer">{t('simplerWay')}</p>
      </section>

      <section className="login-panel">
        <div className="login-language"><LanguageSelect /></div>
        <div className="login-form-wrap">
          <div className="login-mobile-header">
            <div className="login-mobile-brand">
              <span className="login-brand-mark" aria-hidden="true">N</span>
              <span>Nesavallar Nalasangam</span>
            </div>
            <LanguageSelect />
          </div>
          <span className="login-eyebrow login-form-eyebrow">{t('welcomeBack')}</span>
          <h2>{t('loginTitle')}</h2>
          <p className="login-intro">{t('loginIntro')}</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="mobile-number">{t('mobileNumber')}</label>
            <input
              id="mobile-number"
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              minLength={10}
              maxLength={10}
              pattern="[0-9]{10}"
              title={t('mobileNumberHint')}
              value={mobileNumber}
              onChange={(event) => setMobileNumber(event.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={t('mobilePlaceholder')}
              required
            />

            <div className="login-password-label">
              <label htmlFor="password">{t('password')}</label>
              <button
                className="login-forgot-link"
                type="button"
                onClick={() => setMessage(t('forgotPasswordMessage'))}
              >
                {t('forgotPassword')}
              </button>
            </div>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              minLength={8}
              maxLength={128}
              placeholder={t('passwordPlaceholder')}
              required
            />

            <button className="login-submit" type="submit">{t('signIn')}</button>
            {message && <p className={error ? 'login-message registration-error' : 'login-message registration-success'} role={error ? 'alert' : 'status'}>{message}</p>}
          </form>

          <p className="login-help">
            {t('noAccount')} <Link to="/register">{t('createOne')}</Link>
          </p>
          <p className="login-help"><Link to="/admin/login">{t('adminLoginLink')}</Link></p>
        </div>
      </section>
    </main>
  )
}
