import axios from 'axios'

// =====================================
// API CONFIGURATION
// =====================================

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ||
        'http://127.0.0.1:8000',

    headers: {
        'Content-Type': 'application/json',
    },

    timeout: 15000,
})

// =====================================
// JWT INTERCEPTOR
// =====================================

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token')

        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }

        return config
    },
    (error) => Promise.reject(error)
)

// =====================================
// AUTHENTICATION
// =====================================

// Login menggunakan email dan password
export const loginUser = async(email, password) => {
    const formData = new URLSearchParams()

    formData.append('username', email)
    formData.append('password', password)

    const response = await api.post(
        '/auth/login',
        formData, {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
        }
    )

    localStorage.setItem(
        'access_token',
        response.data.access_token
    )

    return response.data
}

// Mengambil profil pengguna
export const getCurrentUser = async() => {
    const response = await api.get('/auth/me')
    return response.data
}

// Logout
export const logoutUser = () => {
    localStorage.removeItem('access_token')
}

// =====================================
// PATIENT MANAGEMENT
// =====================================

// Mengambil seluruh pasien
export const getPatients = async() => {
    const response = await api.get('/api/patients')
    return response.data
}

// Mengambil detail pasien
export const getPatientById = async(id) => {
    const response = await api.get(`/api/patients/${id}`)
    return response.data
}

// Menambahkan pasien
export const createPatient = async(patientData) => {
    const response = await api.post(
        '/api/patients',
        patientData
    )

    return response.data
}

// Mengubah pasien
export const updatePatient = async(id, patientData) => {
    const response = await api.put(
        `/api/patients/${id}`,
        patientData
    )

    return response.data
}

// Menghapus pasien
export const deletePatient = async(id) => {
    const response = await api.delete(
        `/api/patients/${id}`
    )

    return response.status
}

// =====================================
// AUDIT LOG
// =====================================

export const getAuditLogs = async() => {
    const response = await api.get('/audit-logs')
    return response.data
}

// =====================================
// REPORTS
// =====================================

export const getReport = async(kind = 'status') => {
    const response = await api.get('/reports', {
        params: { kind },
    })

    return response.data
}

// Export laporan CSV
export const exportReport = async(kind = 'status') => {
    const response = await api.get('/reports/export', {
        params: { kind },
        responseType: 'blob',
    })

    return response.data
}

// =====================================
// DEFAULT EXPORT
// =====================================

export default api