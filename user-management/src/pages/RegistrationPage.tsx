import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import LanguageSelect from '../components/LanguageSelect'
import PasswordInput from '../components/PasswordInput'
import { apiUrl } from '../api'
import { useLanguage } from '../i18n/LanguageContext'
import { createUpiPaymentUrl, MERCHANT_UPI_ID } from '../payments/upi'
import './LoginPage.css'
import './RegistrationPage.css'

type Registration = {
  firstName: string
  lastName: string
  mobileNumber: string
  dateOfBirth: string
  amount: string
  password: string
  profilePictureDataUrl: string | null
}

type CreatedRegistration = {
  id: number | string
  amountPaise: number
  paymentStatus: 'pending'
}

function isCreatedRegistration(value: unknown): value is CreatedRegistration {
  if (!value || typeof value !== 'object') return false

  const registration = value as Record<string, unknown>
  return (typeof registration.id === 'number' || typeof registration.id === 'string')
    && typeof registration.amountPaise === 'number'
    && Number.isSafeInteger(registration.amountPaise)
    && registration.amountPaise > 0
    && registration.paymentStatus === 'pending'
}

const MAX_PROFILE_PICTURE_SIZE = 2 * 1024 * 1024
const PROFILE_PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const REGISTRATION_AMOUNT_RUPEES = '100'

