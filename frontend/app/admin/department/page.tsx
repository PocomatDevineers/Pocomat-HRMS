import Link from 'next/link'
import AdminDepartmentClient from './AdminDepartmentClient'

export default function AdminDepartmentPage() {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      {/* Header banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-emerald-500 p-5 sm:p-6 mb-7 shadow-md">
        <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute top-4 right-16 w-16 h-16 rounded-full bg-white/10 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-widest mb-1">Admin Panel</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">Department Management</h1>
            <p className="text-sm text-white/80 mt-1">Manage all departments and their information</p>
          </div>
          <Link
            href="/admin/department/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-primary text-sm font-bold rounded-xl hover:bg-white/90 transition-colors shadow-sm self-start sm:self-auto shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add Department
          </Link>
        </div>
      </div>

      <AdminDepartmentClient />
    </div>
  )
}
