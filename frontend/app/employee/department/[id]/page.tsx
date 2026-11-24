import Link from 'next/link'
import { notFound } from 'next/navigation'
import { mockDepartments, mockMemberships } from '@/mocks/departmentMockApi'

export const instant = false

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-purple-500', 'bg-green-600',
  'bg-orange-500', 'bg-teal-500', 'bg-pink-500', 'bg-red-500',
]

function avatarColor(str: string) {
  let hash = 0
  for (const c of str) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function initials(first: string, last: string) {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase()
}

export default async function EmployeeDepartmentDetailPage(
  props: PageProps<'/employee/department/[id]'>,
) {
  const { id } = await props.params

  // TODO: replace with getDepartmentById(token, id) when auth is wired
  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

  // TODO: replace with getDepartmentMembers(token, id, { active_only: true })
  const members = mockMemberships.filter((m) => m.department_id === id && m.is_open)
  const manager = members.find((m) => m.is_manager)

  const ICON_MAP: Record<string, { bg: string; text: string; label: string }> = {
    DEV: { bg: 'bg-blue-100', text: 'text-blue-600', label: '</>' },
    DES: { bg: 'bg-purple-100', text: 'text-purple-600', label: '✦' },
    MKT: { bg: 'bg-green-100', text: 'text-green-600', label: '📢' },
    HR:  { bg: 'bg-orange-100', text: 'text-orange-600', label: '👥' },
    FIN: { bg: 'bg-teal-100', text: 'text-teal-600', label: '₹' },
  }
  const icon = ICON_MAP[dept.code] ?? {
    bg: 'bg-primary/10', text: 'text-primary', label: dept.code.slice(0, 2),
  }

  return (
    <div className="p-6 md:p-8 max-w-3xl">
      {/* Back */}
      <Link
        href="/employee/department"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back
      </Link>

      {/* Hero card */}
      <div className="bg-card border border-border rounded-2xl p-6 mb-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          {/* Icon + name */}
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-14 h-14 rounded-2xl ${icon.bg} shrink-0`}>
              <span className={`text-xl font-bold ${icon.text}`}>{icon.label}</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{dept.name}</h1>
              <p className="text-sm text-muted-foreground mt-0.5">{dept.description}</p>
            </div>
          </div>

          {/* Department head badge */}
          {manager && (
            <div className="border border-border rounded-xl p-3 shrink-0 bg-muted/30 text-right">
              <p className="text-xs font-semibold text-primary mb-2">Department Head</p>
              <div className="flex items-center gap-2">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${avatarColor(manager.user.first_name)} text-white text-xs font-bold`}>
                  {initials(manager.user.first_name, manager.user.last_name)}
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold text-foreground">
                    {manager.user.first_name} {manager.user.last_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{manager.user.role}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap items-center gap-4 mt-5 pt-5 border-t border-border">
          <div className="flex items-center gap-1.5 text-sm text-foreground">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
            <span className="font-semibold">{dept.active_member_count}</span>
            <span className="text-muted-foreground">Employees</span>
          </div>

          <div className="flex items-center gap-1.5 text-sm text-foreground">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            <span className="font-semibold">3</span>
            <span className="text-muted-foreground">Projects</span>
          </div>

          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            dept.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dept.is_active ? 'bg-green-500' : 'bg-red-400'}`} />
            {dept.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      {/* About */}
      <div className="bg-card border border-border rounded-2xl p-6 mb-5 shadow-sm">
        <h2 className="text-base font-bold text-foreground mb-2">About This Department</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {dept.description ||
            `The ${dept.name} department is responsible for building and maintaining our core products and services.`}
        </p>
      </div>

      {/* Team */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-foreground">Our Team</h2>
          <button className="text-xs font-semibold text-primary hover:underline transition-colors">
            View All →
          </button>
        </div>

        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet.</p>
        ) : (
          <div className="flex flex-wrap gap-5">
            {members.map((m) => (
              <div key={m.id} className="flex flex-col items-center gap-1.5 w-16">
                <div className={`flex items-center justify-center w-12 h-12 rounded-full ${avatarColor(m.user.first_name)} text-white text-sm font-bold`}>
                  {initials(m.user.first_name, m.user.last_name)}
                </div>
                <p className="text-xs font-medium text-foreground text-center leading-tight">
                  {m.user.first_name} {m.user.last_name}
                </p>
                <p className="text-[10px] text-muted-foreground text-center leading-tight">
                  {m.is_manager ? 'Manager' : m.user.role}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
