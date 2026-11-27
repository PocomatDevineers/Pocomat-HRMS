// Profile API service
// Backend routes:
//   GET  /api/me               → returns full UserSerializer (user + profile + departments)
//   PATCH /api/users/:id       → updates profile fields

import type { UpdateProfilePayload, UserProfile } from '@/types/profile'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api'

function authHeaders(token: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body?.detail ?? body?.message ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

/**
 * GET /api/me
 * Returns the currently authenticated user with profile + department memberships.
 */
export async function getMyProfile(token: string): Promise<UserProfile> {
  const res = await fetch(`${BASE_URL}/me`, {
    headers: authHeaders(token),
  })
  return handleResponse<UserProfile>(res)
}

/**
 * PATCH /api/users/:id
 * Partially updates the user's profile fields.
 * Admin only for role/email changes; employees can update their own profile fields.
 */
export async function updateMyProfile(
  token: string,
  userId: string,
  payload: UpdateProfilePayload,
): Promise<UserProfile> {
  const res = await fetch(`${BASE_URL}/users/${userId}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<UserProfile>(res)
}
