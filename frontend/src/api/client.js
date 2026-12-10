import axios from 'axios'

const BASE_PATH = (import.meta.env.BASE_URL || '/titulacion/').replace(/\/+$/, '')

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || '/api').trim(),
  headers: { 'Content-Type': 'application/json' },
})

// Adjunta el token en cada petición
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 401 fuera del login => sesión expirada
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const esLogin = err.config?.url?.includes('/auth/login')
    if (err.response?.status === 401 && !esLogin) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = `${BASE_PATH}/login`
    }
    return Promise.reject(err)
  }
)

// Convierte el detalle de error de FastAPI (string o lista de validación) en texto
export const mensajeError = (err, fallback = 'Ocurrió un error') => {
  const d = err?.response?.data?.detail
  if (!d) return fallback
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((e) => e.msg).join('; ')
  return fallback
}

export default api

