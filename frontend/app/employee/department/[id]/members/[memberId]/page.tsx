import Link from 'next/link'
import { notFound } from 'next/navigation'
import { mockDepartments, mockMemberships } from '@/mocks/departmentMockApi'

export const instant = false

const AVATAR_BG = [
  'bg-primary',
  'bg-emerald-500',
  'bg-teal-600',
  'bg-green-700',
  'bg-emerald-700',
  'bg-teal-500',
  'bg-green-600',
]
function avatarBg(s: string) {
  let h = 0; for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h)
  return AVATAR_BG[Math.abs(h) % AVATAR_BG.length]
}
function initials(a: string, b: string) { return `${a[0] ?? ''}${b[0] ?? ''}`.toUpperCase() }

export default async function EmployeeDetailPage(
  props: PageProps<'/employee/department/[id]/members/[memberId]'>,
) {
  const { id, memberId } = await props.params

  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

  const membership = mockMemberships.find((m) => m.id === memberId && m.department_id === id)
  if (!membership) notFound()

  const u = membership.user
  const bg = avatarBg(u.first_name)

  const details = [
    { label: 'Employee ID',   value: u.employee_id },
    { label: 'Email',         value: u.email },
    { label: 'Role',          value: u.role },
    { label: 'Department',    value: dept.name },
    { label: 'Member Since',  value: membership.start_date },
    { label: 'Position',      value: membership.is_manager ? 'Department Manager' : 'Team Member' },
    { label: 'Account Status', value: u.is_active ? 'Active' : 'Inactive' },
    { label: 'Membership',    value: membership.is_open ? 'Open' : 'Closed' },
  ]

  return (
    <div className="p-6 md:p-8 max-w-2xl">

      {/* Back */}
      <Link
        href={`/employee/department/${id}/members`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 font-medium transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to All Employees
      </Link>

      {/* Profile card */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm mb-5">

        {/* Gradient banner */}
        <div className={`bg-gradient-to-r from-primary to-emerald-500 h-24 relative`}>
          <div className="absolute -bottom-8 left-6">
            <div className={`w-16 h-16 rounded-full ${bg} flex items-center justify-center text-white text-2xl font-extrabold ring-4 ring-card shadow-md`}>
              {initials(u.first_name, u.last_name)}
            </div>
          </div>
        </div>

        {/* Name + badges */}
        <div className="pt-12 px-6 pb-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-foreground">
                {u.first_name} {u.last_name}
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">{u.email}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              {membership.is_manager && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                  Manager
                </span>
              )}
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                u.is_active
                  ? 'bg-secondary text-primary border border-primary/20'
                  : 'bg-red-100 text-red-600 border border-red-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-primary' : 'bg-red-400'}`} />
                {u.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Details grid */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm mb-5">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-1 h-5 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-foreground">Employee Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {details.map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-1 p-3 rounded-xl bg-accent border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</p>
              <p className="text-sm font-semibold text-foreground capitalize">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Department membership card */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-1 h-5 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-foreground">Department Membership</h2>
        </div>

        <div className="flex items-center gap-4 p-4 rounded-xl bg-accent border border-border/50">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 shrink-0">
            <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="font-bold text-foreground">{dept.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Joined {membership.start_date}
              {membership.end_date ? ` · Left ${membership.end_date}` : ' · Currently active'}
            </p>
          </div>
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
            membership.is_open ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${membership.is_open ? 'bg-primary' : 'bg-muted-foreground'}`} />
            {membership.is_open ? 'Active' : 'Ended'}
          </span>
        </div>
      </div>

    </div>
  )
}
