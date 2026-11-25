// Admin hook: fetch all departments (active + archived) with optional filters.
// Maps to GET /api/departments — DepartmentListCreateView

'use client'

import { useEffect, useState } from 'react'
import { getDepartments } from '@/services/departmentService'
import type { Department, DepartmentFilterParams, PaginatedDepartments } from '@/types/department'

interface UseAllDepartmentsResult {
  departments: Department[]
  total: number
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useAllDepartments(
  token: string,
  filters: DepartmentFilterParams = {},
): UseAllDepartmentsResult {
  const [data, setData] = useState<PaginatedDepartments | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  // Serialize filters so the effect only re-runs when they actually change
  const filterKey = JSON.stringify(filters)

  useEffect(() => {
    if (!token) return
    setLoading(true)
    setError(null)

    getDepartments(token, filters)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, filterKey, tick])

  return {
    departments: data?.results ?? [],
    total: data?.count ?? 0,
    loading,
    error,
    refetch: () => setTick((t) => t + 1),
  }
}

