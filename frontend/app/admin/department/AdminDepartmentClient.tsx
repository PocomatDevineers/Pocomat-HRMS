'use client'

import { useState } from 'react'
import DepartmentStatsCards from '@/components/department/DepartmentStatsCards'
import DepartmentTable from '@/components/department/DepartmentTable'
import { mockDepartmentsPage } from '@/mocks/departmentMockApi'
import type { Department } from '@/types/department'

export default function AdminDepartmentClient() {
  // TODO: replace with useAllDepartments(token) when auth is wired
  const [departments, setDepartments] = useState<Department[]>(
    mockDepartmentsPage.results,
  )

  function handleArchive(id: string) {
    // Optimistic UI: mark as inactive; real call → archiveDepartment(token, id)
    setDepartments((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, is_active: false, archived_at: new Date().toISOString() } : d,
      ),
    )
  }

  return (
    <>
      <DepartmentStatsCards departments={departments} />
      <div className="mt-6">
        <DepartmentTable departments={departments} onArchive={handleArchive} />
      </div>
    </>
  )
}
