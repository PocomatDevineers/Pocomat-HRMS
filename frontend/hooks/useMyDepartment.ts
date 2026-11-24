
'use client'

// React hooks for managing state and running side effects
import { useEffect, useState } from 'react'

// API functions to fetch departments and their members
import {
  getDepartments,
  getDepartmentMembers,
} from '@/services/departmentService'

// Type definitions for department and membership data
import type {
  Department,
  DepartmentMembership,
} from '@/types/department'

// Defines the data returned by this custom hook
interface UseMyDepartmentResult {
  department: Department | null
  membership: DepartmentMembership | null
  loading: boolean
  error: string | null
}

// Custom hook to find the logged-in user's department
export function useMyDepartment(
  token: string,
  userId: string,
): UseMyDepartmentResult {

  // Stores the user's department and membership details
  const [department, setDepartment] = useState<Department | null>(null)
  const [membership, setMembership] =
    useState<DepartmentMembership | null>(null)

  // Tracks loading and error states
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetches department data when token or userId changes
  useEffect(() => {

    // Stop if authentication details are missing
    if (!token || !userId) {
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
        const page = await getDepartments(token, {
          is_active: true,
        })

        // Check each department for the logged-in user
        for (const dept of page.results) {

          // Fetch active membership records for this user
          const memberships = await getDepartmentMembers(
            token,
            dept.id,
            {
              user: userId,
              active_only: true,
            },
          )

          // If membership exists, save the department and membership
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
        // Store the error message if the API request fails
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to fetch department',
          )
        }
      } finally {
        // Stop loading after the request finishes
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchMyDepartment()

    // Cleanup when the component unmounts or dependencies change
    return () => {
      cancelled = true
    }
  }, [token, userId])

  // Return department data and request status to the component
  return {
    department,
    membership,
    loading,
    error,
  }
}
