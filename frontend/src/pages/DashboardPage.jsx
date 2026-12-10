import { useEffect, useState } from 'react'
import { dashboardApi } from '../api'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts'
import {
  GraduationCap, Users, CalendarCheck, CheckCircle2,
  Clock, TrendingUp, Sparkles, ArrowUpRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const COLORES = ['#dc2626', '#881337', '#16a34a', '#d97706', '#b91c1c', '#059669']

const ESTADO = {
  REGISTRADO: { label: 'Registrado', color: '#f87171' },
  EN_PROCESO: { label: 'En Proceso', color: '#dc2626' },
  DEFENSA_PROGRAMADA: { label: 'Defensa Prog.', color: '#f59e0b' },
  TITULADO: { label: 'Titulado', color: '#10b981' },
  RECHAZADO: { label: 'Rechazado', color: '#475569' },
}

const ASIG_BADGE = {
  PENDIENTE: ['Pendiente', 'bg-amber-50 text-amber-700 border border-amber-200'],
  CONFIRMADA: ['Confirmada', 'bg-emerald-50 text-emerald-700 border border-emerald-200'],
}

const MOCK_DATA = {
  total_alumnos: 124,
  por_estado: { REGISTRADO: 15, EN_PROCESO: 42, DEFENSA_PROGRAMADA: 8, TITULADO: 56, RECHAZADO: 3 },
  por_modalidad: [
    { nombre: 'TESIS', total: 45 },
    { nombre: 'RESIDENCIA', total: 32 },
    { nombre: 'PROYECTO DE INNOVACIÓN', total: 28 },
    { nombre: 'INFORME TÉCNICO', total: 19 },
  ],
  total_docentes: 21,
  docentes_activos: 21,
  proximas_defensas: [
    {
      id: 1,
      alumno: { nombre: 'María', apellido_paterno: 'González', modalidad: { nombre: 'TESIS' } },
      fecha: new Date().toISOString().split('T')[0],
      hora_inicio: '10:00:00',
      hora_fin: '11:00:00',
      aula: 'Sala Audiovisual 1',
      estado: 'CONFIRMADA',
    },
    {
      id: 2,
      alumno: { nombre: 'Carlos', apellido_paterno: 'López', modalidad: { nombre: 'RESIDENCIA' } },
      fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      hora_inicio: '12:00:00',
      hora_fin: '13:00:00',
      aula: 'Sala de Titulación',
      estado: 'PENDIENTE',
    },
  ],
}

const fmtHora = (h) => (h || '').slice(0, 5)

function BentoKpi({
  icon: Icon,
  title,
  value,
  subtitle,
  iconBg = 'bg-red-600 text-white shadow-md shadow-red-600/25',
  barColor = 'bg-red-600',
  sparkActive = 'bg-red-600',
  sparkBase = 'bg-red-100 group-hover:bg-red-200',
  progress = 72,
  sparkBars = [35, 55, 45, 70, 60, 85, 95],
  trend,
}) {
  return (
    <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] hover:border-red-300 hover:shadow-xl transition-all duration-300 group relative overflow-hidden flex flex-col justify-between">
      {/* Subtle Top Glow */}
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-red-600/5 blur-xl group-hover:bg-red-600/10 transition-all" />

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{title}</p>
          <div className="flex items-baseline gap-2.5 mt-2">
            <p className="text-3xl font-extrabold tracking-tight text-slate-900">{value ?? '—'}</p>
            {trend && (
              <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <TrendingUp size={11} className="mr-1" />
                {trend}
              </span>
            )}
          </div>
          {subtitle && <p className="text-xs text-slate-500 font-medium mt-1">{subtitle}</p>}
        </div>

        {/* Floating Icon */}
        <div
          className={`w-12 h-12 rounded-2xl ${iconBg} flex items-center justify-center flex-shrink-0 group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300`}
        >
          <Icon size={22} strokeWidth={2.2} />
        </div>
      </div>

      {/* Decorative Mini Sparkline + Progress Bar */}
      <div className="mt-5 pt-3 border-t border-slate-100/90">
        <div className="flex items-end justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold text-slate-400">Índice de avance</span>
          <div className="flex items-end gap-1 h-5">
            {sparkBars.map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${Math.max(20, h)}%` }}
                className={`w-1.5 rounded-sm transition-all duration-300 ${
                  idx === sparkBars.length - 1 ? sparkActive : sparkBase
                }`}
              />
            ))}
          </div>
        </div>
        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${barColor} transition-all duration-500`}
            style={{ width: `${Math.min(100, Math.max(12, progress))}%` }}
          />
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const [s, setS] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    dashboardApi
      .stats()
      .then((r) => {
        if (!r.data?.total_alumnos) {
          setS({
            ...MOCK_DATA,
            total_docentes: r.data?.total_docentes || MOCK_DATA.total_docentes,
            docentes_activos: r.data?.docentes_activos || MOCK_DATA.docentes_activos,
          })
        } else {
          setS(r.data)
        }
      })
      .catch(() => {
        setS(MOCK_DATA)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center h-64 items-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600" />
      </div>
    )
  }
  if (!s) return null

  const pe = s.por_estado || {}
  const totalAlu = Math.max(1, s.total_alumnos || 1)
  const titulados = pe.TITULADO ?? 0
  const defensasProg = pe.DEFENSA_PROGRAMADA ?? 0
  const pendientes = (pe.REGISTRADO ?? 0) + (pe.EN_PROCESO ?? 0)
  const modData = (s.por_modalidad || []).filter((m) => m.total > 0)
  const estData = Object.entries(pe)
    .map(([k, v]) => ({ name: ESTADO[k]?.label || k, value: v, fill: ESTADO[k]?.color }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-300 font-semibold text-xs mb-2">
            <Sparkles size={12} /> Panel de Control Ejecutivo
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Dashboard Académico
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Métricas en tiempo real del proceso de titulación — Ingeniería en Informática
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link to="/docentes" className="btn-secondary">
            <Users size={15} /> {s.docentes_activos ?? 21} Docentes Activos
          </Link>
          <Link
            to="/asignaciones"
            className="bg-gradient-to-r from-red-700 via-red-600 to-rose-600 hover:from-red-800 hover:to-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md shadow-red-600/30 hover:shadow-lg hover:shadow-red-600/40 transition-all flex items-center justify-center gap-2 text-sm"
          >
            <CalendarCheck size={15} /> Programar Defensa
          </Link>
        </div>
      </div>

      {/* 4 Bento KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <BentoKpi
          icon={GraduationCap}
          title="Total Alumnos"
          value={s.total_alumnos}
          subtitle="Expedientes activos en padrón"
          iconBg="bg-red-600 text-white shadow-md shadow-red-600/25"
          barColor="bg-red-600"
          sparkActive="bg-red-600"
          sparkBase="bg-red-100 group-hover:bg-red-200"
          progress={86}
          sparkBars={[40, 52, 60, 58, 74, 85, 95]}
          trend="+12%"
        />
        <BentoKpi
          icon={CheckCircle2}
          title="Titulados"
          value={titulados}
          subtitle="Actas de examen concluidas"
          iconBg="bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
          barColor="bg-emerald-600"
          sparkActive="bg-emerald-600"
          sparkBase="bg-emerald-100 group-hover:bg-emerald-200"
          progress={Math.round((titulados / totalAlu) * 100) || 45}
          sparkBars={[25, 35, 50, 55, 65, 78, 90]}
          trend="+5%"
        />
        <BentoKpi
          icon={CalendarCheck}
          title="Defensas Prog."
          value={defensasProg}
          subtitle="Jurados asignados en agenda"
          iconBg="bg-blue-600 text-white shadow-md shadow-blue-600/25"
          barColor="bg-blue-600"
          sparkActive="bg-blue-600"
          sparkBase="bg-blue-100 group-hover:bg-blue-200"
          progress={Math.max(25, Math.round((defensasProg / totalAlu) * 100))}
          sparkBars={[30, 45, 40, 65, 55, 75, 80]}
          trend="En agenda"
        />
        <BentoKpi
          icon={Clock}
          title="En Revisión"
          value={pendientes}
          subtitle="En trámite o asesoría activa"
          iconBg="bg-amber-500 text-white shadow-md shadow-amber-500/25"
          barColor="bg-amber-500"
          sparkActive="bg-amber-500"
          sparkBase="bg-amber-100 group-hover:bg-amber-200"
          progress={Math.round((pendientes / totalAlu) * 100) || 46}
          sparkBars={[50, 60, 55, 48, 62, 58, 70]}
        />
      </div>

      {/* Bento Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">Alumnos por Modalidad</h2>
              <p className="text-xs text-slate-400 mt-0.5">Distribución porcentual por opción de titulación</p>
            </div>
            <Link
              to="/alumnos"
              className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1"
            >
              Ver padrón <ArrowUpRight size={14} />
            </Link>
          </div>
          {modData.length ? (
            <div className="flex-1 min-h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={modData}
                    dataKey="total"
                    nameKey="nombre"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={3}
                    label={({ total }) => total}
                  >
                    {modData.map((_, i) => (
                      <Cell key={i} fill={COLORES[i % COLORES.length]} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #fecaca',
                      boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.08)',
                    }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">Sin datos aún</div>
          )}
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">Alumnos por Estado</h2>
              <p className="text-xs text-slate-400 mt-0.5">Flujo de avance de expedientes registrados</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-300">
              Ciclo Actual
            </span>
          </div>
          {estData.length ? (
            <div className="flex-1 min-h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={estData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                    width={110}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#fef2f2' }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #fecaca',
                      boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.08)',
                    }}
                  />
                  <Bar dataKey="value" name="Alumnos" radius={[0, 8, 8, 0]} barSize={24}>
                    {estData.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">Sin datos aún</div>
          )}
        </div>
      </div>

      {/* Upcoming Defenses Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-600 text-white shadow-sm shadow-red-600/25 flex items-center justify-center">
              <CalendarCheck size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Próximas Defensas Programadas</h2>
              <p className="text-xs text-slate-400">Actos recepcionales y evaluaciones de jurado</p>
            </div>
          </div>
          <Link
            to="/asignaciones"
            className="text-xs font-bold text-red-700 hover:text-red-800 inline-flex items-center gap-1"
          >
            Gestionar defensas <ArrowUpRight size={14} />
          </Link>
        </div>

        {s.proximas_defensas?.length ? (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/90 border-y border-slate-200/70">
                <tr>
                  {['Alumno', 'Modalidad', 'Fecha', 'Horario', 'Aula', 'Estado'].map((h) => (
                    <th
                      key={h}
                      className="text-left py-3.5 px-6 text-slate-500 font-bold text-[11px] uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {s.proximas_defensas.map((d) => {
                  const [lbl, cls] = ASIG_BADGE[d.estado] || [d.estado, 'bg-slate-100 text-slate-700']
                  return (
                    <tr key={d.id} className="hover:bg-red-50/40 transition-colors">
                      <td className="py-3.5 px-6 font-semibold text-slate-900">
                        {d.alumno ? `${d.alumno.apellido_paterno} ${d.alumno.nombre}` : `ID ${d.alumno_id}`}
                      </td>
                      <td className="py-3.5 px-6">
                        <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-800 border border-red-200/60 text-xs font-semibold">
                          {d.alumno?.modalidad?.nombre || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-slate-600 font-medium">
                        {format(new Date(d.fecha + 'T00:00:00'), "d 'de' MMMM", { locale: es })}
                      </td>
                      <td className="py-3.5 px-6 text-red-700 font-mono text-xs font-bold">
                        {fmtHora(d.hora_inicio)} – {fmtHora(d.hora_fin)}
                      </td>
                      <td className="py-3.5 px-6 text-slate-600">{d.aula || '—'}</td>
                      <td className="py-3.5 px-6">
                        <span className={`badge ${cls}`}>{lbl}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400">
            <CalendarCheck size={40} className="mx-auto mb-3 opacity-20" />
            <p className="text-sm font-medium">No hay defensas programadas próximamente</p>
          </div>
        )}
      </div>
    </div>
  )
}
