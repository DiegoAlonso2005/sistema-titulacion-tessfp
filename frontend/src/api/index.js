import api from './client'

export const alumnosApi = {
  listar: (params) => api.get('/alumnos', { params }),
  buscarMatricula: (m) => api.get(`/alumnos/matricula/${encodeURIComponent(m)}`),
  crear: (data) => api.post('/alumnos', data),
  actualizar: (id, data) => api.put(`/alumnos/${id}`, data),
  eliminar: (id) => api.delete(`/alumnos/${id}`),
}

export const modalidadesApi = { listar: () => api.get('/modalidades') }

export const docentesApi = {
  listar: (params) => api.get('/docentes', { params }),
  crear: (data) => api.post('/docentes', data),
  actualizar: (id, data) => api.put(`/docentes/${id}`, data),
  eliminar: (id) => api.delete(`/docentes/${id}`),
}

export const disponibilidadApi = {
  listar: (params) => api.get('/disponibilidad', { params }),
  agregar: (data) => api.post('/disponibilidad', data),
  actualizar: (id, data) => api.put(`/disponibilidad/${id}`, data),
  eliminar: (id) => api.delete(`/disponibilidad/${id}`),
}

export const asignacionesApi = {
  listar: (params) => api.get('/asignaciones', { params }),
  crear: (data) => api.post('/asignaciones', data),
  actualizar: (id, data) => api.put(`/asignaciones/${id}`, data),
  eliminar: (id) => api.delete(`/asignaciones/${id}`),
}

export const dashboardApi = { stats: () => api.get('/dashboard/stats') }

