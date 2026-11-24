import Link from 'next/link'
import DepartmentForm from '@/components/department/DepartmentForm'

export default function CreateDepartmentPage() {
  // TODO: get token from session/cookies when auth is wired
  const token = ''

  return (
    <div className="p-6 md:p-8 max-w-2xl">
      {/* Back */}
      <Link
        href="/admin/department"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Departments
      </Link>

      <div className="bg-card border border-border rounded-2xl shadow-sm p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-foreground">Create Department</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Add a new department to the organization
            </p>
          </div>

          {/* Illustration */}
          <div className="hidden sm:flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 shrink-0">
            <svg className="w-10 h-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
              <line x1="12" y1="12" x2="12" y2="16" />
              <line x1="10" y1="14" x2="14" y2="14" />
            </svg>
          </div>
        </div>

        <DepartmentForm token={token} />
      </div>
    </div>
  )
}
