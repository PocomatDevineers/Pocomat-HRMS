import type { Department } from '@/types/department'

interface Props {
  departments: Department[]
}

export default function DepartmentStatsCards({ departments }: Props) {
  const total = departments.length
  const totalEmployees = departments.reduce((s, d) => s + d.active_member_count, 0)
  const active = departments.filter((d) => d.is_active).length
  const heads = departments.length // one head per dept

  const stats = [
    {
      label: 'Total Departments',
      value: total,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
        </svg>
      ),
      bg: 'bg-blue-50',
      color: 'text-blue-600',
    },
    {
      label: 'Total Employees',
      value: totalEmployees,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="9" cy="7" r="4" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <path d="M19 11a3 3 0 100-6M22 20c0-2.2-1.3-4.1-3-5" />
        </svg>
      ),
      bg: 'bg-green-50',
      color: 'text-green-600',
    },
    {
      label: 'Active Departments',
      value: active,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M20 6L9 17l-5-5" />
        </svg>
      ),
      bg: 'bg-teal-50',
      color: 'text-teal-600',
    },
    {
      label: 'Department Heads',
      value: heads,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
      ),
      bg: 'bg-orange-50',
      color: 'text-orange-500',
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {stats.map((s) => (
        <div
          key={s.label}
          className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3"
        >
          <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${s.bg} ${s.color}`}>
            {s.icon}
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{s.value}</p>
            <p className="text-xs text-muted-foreground leading-tight">{s.label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
