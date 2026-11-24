'use client'

import { useState } from 'react'
import DepartmentCard from '@/components/department/DepartmentCard'
import { mockDepartmentsPage } from '@/mocks/departmentMockApi'
import type { Department } from '@/types/department'

export default function DepartmentListClient() {
  const [query, setQuery] = useState('')

  // TODO: replace with useAllDepartments(token, { search: query }) when auth is wired
  const all: Department[] = mockDepartmentsPage.results.filter((d) => d.is_active)

  const filtered = all.filter(
    (d) =>
      d.name.toLowerCase().includes(query.toLowerCase()) ||
      d.code.toLowerCase().includes(query.toLowerCase()) ||
      d.description.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <>
      {/* Search */}
      <div className="relative mb-6">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Search departments..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
        />
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No departments match your search.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {filtered.map((dept) => (
            <DepartmentCard key={dept.id} department={dept} role="employee" />
          ))}
        </div>
      )}
    </>
  )
}
