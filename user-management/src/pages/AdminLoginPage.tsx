import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LanguageSelect from '../components/LanguageSelect'
import PasswordInput from '../components/PasswordInput'
import { apiUrl } from '../api'
import { clearAdminToken, clearCurrentUser, isSessionToken, saveAdminToken } from '../auth/session'
import { useLanguage } from '../i18n/LanguageContext'
import './LoginPage.css'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [message, setMessage] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    clearCurrentUser()
    clearAdminToken()
    const formData = new FormData(event.currentTarget)

    try {
      const response = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobileNumber: String(formData.get('mobile') ?? '').trim(),
          password: String(formData.get('password') ?? ''),
        }),
      })

      if (response.status === 503) {
        setMessage(t('adminLoginUnavailable'))
        return
      }

      if (!response.ok) {
        setMessage(t('adminLoginError'))
        return
      }

      const data: unknown = await response.json()
      if (!data || typeof data !== 'object' || !('token' in data) || !isSessionToken(data.token)) {
        setMessage(t('connectionError'))
        return
      }

      saveAdminToken(data.token)
      navigate('/users')
    } catch {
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
          <span className="login-eyebrow login-form-eyebrow">{t('adminLoginLink')}</span>
          <h2>{t('adminLoginTitle')}</h2>
          <p className="login-intro">{t('adminLoginIntro')}</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="admin-mobile-number">{t('mobileNumber')}</label>
            <input
              id="admin-mobile-number"
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="username"
              minLength={10}
              maxLength={10}
              pattern="[0-9]{10}"
              title={t('mobileNumberHint')}
              value={mobileNumber}
              onChange={(event) => setMobileNumber(event.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={t('mobilePlaceholder')}
              required
            />

            <label htmlFor="admin-password">{t('password')}</label>
            <PasswordInput
              id="admin-password"
              name="password"
              autoComplete="current-password"
              minLength={12}
              maxLength={128}
              placeholder={t('passwordPlaceholder')}
              required
            />

            <button className="login-submit" type="submit">{t('signIn')}</button>
            {message && <p className="login-message registration-error" role="alert">{message}</p>}
          </form>

          <p className="login-help">
            <Link to="/login">{t('userLoginLink')}</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
