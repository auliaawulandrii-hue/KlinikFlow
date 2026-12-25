import axios from 'axios'

// =====================================
// API CONFIGURATION
// =====================================

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ||
        'http://127.0.0.1:8001',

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
// RETRY & FALLBACK MECHANISM
// =====================================

// Retry hanya untuk request yang aman diulang.
// POST evaluasi AI diperbolehkan karena endpoint ini tidak membuat/mengubah data.
const MAX_RETRIES = 3
const RETRY_DELAY_MS = 500

const wait = (duration) =>
    new Promise((resolve) => setTimeout(resolve, duration))

const canRetryRequest = (config) => {
    const method = (config.method || 'get').toLowerCase()
    const isReadRequest = ['get', 'head', 'options'].includes(method)
    const isAIEvaluation =
        method === 'post' &&
        (config.url || '').includes('/api/ai-evaluator/evaluate')
    const isLoginRequest =
        method === 'post' &&
        (config.url || '').includes('/auth/login')

    return isReadRequest || isAIEvaluation || isLoginRequest
}

export const isInvalidEvaluationOutput = (error) =>
    error.response?.data?.detail?.code === 'invalid_evaluation_output'

const isTemporaryFailure = (error) => {
    if (isInvalidEvaluationOutput(error)) return false
    // Gangguan jaringan: request tidak menerima response.
    if (!error.response) return true

    // Jangan retry untuk kesalahan validasi, autentikasi, atau hak akses.
    return [408, 429, 500, 502, 503, 504].includes(error.response.status)
}

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const config = error.config

        if (!config || !canRetryRequest(config) || !isTemporaryFailure(error)) {
            return Promise.reject(error)
        }

        config.__retryCount = config.__retryCount || 0

        if (config.__retryCount >= MAX_RETRIES) {
            return Promise.reject(error)
        }

        config.__retryCount += 1

        // Exponential backoff: 500 ms, 1.000 ms, lalu 2.000 ms.
        const delay = RETRY_DELAY_MS * (2 ** (config.__retryCount - 1))
        await wait(delay)

        return api(config)
    }
)

// Pesan error yang lebih mudah dipahami oleh pengguna.
export const getApiErrorMessage = (error) => {
    if (isInvalidEvaluationOutput(error)) return 'Format hasil evaluasi tidak valid.'
    if (!error.response) {
        return 'Server tidak dapat dijangkau. Periksa koneksi dan pastikan backend KlinikFlow sedang berjalan.'
    }

    const status = error.response.status

    if (status === 401) return 'Sesi login berakhir. Silakan login kembali.'
    if (status === 403) return 'Anda tidak memiliki izin untuk melakukan tindakan ini.'
    if (status === 422) return 'Data yang dikirim tidak valid. Periksa kembali isian Anda.'
    if (status >= 500) return 'Server sedang mengalami gangguan. Silakan coba beberapa saat lagi.'

    return error.response.data?.detail || 'Terjadi kesalahan saat menghubungi server.'
}

// Pesan error khusus untuk proses login.
export const getLoginErrorMessage = (error) => {
    if (!error.response) {
        return 'Server KlinikFlow tidak dapat dihubungi. Pastikan backend sedang berjalan, lalu coba kembali.'
    }

    const status = error.response.status

    if (status === 401) return 'Email atau password yang Anda masukkan salah.'
    if (status === 403) return 'Akun ini tidak memiliki izin untuk masuk.'
    if (status === 422) return 'Format email atau password tidak valid.'
    if (status >= 500) return 'Server KlinikFlow sedang mengalami gangguan. Silakan coba beberapa saat lagi.'

    return error.response.data?.detail || 'Login gagal. Silakan coba kembali.'
}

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
// DASHBOARD SUMMARY
// =====================================

