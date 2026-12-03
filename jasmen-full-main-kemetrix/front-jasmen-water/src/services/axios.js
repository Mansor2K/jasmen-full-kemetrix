import axios from 'axios'

// const baseURL = import.meta.env.VITE_BASE_URL

export const baseURL = 'https://jasminewaterflow.com:5000/'
// export const baseURL = 'http://localhost:3000/'

const instance = axios.create({
  baseURL: baseURL
})

// If the server says the session is invalid or expired (401), clear the
// stored token and send the user back to the login page.
// A wrong password on the login call itself also returns 401, so it is excluded.
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''
    const isLoginCall = url.includes('auth/v1/Login')

    if (status === 401 && !isLoginCall) {
      localStorage.removeItem('WATER_USER_TOKEN')
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }

    return Promise.reject(error)
  }
)

export default instance
