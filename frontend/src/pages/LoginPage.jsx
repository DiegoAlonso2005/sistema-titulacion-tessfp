import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { mensajeError } from '../api/client'
import toast from 'react-hot-toast'
import { Mail, Lock, Eye, EyeOff, KeyRound } from 'lucide-react'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.username || !form.password) return toast.error('Ingresa tu usuario y contraseña')
    setLoading(true)
    try {
      await login(form.username.trim(), form.password)
      navigate('/')
    } catch (err) {
      toast.error(mensajeError(err, 'No se pudo conectar con el servidor'))
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (username, password) => {
    setForm({ username, password })
  }

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#e8cbbd] via-[#b86d79] to-[#8c1d40] flex items-center justify-center p-4 sm:p-6 font-sans select-none">
      {/* Tarjeta Central Institucional con Esquinas Redondeadas Limpias */}
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col justify-between min-h-[520px] pb-8 animate-fade-in">
        {/* Cuerpo Principal en Dos Columnas */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 items-center px-6 sm:px-12 pt-10 pb-4 gap-8 relative">
          {/* Columna Izquierda: Logotipo Oficial Institucional TESSFP */}
          <div className="relative flex items-center justify-center py-6 md:py-10">
            <img
              src={`${import.meta.env.BASE_URL}logo-tessfp.png`}
              alt="Tecnológico de Estudios Superiores de San Felipe del Progreso"
              className="w-64 sm:w-[280px] max-w-[280px] h-auto object-contain"
            />
          </div>

          {/* Columna Derecha: Formulario de Acceso */}
          <div className="w-full max-w-sm mx-auto flex flex-col justify-center">
            <h1 className="font-extrabold tracking-wide text-slate-800 text-2xl mb-8 text-center uppercase">
              BIENVENIDO
            </h1>

            <form onSubmit={handleSubmit}>
              {/* Input Usuario */}
              <div className="rounded-full bg-[#eef4ff] border border-blue-100 px-5 py-3.5 flex items-center gap-3 text-slate-700 focus-within:ring-2 focus-within:ring-[#8c1d40]/40 transition-all mb-4 shadow-2xs">
                <Mail size={18} className="text-slate-500 flex-shrink-0" />
                <input
                  type="text"
                  value={form.username}
                  autoFocus
                  autoComplete="username"
                  placeholder="Usuario o No. de Control"
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {/* Input Contraseña */}
              <div className="rounded-full bg-[#eef4ff] border border-blue-100 px-5 py-3.5 flex items-center gap-3 text-slate-700 focus-within:ring-2 focus-within:ring-[#8c1d40]/40 transition-all mb-4 shadow-2xs">
                <Lock size={18} className="text-slate-500 flex-shrink-0" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={form.password}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="text-slate-400 hover:text-[#8c1d40] transition-colors focus:outline-none"
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              {/* Botón Principal */}
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-[#8c1d40] hover:bg-[#701532] active:scale-[0.99] text-white font-bold py-3.5 px-8 shadow-md transition-all uppercase tracking-wider text-sm w-full mt-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'INICIANDO SESIÓN…' : 'INICIAR SESIÓN'}
              </button>
            </form>

            {/* Accesos Rápidos Discretos para Desarrollo */}
            <details className="mt-5 text-center group">
              <summary className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-600 cursor-pointer list-none transition-colors">
                <KeyRound size={12} /> Accesos rápidos de prueba
              </summary>
              <div className="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('jefa.division', 'Tessfep2024!')}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-[#8c1d40]/10 text-slate-600 hover:text-[#8c1d40] border border-slate-200 transition-colors"
                >
                  jefa.division (Admin)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('secretaria', 'Secretaria2024!')}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-[#8c1d40]/10 text-slate-600 hover:text-[#8c1d40] border border-slate-200 transition-colors"
                >
                  secretaria
                </button>
              </div>
            </details>
          </div>
        </div>

        {/* Enlaces Inferiores de Aviso de Privacidad (con espaciado inferior limpio) */}
        <div className="px-6 pt-3 pb-1 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-center border-t border-slate-100/80 mx-8">
          <a
            href="#aviso-integral"
            onClick={(e) => e.preventDefault()}
            className="text-[#8c1d40] font-semibold text-xs hover:underline cursor-pointer"
          >
            Aviso de Privacidad Integral
          </a>
          <a
            href="#aviso-simplificado"
            onClick={(e) => e.preventDefault()}
            className="text-[#8c1d40] font-semibold text-xs hover:underline cursor-pointer"
          >
            Aviso de Privacidad Simplificado
          </a>
        </div>
      </div>
    </div>
  )
}
