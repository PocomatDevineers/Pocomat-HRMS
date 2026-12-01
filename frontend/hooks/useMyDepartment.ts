'use client'

import { useEffect, useState } from 'react'
import { departmentService } from '@/services/departmentService'
import type { Department, DepartmentMembership } from '@/types/department'

// Defines the data returned by this custom hook
interface UseMyDepartmentResult {
  department: Department | null
  membership: DepartmentMembership | null
  loading: boolean
  error: string | null
}

// Custom hook to find the logged-in user's department
export function useMyDepartment(
  // No longer used: the API client handles requests. Kept so existing callers still compile.
  _token: string,
  userId: string,
): UseMyDepartmentResult {
  const [department, setDepartment] = useState<Department | null>(null)
  const [membership, setMembership] = useState<DepartmentMembership | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) {
      setLoading(false)
      return
    }

    // Prevents state updates after the component unmounts
    let cancelled = false

    const fetchMyDepartment = async () => {
      setLoading(true)
      setError(null)

      try {
        // Get all active departments
        const page = await departmentService.getDepartments({ is_active: true })

        // Check each department for the logged-in user
        for (const dept of page.results) {
          const memberships = await departmentService.getDepartmentMembers(dept.id, {
            user: userId,
            active_only: true,
          })

          if (memberships.results.length > 0) {
            if (!cancelled) {
              setDepartment(dept)
              setMembership(memberships.results[0])
            }
            return
          }
        }

        // Clear data if the user has no active department
        if (!cancelled) {
          setDepartment(null)
          setMembership(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to fetch department')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchMyDepartment()

    return () => {
      cancelled = true
    }
  }, [userId])

  return { department, membership, loading, error }
}