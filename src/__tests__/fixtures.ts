import type { User } from "@/types"

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "u1",
    fullName: "Test User",
    username: "test",
    role: "SALES",
    status: "ACTIVE",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  }
}
