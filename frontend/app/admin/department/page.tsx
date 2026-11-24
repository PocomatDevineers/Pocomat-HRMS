import Link from 'next/link'
import AdminDepartmentClient from './AdminDepartmentClient'

export default function AdminDepartmentPage() {
  return (
    <div className="p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Department Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage all departments and their information
          </p>
        </div>
        <Link
          href="/admin/department/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold rounded-xl transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Department
        </Link>
      </div>

      <AdminDepartmentClient />
    </div>
  )
}
