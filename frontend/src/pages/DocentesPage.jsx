import { useEffect, useState, useCallback, useMemo } from 'react'
import { docentesApi } from '../api'
import { mensajeError } from '../api/client'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/AuthContext'
import {
  Plus, Pencil, Trash2, Users, X, ToggleLeft, ToggleRight,
  BadgeCheck, Clock, Search, Mail, Sparkles, Award, Filter,
} from 'lucide-react'

const VACIO = {
  grado_academico: 'ING.',
  nombre: '',
  apellido_paterno: '',
  apellido_materno: '',
  cedula_profesional: '',
  correo: '',
  telefono: '',
  especialidad: 'Ingeniería en Informática',
}

const GRADOS_OPCIONES = ['ING.', 'MTRO.', 'MTRA.', 'DR.', 'DRA.', 'LIC.']

const FILTROS_GRADO = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'DR', label: 'DR. / DRA.' },
  { key: 'MTRO', label: 'MTRO. / MTRA.' },
  { key: 'ING', label: 'ING. / LIC.' },
]

function normalizarGrado(g) {
  if (!g) return ''
  const up = g.trim().toUpperCase()
  return up.endsWith('.') ? up : `${up}.`
}

function getGradoStyle(gradoRaw) {
  const g = normalizarGrado(gradoRaw)
  if (g.startsWith('DR')) {
    return {
      badge: 'bg-red-50 text-red-800 border border-red-200 font-semibold',
      label: g || 'DR.',
      categoria: 'DR',
    }
  }
  if (g.startsWith('MTR')) {
    return {
      badge: 'bg-rose-50 text-rose-800 border border-rose-200 font-semibold',
      label: g || 'MTRO.',
      categoria: 'MTRO',
    }
  }
  return {
    badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold',
    label: g || 'ING.',
    categoria: 'ING',
  }
}

