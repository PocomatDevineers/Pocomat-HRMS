import Link from 'next/link'
import { notFound } from 'next/navigation'
import { mockDepartments, mockMemberships } from '@/mocks/departmentMockApi'

export const instant = false

const DEPT_STYLES: Record<string, { iconLabel: string; gradient: string }> = {
  DEV:     { iconLabel: '</>', gradient: 'from-primary to-emerald-500' },
  UIUX:    { iconLabel: '✦',   gradient: 'from-primary to-emerald-500' },
  SEO:     { iconLabel: '🔍',  gradient: 'from-primary to-emerald-500' },
  CONTENT: { iconLabel: '✍',   gradient: 'from-primary to-emerald-500' },
  HR:      { iconLabel: '👥',  gradient: 'from-primary to-emerald-500' },
  FIN:     { iconLabel: '₹',   gradient: 'from-primary to-emerald-500' },
}

const AVATAR_BG = [
  'bg-primary', 'bg-emerald-500', 'bg-teal-600',
  'bg-green-700', 'bg-emerald-700', 'bg-teal-500', 'bg-green-600',
]
function avatarBg(s: string) {
  let h = 0; for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h)
  return AVATAR_BG[Math.abs(h) % AVATAR_BG.length]
}
function initials(a: string, b: string) { return `${a[0] ?? ''}${b[0] ?? ''}`.toUpperCase() }

export default async function EmployeeDepartmentDetailPage(
  props: PageProps<'/employee/department/[id]'>,
) {
  const { id } = await props.params
  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

  const members = mockMemberships.filter((m) => m.department_id === id && m.is_open)
  const manager = members.find((m) => m.is_manager)
  const previewMembers = members.slice(0, 5)

  const style = DEPT_STYLES[dept.code] ?? {
    iconLabel: dept.code.slice(0, 2),
    gradient: 'from-primary to-emerald-500',
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-3xl">

      {/* Back */}
      <Link
        href="/employee/department"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 font-medium transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back
      </Link>

      {/* Hero card */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden mb-5 shadow-sm">
        <div className={`bg-gradient-to-r ${style.gradient} px-4 sm:px-6 py-5`}>
          {/* Stack on mobile, row on sm+ */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Left: icon + name */}
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/20 backdrop-blur-sm shrink-0">
                <span className="text-xl sm:text-2xl font-bold text-white">{style.iconLabel}</span>
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">{dept.name}</h1>
                <p className="text-xs sm:text-sm text-white/75 mt-0.5 line-clamp-2">{dept.description}</p>
              </div>
            </div>

            {/* Right: Head badge — always visible, stacks below on mobile */}
            {manager && (
              <div className="bg-white/15 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 shrink-0 self-start sm:self-auto">
                <p className="text-xs font-semibold text-white/80 mb-1.5">Department Head</p>
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full ${avatarBg(manager.user.first_name)} flex items-center justify-center text-white text-xs font-bold ring-2 ring-white/40`}>
                    {initials(manager.user.first_name, manager.user.last_name)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white leading-tight">
                      {manager.user.first_name} {manager.user.last_name}
                    </p>
                    <p className="text-[11px] text-white/70 capitalize">{manager.user.role}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Stats pills */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-4 sm:px-6 py-3 sm:py-4 border-t border-border bg-muted/20">
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
            {dept.active_member_count} Employees
          </div>
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-secondary text-primary text-xs font-semibold">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            3 Projects
          </div>
          <span className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold ${
            dept.is_active
              ? 'bg-secondary text-primary border border-primary/20'
              : 'bg-red-100 text-red-600 border border-red-200'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dept.is_active ? 'bg-primary' : 'bg-red-400'}`} />
            {dept.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      {/* About */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-6 mb-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1 h-5 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-foreground">About This Department</h2>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {dept.description ||
            `The ${dept.name} department is responsible for building and maintaining our core products and services.`}
        </p>
      </div>

      {/* Team */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-1 h-5 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-foreground">Our Team</h2>
          </div>
          <Link
            href={`/employee/department/${id}/members`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 px-3 py-1.5 rounded-lg hover:bg-primary/10 transition-colors"
          >
            View All
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet.</p>
        ) : (
          <div className="flex flex-wrap gap-4 sm:gap-5">
            {previewMembers.map((m) => (
              <Link
                key={m.id}
                href={`/employee/department/${id}/members/${m.id}`}
                className="flex flex-col items-center gap-1.5 w-14 sm:w-16 group cursor-pointer"
              >
                <div className={`flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full ${avatarBg(m.user.first_name)} text-white text-sm font-bold ring-2 ring-transparent group-hover:ring-primary/50 transition-all`}>
                  {initials(m.user.first_name, m.user.last_name)}
                </div>
                <p className="text-xs font-semibold text-foreground text-center leading-tight group-hover:text-primary transition-colors">
                  {m.user.first_name}
                </p>
                <p className="text-[10px] text-muted-foreground text-center leading-tight">
                  {m.is_manager ? 'Manager' : m.user.role}
                </p>
              </Link>
            ))}
            {members.length > 5 && (
              <Link
                href={`/employee/department/${id}/members`}
                className="flex flex-col items-center gap-1.5 w-14 sm:w-16"
              >
                <div className="flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-secondary border-2 border-dashed border-primary/30 text-primary text-xs font-bold hover:bg-primary hover:text-white transition-colors">
                  +{members.length - 5}
                </div>
                <p className="text-[10px] text-muted-foreground text-center">more</p>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
