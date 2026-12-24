import axios from 'axios'

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Menambahkan JWT secara otomatis ke setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

// Login menggunakan email dan password
export const loginUser = async (email, password) => {
  const formData = new URLSearchParams()

  formData.append('username', email)
  formData.append('password', password)

  const response = await api.post('/auth/login', formData, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  })

  localStorage.setItem('access_token', response.data.access_token)

  return response.data
}

// Mengambil profil pengguna yang sedang login
export const getCurrentUser = async () => {
  const response = await api.get('/auth/me')
  return response.data
}

// Logout
export const logoutUser = () => {
  localStorage.removeItem('access_token')
}

// =====================================
// PATIENT API
// =====================================

// Mengambil seluruh data pasien
export const getPatients = async () => {
  const response = await api.get('/api/patients')
  return response.data
}

// Mengambil detail pasien berdasarkan ID
export const getPatientById = async (id) => {
  const response = await api.get(`/api/patients/${id}`)
  return response.data
}

// Menambahkan pasien baru
export const createPatient = async (patientData) => {
  const response = await api.post('/api/patients', patientData)
  return response.data
}

// Memperbarui data pasien
export const updatePatient = async (id, patientData) => {
  const response = await api.put(`/api/patients/${id}`, patientData)
  return response.data
}

// Menghapus pasien
export const deletePatient = async (id) => {
  const response = await api.delete(`/api/patients/${id}`)
  return response.status
}

export default api