import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadUserImage, readCurrentUser } from '../auth/session'
import { useLanguage } from '../i18n/LanguageContext'
import './UserDetailsPage.css'
import './ProfilePage.css'

export default function ProfilePage() {
  const { t } = useLanguage()
  const user = readCurrentUser()
  const [profilePicture, setProfilePicture] = useState<{ userId: string; url: string } | null>(null)
  const userId = user ? String(user.id) : null
  const hasProfilePicture = Boolean(user?.hasProfilePicture)
  const pictureUrl = userId && profilePicture?.userId === userId ? profilePicture.url : ''

  useEffect(() => {
    let active = true
    let imageUrl: string | null = null

    if (!userId || !hasProfilePicture) {
      return () => {
        active = false
      }
    }

    loadUserImage(`/api/users/${encodeURIComponent(userId)}/profile-picture`)
      .then((url) => {
        imageUrl = url
        if (active && url) setProfilePicture({ userId, url })
        else if (url) URL.revokeObjectURL(url)
      })
      .catch((imageError: unknown) => {
        console.error('Unable to load your profile picture.', imageError)
      })

    return () => {
      active = false
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [userId, hasProfilePicture])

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
            {user.hasProfilePicture && pictureUrl && (
              <img
                src={pictureUrl}
                alt={`${user.firstName} ${user.lastName}`}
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
