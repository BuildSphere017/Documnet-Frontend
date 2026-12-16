import axios from "axios"
import { loginUrlWithNext } from "@/lib/redirect"

const configuredUrl = import.meta.env.VITE_API_URL as string | undefined

if (!configuredUrl && import.meta.env.PROD) {
  // A production build without VITE_API_URL would silently call localhost.
  // In production this should be "/api" (proxied to the backend by vercel.json).
  console.error(
    "[config] VITE_API_URL is not set — API calls will go to http://localhost:4000/api"
  )
}

const API_URL = configuredUrl || "http://localhost:4000/api"

/** Token key used by older builds; removed on startup (sessions now use an httpOnly cookie). */
const LEGACY_TOKEN_KEY = "dms.accessToken"
try {
  localStorage.removeItem(LEGACY_TOKEN_KEY)
} catch {
  // storage unavailable — nothing to clean up
}

export const api = axios.create({
  baseURL: API_URL,
  // The session lives in an httpOnly cookie set by the backend.
  withCredentials: true,
  headers: {
    // Required by the backend for state-changing cookie-authenticated requests (CSRF check).
    "X-Requested-With": "makphalt",
  },
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status
    const url: string = error.config?.url ?? ""
    // The startup session check (/auth/me) is expected to 401 when signed
    // out, and logout must never bounce (AuthContext handles both).
    if (
      status === 401 &&
      !url.endsWith("/auth/me") &&
      !url.endsWith("/auth/logout") &&
      !window.location.pathname.startsWith("/login")
    ) {
      // Session expired or revoked: start fresh at login.
      // The full page load also discards any cached data from this session.
      // ?next brings the user back here after signing in.
      window.location.replace(
        loginUrlWithNext(window.location.pathname + window.location.search),
      )
    }
    return Promise.reject(error)
  }
)
