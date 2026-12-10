import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Layout from './components/Layout/Layout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import AlumnosPage from './pages/AlumnosPage'
import DocentesPage from './pages/DocentesPage'
import DisponibilidadPage from './pages/DisponibilidadPage'
import AsignacionesPage from './pages/AsignacionesPage'

function Protegida({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  return <Layout>{children}</Layout>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename="/titulacion">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Protegida><DashboardPage /></Protegida>} />
          <Route path="/dashboard" element={<Protegida><DashboardPage /></Protegida>} />
          <Route path="/alumnos" element={<Protegida><AlumnosPage /></Protegida>} />
          <Route path="/docentes" element={<Protegida><DocentesPage /></Protegida>} />
          <Route path="/disponibilidad" element={<Protegida><DisponibilidadPage /></Protegida>} />
          <Route path="/asignaciones" element={<Protegida><AsignacionesPage /></Protegida>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

