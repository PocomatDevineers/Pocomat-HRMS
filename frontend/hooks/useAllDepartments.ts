// Admin hook: fetch all departments (active + archived) with optional filters.
// Maps to GET /departments

'use client'

import { useEffect, useState } from 'react'
import { departmentService } from '@/services/departmentService'
import type { Department, DepartmentFilterParams, PaginatedDepartments } from '@/types/department'

interface UseAllDepartmentsResult {
  departments: Department[]
  total: number
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useAllDepartments(
  // No longer used: the API client handles requests. Kept so existing callers still compile.
  _token?: string,
  filters: DepartmentFilterParams = {},
): UseAllDepartmentsResult {
  const [data, setData] = useState<PaginatedDepartments | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  // Serialize filters so the effect only re-runs when they actually change
  const filterKey = JSON.stringify(filters)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    departmentService
      .getDepartments(JSON.parse(filterKey) as DepartmentFilterParams)
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load departments')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [filterKey, tick])

  return {
    departments: data?.results ?? [],
    total: data?.count ?? 0,
    loading,
    error,
    refetch: () => setTick((t) => t + 1),
  }
}