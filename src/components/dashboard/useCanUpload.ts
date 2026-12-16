import { useAuth } from "@/context/AuthContext"

/** Uploads are allowed for admins only (mirrors the API rule). */
export function useCanUpload() {
  const { user } = useAuth()
  return user?.role === "ADMIN"
}
