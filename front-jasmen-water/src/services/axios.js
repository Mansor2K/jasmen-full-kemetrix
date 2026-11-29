import axios from 'axios'

// Set VITE_BASE_URL in .env / Vercel (must end with /)
// Local:  http://localhost:3000/
// Prod:   https://your-backend.up.railway.app/
export const baseURL =
  import.meta.env.VITE_BASE_URL || 'http://localhost:3000/'

export default axios.create({
  baseURL: baseURL
})