export default function DocentesPage() {
  const { isAdmin } = useAuth()
  const [docentes, setDocentes] = useState([])
  const [loading, setLoading] = useState(true)
  const [soloActivos, setSoloActivos] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [filtroGrado, setFiltroGrado] = useState('TODOS')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(VACIO)
  const [saving, setSaving] = useState(false)

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const r = await docentesApi.listar({ solo_activos: soloActivos })
      setDocentes(r.data || [])
    } catch (e) {
      toast.error(mensajeError(e, 'Error al cargar docentes'))
    } finally {
      setLoading(false)
    }
  }, [soloActivos])

  useEffect(() => {
    cargar()
  }, [cargar])

  const docentesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return docentes.filter((d) => {
      const { categoria } = getGradoStyle(d.grado_academico)
      if (filtroGrado !== 'TODOS' && categoria !== filtroGrado) return false
      if (!q) return true
      const fullName = `${d.grado_academico || ''} ${d.nombre || ''} ${d.apellido_paterno || ''} ${d.apellido_materno || ''}`.toLowerCase()
      const cedula = (d.cedula_profesional || '').toLowerCase()
      const correo = (d.correo || '').toLowerCase()
      return fullName.includes(q) || cedula.includes(q) || correo.includes(q)
    })
  }, [docentes, busqueda, filtroGrado])

  const abrirNuevo = () => {
    setEditing(null)
    setForm(VACIO)
    setShowModal(true)
  }

  const abrirEditar = (d) => {
    setEditing(d)
    setForm({
      grado_academico: normalizarGrado(d.grado_academico) || 'ING.',
      cedula_profesional: d.cedula_profesional || '',
      nombre: d.nombre || '',
      apellido_paterno: d.apellido_paterno || '',
      apellido_materno: d.apellido_materno || '',
      correo: d.correo || '',
      telefono: d.telefono || '',
      especialidad: d.especialidad || 'Ingeniería en Informática',
    })
    setShowModal(true)
  }

  const guardar = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : v])
    )
    try {
      if (editing) {
        await docentesApi.actualizar(editing.id, payload)
        toast.success('Docente actualizado')
      } else {
        await docentesApi.crear(payload)
        toast.success('Docente registrado')
      }
      setShowModal(false)
      cargar()
    } catch (err) {
      toast.error(mensajeError(err, 'Error al guardar'))
    } finally {
      setSaving(false)
    }
  }

  const toggleActivo = async (d) => {
    try {
      await docentesApi.actualizar(d.id, { activo: !d.activo })
      toast.success(`Docente ${d.activo ? 'desactivado' : 'activado'}`)
      cargar()
    } catch (e) {
      toast.error(mensajeError(e))
    }
  }

  const eliminar = async (d) => {
    if (!window.confirm(`¿Eliminar a ${d.nombre} ${d.apellido_paterno}?`)) return
    try {
      await docentesApi.eliminar(d.id)
      toast.success('Docente eliminado')
      cargar()
    } catch (e) {
      toast.error(mensajeError(e, 'Error al eliminar'))
    }
  }

  const statsGrado = useMemo(() => {
    const counts = { TOTAL: docentes.length, DR: 0, MTRO: 0, ING: 0 }
    docentes.forEach((d) => {
      const { categoria } = getGradoStyle(d.grado_academico)
      counts[categoria] = (counts[categoria] || 0) + 1
    })
    return counts
  }, [docentes])

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold mb-2">
            <Sparkles size={12} /> Plantilla Oficial TESSFP
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Claustro Docente
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Asesores y sinodales acreditados de la División de Ingeniería en Informática
          </p>
        </div>
        <button
          onClick={abrirNuevo}
          className="bg-gradient-to-r from-red-700 to-rose-600 hover:from-red-800 hover:to-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md shadow-red-700/30 transition-all flex items-center gap-2 text-sm self-start sm:self-auto"
        >
          <Plus size={16} /> Registrar Docente
        </button>
      </div>

      {/* Modern Bento Toolbar: Search + Grado Filter Pills + Counter */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl p-4 border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar en tiempo real por nombre, apellido o número de cédula profesional…"
              className="input-field pl-10 pr-9"
            />
            {busqueda && (
              <button
                onClick={() => setBusqueda('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Grado Filter Segmented Pills */}
          <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 overflow-x-auto">
            <span className="px-2 text-xs font-semibold text-slate-400 flex items-center gap-1">
              <Filter size={12} /> Grado:
            </span>
            {FILTROS_GRADO.map((f) => {
              const active = filtroGrado === f.key
              return (
                <button
                  key={f.key}
                  onClick={() => setFiltroGrado(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-red-700 to-rose-600 text-white shadow-md shadow-red-700/25'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Bottom Stats Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white font-bold">
              <Users size={13} />
              {docentesFiltrados.length} de {statsGrado.TOTAL} docentes
            </span>
            <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-800 font-semibold border border-red-200">
              Doctorado: {statsGrado.DR}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 font-semibold border border-rose-200">
              Maestría: {statsGrado.MTRO}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              Ingeniería: {statsGrado.ING}
            </span>
          </div>

          <button
            onClick={() => setSoloActivos(!soloActivos)}
            className="flex items-center gap-2 text-xs font-semibold text-slate-600 select-none hover:text-red-700 transition-colors"
          >
            Mostrar solo activos
            {soloActivos ? (
              <ToggleRight size={24} className="text-red-700" />
            ) : (
              <ToggleLeft size={24} className="text-slate-300" />
            )}
          </button>
        </div>
      </div>

      {/* Bento Grid */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-red-600" />
        </div>
      ) : docentesFiltrados.length === 0 ? (
        <div className="card text-center py-16 text-slate-400">
          <Users size={44} className="mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-slate-600">No se encontraron docentes con ese criterio</p>
          <p className="text-xs text-slate-400 mt-1">Intenta limpiar los filtros de búsqueda o grado académico</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {docentesFiltrados.map((d) => {
            const gradoInfo = getGradoStyle(d.grado_academico)
            const iniciales = `${d.nombre?.[0] || ''}${d.apellido_paterno?.[0] || ''}`.toUpperCase()
            const nombreCompleto = `${gradoInfo.label} ${d.nombre} ${d.apellido_paterno} ${d.apellido_materno || ''}`.trim()

            return (
              <div
                key={d.id}
                className={`bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm hover:shadow-xl hover:border-red-300 transition-all duration-300 group relative overflow-hidden flex flex-col ${
                  !d.activo ? 'opacity-75 bg-slate-50/60' : ''
                }`}
              >
                {/* Top Decorative Gradient Accent Bar */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-rose-600 opacity-85 group-hover:opacity-100 transition-opacity" />

                {/* Top Row: Avatar + Name + Grado Badge */}
                <div className="flex items-start justify-between gap-3 pt-1 mb-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-red-700 via-rose-700 to-red-900 text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-sm shadow-red-900/20 group-hover:scale-105 transition-transform">
                      {iniciales}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm leading-snug group-hover:text-red-700 transition-colors">
                        {nombreCompleto}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">
                        {d.especialidad || 'Ingeniería en Informática'}
                      </p>
                    </div>
                  </div>

                  {/* Grado Académico Upper-Right Badge */}
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] tracking-wider flex-shrink-0 ${gradoInfo.badge}`}
                  >
                    {gradoInfo.label}
                  </span>
                </div>

                {/* Credential / Chip Block for Cédula Profesional */}
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 mb-3 flex items-center justify-between gap-2">
                  {d.cedula_profesional ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-lg bg-red-100/80 text-red-700 flex items-center justify-center flex-shrink-0">
                        <BadgeCheck size={14} />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-700 truncate">
                        Cédula Prof: {d.cedula_profesional}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-lg bg-amber-100/80 text-amber-600 flex items-center justify-center flex-shrink-0">
                        <Clock size={14} />
                      </div>
                      <span className="font-mono text-xs font-semibold text-amber-700 truncate">
                        Cédula Prof: En trámite / Pendiente
                      </span>
                    </div>
                  )}

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      d.activo
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {d.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                {/* Email & Contact Info (solo se renderiza si tiene correo real) */}
                {d.correo?.trim() && (
                  <div className="space-y-1.5 mb-3 text-xs text-slate-500">
                    <p className="flex items-center gap-2 truncate font-medium">
                      <Mail size={13} className="text-red-500 flex-shrink-0" />
                      <span className="truncate">{d.correo.trim()}</span>
                    </p>
                  </div>
                )}

                {/* Action Footer */}
                <div className="flex gap-2 pt-3 mt-auto border-t border-slate-100">
                  <button
                    onClick={() => abrirEditar(d)}
                    className="py-2 px-3 bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-red-700 rounded-xl transition-colors flex-1 flex justify-center items-center gap-1.5 text-xs font-semibold"
                  >
                    <Pencil size={13} /> Editar
                  </button>
                  <button
                    onClick={() => toggleActivo(d)}
                    className={`py-2 px-3 rounded-xl transition-colors flex-1 flex justify-center items-center text-xs font-semibold ${
                      d.activo
                        ? 'bg-slate-50 hover:bg-slate-100 text-slate-600'
                        : 'bg-red-50 hover:bg-red-100 text-red-700'
                    }`}
                  >
                    {d.activo ? 'Desactivar' : 'Activar'}
                  </button>
                  {isAdmin() && (
                    <button
                      onClick={() => eliminar(d)}
                      className="p-2 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-colors flex-shrink-0"
                      title="Eliminar docente"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Crear/Editar Docente */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-slate-900/40 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 animate-scale-in w-full max-w-md my-8 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-rose-600" />
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
                  <Award size={17} />
                </div>
                <h3 className="font-bold text-slate-900">
                  {editing ? 'Editar Docente' : 'Registrar Nuevo Docente'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={guardar} className="px-6 py-5 space-y-3.5">
              <div className="flex gap-3">
                <div className="w-1/3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Grado *</label>
                  <select
                    className="input-field"
                    value={form.grado_academico}
                    onChange={(e) => setForm({ ...form, grado_academico: e.target.value })}
                  >
                    {GRADOS_OPCIONES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre(s) *</label>
                  <input
                    className="input-field"
                    required
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Apellido Paterno *</label>
                  <input
                    className="input-field"
                    required
                    value={form.apellido_paterno}
                    onChange={(e) => setForm({ ...form, apellido_paterno: e.target.value })}
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Apellido Materno</label>
                  <input
                    className="input-field"
                    value={form.apellido_materno}
                    onChange={(e) => setForm({ ...form, apellido_materno: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cédula Profesional <span className="text-slate-400 font-normal">(opcional si está en trámite)</span>
                </label>
                <input
                  className="input-field font-mono"
                  placeholder="Ej. 10887470"
                  value={form.cedula_profesional}
                  onChange={(e) => setForm({ ...form, cedula_profesional: e.target.value })}
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Correo Institucional</label>
                  <input
                    type="email"
                    className="input-field"
                    value={form.correo}
                    onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
                  <input
                    className="input-field"
                    value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Especialidad / División</label>
                <input
                  className="input-field"
                  value={form.especialidad}
                  onChange={(e) => setForm({ ...form, especialidad: e.target.value })}
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar docente'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