export default function RegistrationPage() {
  const { t } = useLanguage()
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [profilePictureDataUrl, setProfilePictureDataUrl] = useState<string | null>(null)
  const [profilePictureError, setProfilePictureError] = useState('')
  const [readingPicture, setReadingPicture] = useState(false)
  const [mobileNumber, setMobileNumber] = useState('')
  const [paymentStarted, setPaymentStarted] = useState(false)
  const [requiredFieldsComplete, setRequiredFieldsComplete] = useState(false)
  const [pendingPayment, setPendingPayment] = useState<{
    registrationId: number | string
    amountPaise: number
  } | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const paymentDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = paymentDialogRef.current
    if (!dialog) return

    if (paymentDialogOpen && !dialog.open) {
      dialog.showModal()
    } else if (!paymentDialogOpen && dialog.open) {
      dialog.close()
    }
  }, [paymentDialogOpen, pendingPayment])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setMessage('')
    setError(false)
    setSubmitting(true)
    setPendingPayment(null)
    setPaymentDialogOpen(false)

    const formData = new FormData(event.currentTarget)
    const registration: Registration = {
      firstName: String(formData.get('firstName') ?? '').trim(),
      lastName: String(formData.get('lastName') ?? '').trim(),
      mobileNumber: String(formData.get('mobileNumber') ?? '').trim(),
      dateOfBirth: String(formData.get('dateOfBirth') ?? ''),
      amount: String(formData.get('amount') ?? ''),
      password: String(formData.get('password') ?? ''),
      profilePictureDataUrl,
    }

    try {
      const response = await fetch(apiUrl('/api/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registration),
      })
      if (!response.ok) {
        setError(true)
        setMessage(response.status === 409
          ? t('duplicateMobile')
          : response.status === 400
            ? t('invalidRegistration')
            : t('registrationError'))
        return
      }

      const result: unknown = await response.json()
      if (!isCreatedRegistration(result)) {
        setError(true)
        setMessage(t('registrationError'))
        return
      }

      setPendingPayment({
        registrationId: result.id,
        amountPaise: result.amountPaise,
      })
      setPaymentDialogOpen(false)
      setMessage(t('registrationPending'))
      form.reset()
      setProfilePictureDataUrl(null)
      setProfilePictureError('')
      setMobileNumber('')
      setRequiredFieldsComplete(false)
    } catch {
      setError(true)
      setMessage(t('connectionError'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page registration-page">
      <section className="login-visual" aria-label="Welcome">
        <div className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">N</span>
          <span>Nesavallar Nalasangam</span>
        </div>
        <div className="login-welcome">
          <span className="login-eyebrow">{t('registrationEyebrow')}</span>
          <h1>{t('registrationGreeting')}</h1>
          <p>{t('registrationWelcomeText')}</p>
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
          <span className="login-eyebrow login-form-eyebrow">{t('getStarted')}</span>
          <h2>{t('registrationTitle')}</h2>
          <p className="login-intro">{t('registrationIntro')}</p>

          <form
            className="login-form registration-form"
            onSubmit={handleSubmit}
            onInput={(event) => setRequiredFieldsComplete(event.currentTarget.checkValidity())}
          >
            <label htmlFor="first-name">
              {t('firstName')} <span className="registration-required-indicator" aria-hidden="true">*</span>
            </label>
            <input
              id="first-name"
              name="firstName"
              type="text"
              autoComplete="given-name"
              maxLength={80}
              placeholder={t('firstNamePlaceholder')}
              required
            />

            <label htmlFor="last-name">{t('lastName')}</label>
            <input
              id="last-name"
              name="lastName"
              type="text"
              autoComplete="family-name"
              maxLength={80}
              placeholder={t('lastNamePlaceholder')}
            />

            <label htmlFor="registration-mobile">
              {t('mobileNumber')} <span className="registration-required-indicator" aria-hidden="true">*</span>
            </label>
            <input
              id="registration-mobile"
              name="mobileNumber"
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

            <label htmlFor="date-of-birth">
              {t('dateOfBirth')} <span className="registration-required-indicator" aria-hidden="true">*</span>
            </label>
            <input
              id="date-of-birth"
              name="dateOfBirth"
              type="date"
              autoComplete="bday"
              required
            />

            <label htmlFor="registration-password">
              {t('password')} <span className="registration-required-indicator" aria-hidden="true">*</span>
            </label>
            <PasswordInput
              id="registration-password"
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              placeholder={t('newPasswordPlaceholder')}
              required
            />

            <label htmlFor="profile-picture">{t('profilePicture')}</label>
            <input
              id="profile-picture"
              name="profilePicture"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby="profile-picture-help"
              onChange={(event) => {
                const input = event.currentTarget
                const file = input.files?.[0]
                setProfilePictureDataUrl(null)
                setProfilePictureError('')

                if (!file) return
                if (!PROFILE_PICTURE_TYPES.includes(file.type)) {
                  setProfilePictureError(t('profilePictureTypeError'))
                  input.value = ''
                  return
                }
                if (file.size > MAX_PROFILE_PICTURE_SIZE) {
                  setProfilePictureError(t('profilePictureSizeError'))
                  input.value = ''
                  return
                }

                setReadingPicture(true)
                const reader = new FileReader()
                reader.onload = () => {
                  setReadingPicture(false)
                  if (typeof reader.result !== 'string') {
                    setProfilePictureError(t('profilePictureReadError'))
                    input.value = ''
                    return
                  }
                  setProfilePictureDataUrl(reader.result)
                }
                reader.onerror = () => {
                  setReadingPicture(false)
                  setProfilePictureError(t('profilePictureReadError'))
                  input.value = ''
                }
                reader.readAsDataURL(file)
              }}
            />
            <span id="profile-picture-help" className="registration-picture-help">
              {t('profilePictureHelp')}
            </span>
            {profilePictureDataUrl && (
              <img
                className="registration-picture-preview"
                src={profilePictureDataUrl}
                alt={t('profilePicturePreview')}
              />
            )}
            {profilePictureError && (
              <p className="login-message registration-error" role="alert">{profilePictureError}</p>
            )}

            <label htmlFor="registration-amount">
              {t('amount')} <span className="registration-required-indicator" aria-hidden="true">*</span>
            </label>
            <div className="registration-amount-control">
              <input
                id="registration-amount"
                className="registration-amount-display"
                type="text"
                value={`Rs.${REGISTRATION_AMOUNT_RUPEES}`}
                readOnly
                aria-readonly="true"
              />
              <input type="hidden" name="amount" value={REGISTRATION_AMOUNT_RUPEES} />
              <button
                className="registration-other-payment-apps"
                type="button"
                onClick={() => setPaymentDialogOpen(true)}
              >
                <svg
                  className="registration-payment-icon"
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18m-5 5h2" />
                </svg>
                <span>{t('payHere')}</span>
              </button>
            </div>

            <p className="registration-payment-hint">
              {paymentStarted ? t('paymentVerificationRequired') : t('paymentRequiredHint')}
            </p>

            <button
              className="login-submit"
              type="submit"
              disabled={
                !requiredFieldsComplete
                || !paymentStarted
                || submitting
                || readingPicture
                || Boolean(pendingPayment)
              }
            >
              {submitting ? t('creatingAccount') : t('createAccount')}
            </button>
            {message && (
              <p className={error ? 'login-message registration-error' : 'login-message registration-success'}
                role={error ? 'alert' : 'status'}
              >
                {message}
              </p>
            )}
            {pendingPayment && (
              <section className="registration-payment-pending" aria-label={t('paymentPendingStatus')}>
                <p>{t('paymentPendingInstructions')}</p>
                <p><strong>{t('amount')}:</strong> ₹{(pendingPayment.amountPaise / 100).toFixed(2)}</p>
                <p><strong>{t('payTo')}:</strong> {MERCHANT_UPI_ID}</p>
              </section>
            )}
          </form>

          <dialog
            ref={paymentDialogRef}
            className="registration-payment-dialog"
            aria-labelledby="registration-payment-dialog-title"
            onCancel={(event) => {
              event.preventDefault()
              setPaymentDialogOpen(false)
            }}
          >
            <h3 id="registration-payment-dialog-title">{t('selectPaymentApp')}</h3>
            <p>{t('paymentDialogInstructions')}</p>
            <p><strong>{t('amount')}:</strong> ₹{((pendingPayment?.amountPaise ?? Number(REGISTRATION_AMOUNT_RUPEES) * 100) / 100).toFixed(2)}</p>
            <p><strong>{t('payTo')}:</strong> {MERCHANT_UPI_ID}</p>
            <div className="registration-payment-apps">
              <a
                className="registration-payment-app"
                href={createUpiPaymentUrl(
                  pendingPayment?.amountPaise ?? Number(REGISTRATION_AMOUNT_RUPEES) * 100,
                  pendingPayment?.registrationId,
                  'gpay',
                )}
                onClick={() => setPaymentStarted(true)}
              >
                {t('gpay')}
              </a>
              <a
                className="registration-payment-app"
                href={createUpiPaymentUrl(
                  pendingPayment?.amountPaise ?? Number(REGISTRATION_AMOUNT_RUPEES) * 100,
                  pendingPayment?.registrationId,
                  'phonepe',
                )}
                onClick={() => setPaymentStarted(true)}
              >
                {t('phonePe')}
              </a>
            </div>
            <button
              className="registration-payment-cancel"
              type="button"
              onClick={() => setPaymentDialogOpen(false)}
            >
              {t('cancel')}
            </button>
          </dialog>

          <p className="login-help">
            {t('alreadyAccount')} <Link to="/login">{t('signIn')}</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
