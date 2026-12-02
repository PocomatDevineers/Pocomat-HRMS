'use client'

import { useState } from 'react'
import DepartmentCard from '@/components/department/DepartmentCard'
import { mockDepartmentsPage } from '@/mocks/departmentMockApi'

type Filter = 'all' | 'active' | 'inactive'

export default function DepartmentListClient() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [filterOpen, setFilterOpen] = useState(false)

  // TODO: replace with useAllDepartments(token, { search: query }) when auth is wired
  const q = query.trim().toLowerCase()

  const filtered = mockDepartmentsPage.results.filter((d) => {
    const matchStatus =
      filter === 'all' ||
      (filter === 'active' && d.is_active) ||
      (filter === 'inactive' && !d.is_active)

    if (!matchStatus) return false
    if (!q) return true

    return (
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q)
    )
  })

  const filterLabel: Record<Filter, string> = {
    all: 'All Departments',
    active: 'Active',
    inactive: 'Inactive',
  }

  return (
    <>
      {/* Search + filter row — stacks on mobile */}
      <div className="flex flex-col sm:flex-row gap-3 mb-7">
        {/* Search */}
        <div className="relative flex-1">
          <svg
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Search departments..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition shadow-sm"
          />
        </div>

        {/* Filter dropdown */}
        <div className="relative">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors shadow-sm whitespace-nowrap"
          >
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
            </svg>
            {filterLabel[filter]}
            <svg className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${filterOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {filterOpen && (
            <div className="absolute right-0 top-full mt-1 w-44 bg-card border border-border rounded-xl shadow-lg z-10 overflow-hidden">
              {(['all', 'active', 'inactive'] as Filter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => { setFilter(f); setFilterOpen(false) }}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                    filter === f
                      ? 'bg-secondary text-primary font-semibold'
                      : 'text-foreground hover:bg-secondary/50'
                  }`}
                >
                  {filterLabel[f]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
          <svg className="w-10 h-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <p className="text-sm">No departments match your search.</p>
        </div>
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
