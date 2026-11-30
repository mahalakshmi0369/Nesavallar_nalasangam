import './App.css'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import Users from './pages/UserProfilePage'
import Dashboard from './pages/Dashboard'
import Aboutus from './pages/Aboutus'
import LoginPage from './pages/LoginPage'
import RegistrationPage from './pages/RegistrationPage'
import ProfilePage from './pages/ProfilePage'
import UserDetailsPage from './pages/UserDetailsPage'
import DashboardLayout from './layouts/DashboardLayout'
import { LanguageProvider } from './i18n/LanguageContext'

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegistrationPage />} />
          <Route path="/" element={<MainLayout />} />
          <Route element={<DashboardLayout />}>
            <Route path="/users" element={<Users />} />
            <Route path="/users/:id" element={<UserDetailsPage />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/aboutus" element={<Aboutus />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<div>404 Not Found</div>} />
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  )
}

export default App
