import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/layouts/AdminLayout'
import { CitizenLayout } from '@/layouts/CitizenLayout'
import { AdminPage } from '@/pages/AdminPage'
import { ComplaintDetailPage } from '@/pages/ComplaintDetailPage'
import { ComplaintsPage } from '@/pages/ComplaintsPage'
import { HomePage } from '@/pages/HomePage'
import { LocationPage } from '@/pages/LocationPage'
import { MapPage } from '@/pages/MapPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { ReportPage } from '@/pages/ReportPage'
import { ReviewPage } from '@/pages/ReviewPage'
import { SuccessPage } from '@/pages/SuccessPage'
import { WelcomePage } from '@/pages/WelcomePage'

function isAdminPortalHost(): boolean {
  if (import.meta.env.VITE_PORTAL_MODE === 'admin') return true
  if (typeof window !== 'undefined' && window.location.port === '3001') {
    return true
  }
  return false
}

export default function App() {
  if (isAdminPortalHost()) {
    return (
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <AdminLayout>
                <AdminPage />
              </AdminLayout>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminLayout>
                <AdminPage />
              </AdminLayout>
            }
          />
          <Route
            path="/complaints/:id"
            element={
              <AdminLayout>
                <ComplaintDetailPage />
              </AdminLayout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route
          path="/"
          element={
            <CitizenLayout>
              <HomePage />
            </CitizenLayout>
          }
        />
        <Route
          path="/report"
          element={
            <CitizenLayout>
              <ReportPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/report/location"
          element={
            <CitizenLayout>
              <LocationPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/report/review"
          element={
            <CitizenLayout>
              <ReviewPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/report/success/:id"
          element={
            <CitizenLayout>
              <SuccessPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/complaints"
          element={
            <CitizenLayout>
              <ComplaintsPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/complaints/:id"
          element={
            <CitizenLayout>
              <ComplaintDetailPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/map"
          element={
            <CitizenLayout>
              <MapPage />
            </CitizenLayout>
          }
        />
        <Route
          path="/profile"
          element={
            <CitizenLayout>
              <ProfilePage />
            </CitizenLayout>
          }
        />
        <Route
          path="/admin"
          element={
            <CitizenLayout>
              <AdminPage />
            </CitizenLayout>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
