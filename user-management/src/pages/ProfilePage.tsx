import { Link } from 'react-router-dom'
import { readCurrentUser } from '../auth/session'
import { apiUrl } from '../api'
import { useLanguage } from '../i18n/LanguageContext'
import './UserDetailsPage.css'
import './ProfilePage.css'

export default function ProfilePage() {
  const { t } = useLanguage()
  const user = readCurrentUser()
  const pictureUrl = user
    ? apiUrl(`/api/users/${encodeURIComponent(String(user.id))}/profile-picture`)
    : ''

  return (
    <main className="user-profile-page">
      {!user ? (
        <section className="user-profile-card">
          <h1>{t('profile')}</h1>
          <p className="profile-sign-in-message">{t('profileSignInRequired')}</p>
          <Link className="user-profile-back" to="/login">{t('signIn')}</Link>
        </section>
      ) : (
        <section className="user-profile-card">
          <h1>{t('profile')}</h1>
          <div className="user-profile-avatar">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
            </svg>
            {user.hasProfilePicture && (
              <img
                src={pictureUrl}
                alt={`${user.firstName} ${user.lastName}`}
                onError={(event) => {
                  event.currentTarget.hidden = true
                }}
              />
            )}
          </div>
          <dl className="user-profile-details">
            <div>
              <dt>{t('firstName')}</dt>
              <dd>{user.firstName}</dd>
            </div>
            <div>
              <dt>{t('lastName')}</dt>
              <dd>{user.lastName}</dd>
            </div>
            <div>
              <dt>{t('mobileNumber')}</dt>
              <dd>{user.mobileNumber}</dd>
            </div>
            <div>
              <dt>{t('dateOfBirth')}</dt>
              <dd>{user.dateOfBirth}</dd>
            </div>
            <div>
              <dt>{t('amount')}</dt>
              <dd>{user.amountPaise === null ? t('amountUnavailable') : `₹${(user.amountPaise / 100).toFixed(2)}`}</dd>
            </div>
            <div>
              <dt>{t('paymentStatus')}</dt>
              <dd>{t(user.paymentStatus === 'pending'
                ? 'paymentPendingStatus'
                : user.paymentStatus === 'verified'
                  ? 'paymentVerifiedStatus'
                  : 'paymentNotRequiredStatus')}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </main>
  )
}
