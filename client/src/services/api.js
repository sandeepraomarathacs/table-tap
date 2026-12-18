import axios from 'axios'

const getBaseUrl = () => {
  // In dev mode only: dev proxy, LAN or tunnel detection
  if (import.meta.env.DEV) {
    const envUrl = import.meta.env.VITE_API_URL
    if (
      typeof window !== 'undefined' &&
      window.location.hostname &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
        return `${window.location.protocol}//${window.location.hostname}:5001`
      }
      return envUrl
    }
    return envUrl || 'http://localhost:5001'
  }

  // In production builds, ALWAYS use VITE_API_URL directly without any dev proxy/relative tricks
  return import.meta.env.VITE_API_URL || ''
}

const api = axios.create({
  baseURL: getBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 12000,
})

// Request interceptor: attach Bearer token from localStorage for admin requests
api.interceptors.request.use(
  (config) => {
    // TODO: Before production, move the token to an httpOnly cookie.
    try {
      const token = localStorage.getItem('tabletap_admin_token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {}
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for unified error formatting and 401 handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    let message = 'Unable to connect to server. Please check your connection.'

    if (error.response) {
      if (error.response.status === 401) {
        // Clear stored token and redirect if on admin route
        try {
          localStorage.removeItem('tabletap_admin_token')
          localStorage.removeItem('tabletap_admin_user')
        } catch {}
        if (
          window.location.pathname.startsWith('/admin') &&
          window.location.pathname !== '/admin/login'
        ) {
          window.location.href = '/admin/login'
        }
      }

      if (error.response.status === 429) {
        message =
          error.response.data?.message ||
          'Too many requests submitted. Please slow down and try again.'
      } else if (error.response.data?.message) {
        message = error.response.data.message
      } else if (error.response.data?.errors) {
        const errList = Object.values(error.response.data.errors)
        message = errList.join(', ')
      }
    } else if (error.code === 'ECONNABORTED') {
      message = 'Request timed out. Please try again.'
    }

    const enhancedError = new Error(message)
    enhancedError.status = error.response?.status
    enhancedError.data = error.response?.data
    enhancedError.isRateLimit = error.response?.status === 429
    return Promise.reject(enhancedError)
  }
)

export default api
