import { useAuth } from "@/context/AuthContext"

/** Uploads are allowed for admins and the CRM department (mirrors the API rule). */
export function useCanUpload() {
  const { user } = useAuth()
  if (!user) return false
  if (user.role === "ADMIN") return true
  const isCrm = (v?: string | null) => v?.trim().toUpperCase() === "CRM"
  return isCrm(user.department) || isCrm(user.dept?.name)
}
