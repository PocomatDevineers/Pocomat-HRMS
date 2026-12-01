'use client'

import { useEffect, useState } from 'react'
import { departmentService } from '@/services/departmentService'
import type { Department } from '@/types/department'

interface UseDepartmentByIdResult {
  department: Department | null
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useDepartmentById(
  // No longer used: the API client handles requests. Kept so existing callers still compile.
  _token: string,
  id: string,
): UseDepartmentByIdResult {
  const [department, setDepartment] = useState<Department | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }

    let cancelled = false

    setLoading(true)
    setError(null)

    departmentService
      .getDepartment(id)
      .then((result) => {
        if (!cancelled) setDepartment(result)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load department')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, tick])

  return {
    department,
    loading,
    error,
    refetch: () => setTick((t) => t + 1),
  }
}