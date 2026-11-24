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

export default async function AdminDepartmentDetailPage(
  props: PageProps<'/admin/department/[id]'>,
) {
  const { id } = await props.params
  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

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
        href="/admin/department"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Departments
      </Link>

      {/* Hero */}
      <div className="bg-card border border-border rounded-2xl p-6 mb-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-14 h-14 rounded-2xl ${icon.bg} shrink-0`}>
              <span className={`text-xl font-bold ${icon.text}`}>{icon.label}</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{dept.name}</h1>
              <p className="text-sm text-muted-foreground mt-0.5">{dept.description}</p>
            </div>
          </div>

          {/* Head badge */}
          {manager && (
            <div className="border border-border rounded-xl p-3 shrink-0 bg-muted/30">
              <p className="text-xs font-semibold text-primary mb-2">Department Head</p>
              <div className="flex items-center gap-2">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${avatarColor(manager.user.first_name)} text-white text-xs font-bold`}>
                  {initials(manager.user.first_name, manager.user.last_name)}
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {manager.user.first_name} {manager.user.last_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{manager.user.employee_id}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex flex-wrap items-center gap-4 mt-5 pt-5 border-t border-border">
          <div className="flex items-center gap-1.5 text-sm">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
            <span className="font-semibold text-foreground">{dept.active_member_count}</span>
            <span className="text-muted-foreground">Employees</span>
          </div>
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            dept.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${dept.is_active ? 'bg-green-500' : 'bg-red-400'}`} />
            {dept.is_active ? 'Active' : 'Inactive'}
          </span>
          <div className="ml-auto flex gap-2">
            <Link
              href={`/admin/department/edit/${dept.id}`}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors"
            >
              Edit
            </Link>
          </div>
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

      {/* Members */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-foreground">Team Members</h2>
          <Link
            href={`/admin/department/${dept.id}/members`}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Manage →
          </Link>
        </div>

        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active members.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  <th className="text-left px-4 py-2.5">Member</th>
                  <th className="text-left px-4 py-2.5">Employee ID</th>
                  <th className="text-left px-4 py-2.5">Role</th>
                  <th className="text-left px-4 py-2.5">Since</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className={`flex items-center justify-center w-7 h-7 rounded-full ${avatarColor(m.user.first_name)} text-white text-xs font-bold`}>
                          {initials(m.user.first_name, m.user.last_name)}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {m.user.first_name} {m.user.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">{m.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{m.user.employee_id}</td>
                    <td className="px-4 py-3">
                      {m.is_manager ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                          Manager
                        </span>
                      ) : (
                        <span className="text-muted-foreground capitalize">{m.user.role}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{m.start_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
