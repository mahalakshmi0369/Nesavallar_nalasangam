import './App.css'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import Users from './pages/UserProfilePage'
import Dashboard from './pages/Dashboard'
import Aboutus from './pages/Aboutus'
import LoginPage from './pages/LoginPage'
import AdminLoginPage from './pages/AdminLoginPage'
import RegistrationPage from './pages/RegistrationPage'
import ProfilePage from './pages/ProfilePage'
import UserDetailsPage from './pages/UserDetailsPage'
import DashboardLayout from './layouts/DashboardLayout'
import { LanguageProvider } from './i18n/LanguageContext'
import { readAdminToken } from './auth/session'

function RequireAdmin() {
  return readAdminToken() ? <Outlet /> : <Navigate to="/admin/login" replace />
}

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegistrationPage />} />
          <Route path="/" element={<LoginPage />} />
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/aboutus" element={<Aboutus />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route element={<RequireAdmin />}>
            <Route element={<DashboardLayout />}>
              <Route path="/users" element={<Users />} />
              <Route path="/users/:id" element={<UserDetailsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<div>404 Not Found</div>} />
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  )
}

export default App
