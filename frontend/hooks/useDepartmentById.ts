
'use client'

import { useEffect, useState } from 'react'

import { getDepartmentById } from '@/services/departmentService'

import type { Department } from '@/types/department'

interface UseDepartmentByIdResult {
  department: Department | null
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useDepartmentById(
  token: string,
  id: string,
): UseDepartmentByIdResult {
  const [department, setDepartment] = useState<Department | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!token || !id) {
      setLoading(false)
      return
    }

    let cancelled = false

    setLoading(true)
    setError(null)

    getDepartmentById(token, id)
      .then((result) => {
        if (!cancelled) setDepartment(result)
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [token, id, tick])

  return {
    department,
    loading,
    error,
    refetch: () => setTick((t) => t + 1),
  }
}
