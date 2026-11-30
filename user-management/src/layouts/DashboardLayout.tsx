import { Link, NavLink, Outlet } from 'react-router-dom'
import LanguageSelect from '../components/LanguageSelect'
import { clearCurrentUser, clearAdminToken, readAdminToken, readCurrentUser, logoutSession } from '../auth/session'
import { useLanguage } from '../i18n/LanguageContext'
import './DashboardLayout.css'

type DashboardIconName = 'dashboard' | 'about' | 'users' | 'profile' | 'logout' | 'menu'
type DashboardMenuLink = { to: string; label: string; icon: DashboardIconName }

function DashboardIcon({ name }: { name: DashboardIconName }) {
  return (
    <svg
      className="dashboard-menu-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'dashboard' && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </>
      )}
      {name === 'about' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5m0-8h.01" />
        </>
      )}
      {name === 'users' && (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      )}
      {name === 'profile' && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
      {name === 'logout' && (
        <>
          <path d="M10 17l5-5-5-5m5 5H3" />
          <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
        </>
      )}
      {name === 'menu' && <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  )
}

export default function DashboardLayout() {
  const { t } = useLanguage()
  const isAdmin = Boolean(readAdminToken())
  const currentUser = readCurrentUser()
  const currentUserName = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : ''

  const allMenuLinks: DashboardMenuLink[] = [
    { to: '/dashboard', label: t('dashboard'), icon: 'dashboard' },
    { to: '/aboutus', label: t('aboutUs'), icon: 'about' },
    { to: '/users', label: t('users'), icon: 'users' },
    { to: '/profile', label: t('profile'), icon: 'profile' },
  ]
  const menuLinks = allMenuLinks.filter(({ to }) => isAdmin ? to === '/users' : to !== '/users')
  const homePath = isAdmin ? '/users' : '/dashboard'

  function handleLogout() {
    void logoutSession().catch((error: unknown) => {
      console.error('Unable to end the server session.', error)
      clearCurrentUser()
      clearAdminToken()
    })
  }

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Link className="dashboard-sidebar-brand" to={homePath}>{t('brand')}</Link>
        <nav className="dashboard-sidebar-nav" aria-label={t('dashboardNavigation')}>
          {menuLinks.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              className={({ isActive }) => isActive ? 'dashboard-sidebar-link active' : 'dashboard-sidebar-link'}
              to={to}
            >
              <DashboardIcon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="dashboard-sidebar-footer">
          <Link className="dashboard-sidebar-logout" to={isAdmin ? '/admin/login' : '/login'} onClick={handleLogout}>
            <DashboardIcon name="logout" />
            <span>{t('logout')}</span>
          </Link>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-header">
          <Link className="dashboard-brand" to={homePath}>{t('brand')}</Link>
          <div className="dashboard-header-actions">
            {currentUser && (
              <Link
                className="dashboard-user-highlight"
                to="/profile"
                aria-label={`${t('profile')}: ${currentUserName}`}
                title={currentUserName}
              >
                <span className="dashboard-user-initials" aria-hidden="true">
                  {currentUser.firstName.charAt(0)}{currentUser.lastName.charAt(0)}
                </span>
                <span className="dashboard-user-name">{currentUserName}</span>
              </Link>
            )}
            <LanguageSelect />
            <details className="dashboard-mobile-menu">
              <summary><DashboardIcon name="menu" />{t('menu')}</summary>
              <div className="dashboard-mobile-dropdown">
                <nav aria-label={t('dashboardNavigation')}>
                  {menuLinks.map(({ to, label, icon }) => (
                    <NavLink
                      key={to}
                      className={({ isActive }) => isActive ? 'dashboard-nav-link active' : 'dashboard-nav-link'}
                      to={to}
                      onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
                    >
                      <DashboardIcon name={icon} />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </nav>
                <div className="dashboard-mobile-actions">
                  <Link
                    className="dashboard-logout"
                    to={isAdmin ? '/admin/login' : '/login'}
                    onClick={(event) => {
                      handleLogout()
                      event.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                  >
                    <DashboardIcon name="logout" />
                    <span>{t('logout')}</span>
                  </Link>
                </div>
              </div>
            </details>
          </div>
        </header>
        <div className="dashboard-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
