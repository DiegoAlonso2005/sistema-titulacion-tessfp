import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Users, GraduationCap, Calendar, ClipboardList,
  LogOut, Menu, Shield, Search, Sparkles, ChevronRight, X,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useState } from 'react'
import clsx from 'clsx'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', desc: 'Métricas y resumen' },
  { to: '/alumnos', icon: GraduationCap, label: 'Alumnos', desc: 'Padrón y matrículas' },
  { to: '/docentes', icon: Users, label: 'Docentes', desc: 'Plantilla y cédulas' },
  { to: '/disponibilidad', icon: Calendar, label: 'Disponibilidad', desc: 'Bloques horarios' },
  { to: '/asignaciones', icon: ClipboardList, label: 'Defensas', desc: 'Jurados y actos' },
]

function SidebarContent({ user, onLogout, onNavigate }) {
  return (
    <div className="flex flex-col h-full w-full rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
      {/* Brand Header */}
      <div className="relative px-6 py-6 border-b border-slate-100/90 bg-gradient-to-br from-red-50/70 via-white to-rose-50/40">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-gradient-to-br from-red-600 to-red-900 rounded-2xl shadow-md shadow-red-600/30 flex items-center justify-center flex-shrink-0 text-white ring-4 ring-red-100">
            <GraduationCap size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold text-sm leading-tight text-slate-900 tracking-tight">TESSFP</p>
            <p className="text-slate-500 text-xs truncate font-medium mt-0.5">División Ing. Informática</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
        <div className="px-3 mb-2.5 flex items-center justify-between">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Navegación</p>
          <Sparkles size={12} className="text-red-600" />
        </div>
        {navItems.map(({ to, icon: Icon, label, desc }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              clsx(
                'group relative flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm transition-colors duration-200',
                isActive
                  ? 'bg-gradient-to-r from-red-700 to-rose-600 text-white shadow-lg shadow-red-700/35 rounded-2xl font-semibold'
                  : 'text-slate-600 font-medium hover:bg-red-50 hover:text-red-700 transition-colors'
              )
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={clsx(
                    'w-9 h-9 rounded-xl flex items-center justify-center transition-all flex-shrink-0',
                    isActive
                      ? 'bg-white/20 text-white shadow-inner'
                      : 'bg-slate-100 text-slate-500 group-hover:bg-red-100/80 group-hover:text-red-700'
                  )}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="leading-tight truncate">{label}</p>
                  <p
                    className={clsx(
                      'text-[11px] truncate mt-0.5',
                      isActive ? 'text-red-100 font-normal' : 'text-slate-400 group-hover:text-red-600/80'
                    )}
                  >
                    {desc}
                  </p>
                </div>
                <ChevronRight
                  size={15}
                  className={clsx(
                    'transition-transform duration-200',
                    isActive ? 'text-white translate-x-0.5' : 'text-red-400 opacity-0 group-hover:opacity-100'
                  )}
                />
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3.5 border-t border-slate-100 bg-slate-50/60">
        <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-sm mb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-700 text-white ring-2 ring-red-200 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-xs shadow-sm shadow-red-700/25">
              {(user?.nombre_completo || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{user?.nombre_completo || 'Usuario'}</p>
              <p className="text-[11px] text-red-700 font-semibold flex items-center gap-1 mt-0.5">
                <Shield size={11} />
                {user?.rol === 'ADMIN' ? 'Jefa de División' : 'Secretaria Académica'}
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center justify-center gap-2 w-full px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-transparent transition-all"
        >
          <LogOut size={15} /> Cerrar sesión
        </button>
      </div>
    </div>
  )
}

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleQuickSearch = (e) => {
    e.preventDefault()
    const q = quickQuery.trim()
    if (!q) return
    if (/^\d{8,12}$/.test(q)) {
      navigate('/alumnos')
    } else {
      navigate('/docentes')
    }
  }

  const currentNav = navItems.find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to))) || navItems[0]

  return (
    <div className="flex h-screen bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-red-100/50 via-slate-50 to-slate-100 overflow-hidden font-sans text-slate-800">
      {/* Floating Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-72 p-4 pr-0 flex-shrink-0 z-20">
        <SidebarContent user={user} onLogout={handleLogout} onNavigate={() => {}} />
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-72 p-3 h-full">
            <SidebarContent user={user} onLogout={handleLogout} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 overflow-hidden relative">
        {/* Glass Floating Header */}
        <header className="flex-shrink-0 z-10 px-4 sm:px-8 pt-4 pb-2">
          <div className="bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-2xl px-4 sm:px-6 py-3 flex items-center gap-4 shadow-[0_4px_20px_rgb(0,0,0,0.02)]">
            <button
              className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
              onClick={() => setOpen(true)}
            >
              <Menu size={20} />
            </button>

            {/* Current Section Breadcrumb */}
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <span className="text-slate-400 font-medium">División Ing. Informática</span>
              <ChevronRight size={14} className="text-slate-300" />
              <span className="font-bold text-red-700">{currentNav.label}</span>
            </div>

            {/* Quick Search Bar */}
            <form onSubmit={handleQuickSearch} className="flex-1 max-w-md mx-auto sm:mx-0 sm:ml-auto">
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Búsqueda rápida de docentes o matrícula…"
                  className="w-full pl-9 pr-14 py-2 text-xs bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-red-400 rounded-xl text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-600/20 transition-all"
                />
                {quickQuery ? (
                  <button
                    type="button"
                    onClick={() => setQuickQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={13} />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-400 bg-white border border-slate-200 rounded-md shadow-2xs">
                    ↵
                  </kbd>
                )}
              </div>
            </form>

            {/* Online Status Pill */}
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/80 px-3 py-1.5 rounded-full shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Sistema en Línea
            </div>

            {/* User Avatar Chip */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200/80">
              <div className="w-8 h-8 rounded-full bg-red-700 text-white ring-2 ring-red-200 font-bold text-xs flex items-center justify-center shadow-sm shadow-red-700/25">
                {(user?.nombre_completo || 'JD').slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden xl:block text-left">
                <p className="text-xs font-bold text-slate-800 leading-none">
                  {user?.rol === 'ADMIN' ? 'Jefa de División' : 'Secretaria'}
                </p>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">@{user?.username || 'admin'}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6 pb-8">
          <div key={location.pathname} className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