export const getDashboardStats = async() => {
    const response = await api.get('/api/dashboard/summary')
    return response.data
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

// Detail dan riwayat satu pasien, tanpa memuat pasien lain.
export const getPatientDetail = async(id) => {
    const response = await api.get('/api/patients/' + id + '/detail')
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

export const getAuditLogs = async(params = {}) => {
    const response = await api.get('/audit-logs', { params })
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
// DOCTOR MANAGEMENT
// =====================================

export const getDoctors = async() => {
    const response = await api.get('/api/doctors')
    return response.data
}

export const getDoctorById = async(id) => {
    const response = await api.get(`/api/doctors/${id}`)
    return response.data
}

export const createDoctor = async(data) => {
    const response = await api.post('/api/doctors', data)
    return response.data
}

export const updateDoctor = async(id, data) => {
    const response = await api.put(`/api/doctors/${id}`, data)
    return response.data
}

export const deleteDoctor = async(id) => {
    const response = await api.delete(`/api/doctors/${id}`)
    return response.status
}


// =====================================
// SCHEDULE MANAGEMENT
// =====================================

export const getSchedules = async() => {
    const response = await api.get('/api/schedules')
    return response.data
}

export const getScheduleById = async(id) => {
    const response = await api.get(`/api/schedules/${id}`)
    return response.data
}

export const getSchedulesByDoctor = async(doctorId) => {
    const response = await api.get(`/api/schedules/doctor/${doctorId}`)
    return response.data
}

export const createSchedule = async(data) => {
    const response = await api.post('/api/schedules', data)
    return response.data
}

export const updateSchedule = async(id, data) => {
    const response = await api.put(`/api/schedules/${id}`, data)
    return response.data
}

export const deleteSchedule = async(id) => {
    const response = await api.delete(`/api/schedules/${id}`)
    return response.status
}


// =====================================
// REGISTRATION MANAGEMENT
// =====================================

export const getRegistrations = async() => {
    const response = await api.get('/api/registrations')
    return response.data
}

export const getRegistrationById = async(id) => {
    const response = await api.get(`/api/registrations/${id}`)
    return response.data
}

export const getRegistrationsByPatient = async(patientId) => {
    const response = await api.get(`/api/registrations/patient/${patientId}`)
    return response.data
}

export const getRegistrationsBySchedule = async(scheduleId) => {
    const response = await api.get(`/api/registrations/schedule/${scheduleId}`)
    return response.data
}

export const createRegistration = async(data) => {
    const response = await api.post('/api/registrations', data)
    return response.data
}

export const updateRegistration = async(id, data) => {
    const response = await api.put(`/api/registrations/${id}`, data)
    return response.data
}

export const deleteRegistration = async(id) => {
    const response = await api.delete(`/api/registrations/${id}`)
    return response.status
}


// =====================================
// QUEUE MANAGEMENT
// =====================================

export const getQueues = async() => {
    const response = await api.get('/api/queues')
    return response.data
}

export const getQueueById = async(id) => {
    const response = await api.get(`/api/queues/${id}`)
    return response.data
}

export const getQueuesBySchedule = async(scheduleId) => {
    const response = await api.get(`/api/queues/schedule/${scheduleId}`)
    return response.data
}

export const createQueue = async(data) => {
    const response = await api.post('/api/queues', data)
    return response.data
}

export const updateQueueStatus = async(id, status) => {
    const response = await api.patch(`/api/queues/${id}/status`, {
        status
    })
    return response.data
}


// =====================================
// VISIT MANAGEMENT
// =====================================

export const getVisits = async() => {
    const response = await api.get('/api/visits')
    return response.data
}

export const getVisitById = async(id) => {
    const response = await api.get(`/api/visits/${id}`)
    return response.data
}

export const getVisitByRegistration = async(registrationId) => {
    const response = await api.get(`/api/visits/registration/${registrationId}`)
    return response.data
}

export const createVisit = async(data) => {
    const response = await api.post('/api/visits', data)
    return response.data
}

export const updateVisit = async(id, data) => {
    const response = await api.patch(`/api/visits/${id}`, data)
    return response.data
}

// =====================================
// AI EVALUATOR
// =====================================

export const evaluateVisitDocumentation = async(data) => {
    const response = await api.post('/api/ai-evaluator/evaluate', data)
    return response.data
}


// =====================================
// QUEUE WEBSOCKET
// =====================================

export const getQueueWebSocketUrl = () => {
    const url = new URL('/ws/queues', api.defaults.baseURL)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    return url.toString()
}


// =====================================
// DEFAULT EXPORT
// =====================================

export default api