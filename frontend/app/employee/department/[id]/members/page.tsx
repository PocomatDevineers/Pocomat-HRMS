import Link from 'next/link'
import { notFound } from 'next/navigation'
import { mockDepartments, mockMemberships } from '@/mocks/departmentMockApi'

export const instant = false

const AVATAR_BG = [
  'bg-primary',       // dark green
  'bg-emerald-500',   // mid green
  'bg-teal-600',      // teal green
  'bg-green-700',     // deep green
  'bg-emerald-700',   // darker emerald
  'bg-teal-500',      // lighter teal
  'bg-green-600',     // standard green
]
function avatarBg(s: string) {
  let h = 0; for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h)
  return AVATAR_BG[Math.abs(h) % AVATAR_BG.length]
}
function initials(a: string, b: string) { return `${a[0] ?? ''}${b[0] ?? ''}`.toUpperCase() }

export default async function DepartmentMembersPage(
  props: PageProps<'/employee/department/[id]/members'>,
) {
  const { id } = await props.params
  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

  const members = mockMemberships.filter((m) => m.department_id === id && m.is_open)

  return (
    <div className="p-6 md:p-8 max-w-4xl">

      {/* Back */}
      <Link
        href={`/employee/department/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 font-medium transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to {dept.name}
      </Link>

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-emerald-500 p-6 mb-7 shadow-md">
        <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/10" />
        <div className="absolute top-4 right-16 w-16 h-16 rounded-full bg-white/10" />
        <div className="relative">
          <p className="text-xs font-semibold text-white/70 uppercase tracking-widest mb-1">
            {dept.name}
          </p>
          <h1 className="text-2xl font-extrabold text-white">All Employees</h1>
          <p className="text-sm text-white/80 mt-1">
            {members.length} active member{members.length !== 1 ? 's' : ''} in this department
          </p>
        </div>
      </div>

      {/* Members grid */}
      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground bg-card border border-border rounded-2xl">
          <svg className="w-10 h-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
          </svg>
          <p className="text-sm">No members in this department yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => (
            <Link
              key={m.id}
              href={`/employee/department/${id}/members/${m.id}`}
              className="group bg-card border border-border rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-4"
            >
              {/* Avatar */}
              <div className={`flex items-center justify-center w-14 h-14 rounded-full ${avatarBg(m.user.first_name)} text-white text-lg font-bold ring-2 ring-transparent group-hover:ring-primary/40 transition-all shrink-0`}>
                {initials(m.user.first_name, m.user.last_name)}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-bold text-foreground text-sm group-hover:text-primary transition-colors">
                  {m.user.first_name} {m.user.last_name}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">{m.user.employee_id}</p>
                <div className="flex items-center gap-2 mt-2">
                  {m.is_manager ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                      Manager
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-[10px] font-semibold capitalize">
                      {m.user.role}
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    m.user.is_active ? 'bg-secondary text-primary' : 'bg-red-100 text-red-600'
                  }`}>
                    <span className={`w-1 h-1 rounded-full ${m.user.is_active ? 'bg-primary' : 'bg-red-400'}`} />
                    {m.user.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              {/* Arrow */}
              <svg className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
