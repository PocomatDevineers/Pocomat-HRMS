import Link from 'next/link'
import type { Department } from '@/types/department'

const ICON_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  DEV: { bg: 'bg-blue-100', text: 'text-blue-600', label: '</>' },
  DES: { bg: 'bg-purple-100', text: 'text-purple-600', label: '✦' },
  MKT: { bg: 'bg-green-100', text: 'text-green-600', label: '📢' },
  HR:  { bg: 'bg-orange-100', text: 'text-orange-600', label: '👥' },
  FIN: { bg: 'bg-teal-100', text: 'text-teal-600', label: '₹' },
}

function getIcon(code: string) {
  return ICON_STYLES[code] ?? { bg: 'bg-primary/10', text: 'text-primary', label: code.slice(0, 2) }
}

interface Props {
  department: Department
  /** 'employee' renders a View Details link to /employee/department/:id
   *  'admin' renders a View Details link to /admin/department/:id */
  role?: 'employee' | 'admin'
}

export default function DepartmentCard({ department, role = 'employee' }: Props) {
  const icon = getIcon(department.code)
  const href =
    role === 'admin'
      ? `/admin/department/${department.id}`
      : `/employee/department/${department.id}`

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${icon.bg} shrink-0`}>
          <span className={`text-sm font-bold ${icon.text}`}>{icon.label}</span>
        </div>
        <div>
          <h3 className="font-semibold text-foreground text-sm">{department.name}</h3>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
            {department.description || '—'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
        </svg>
        <span>{department.active_member_count} Employees</span>
      </div>

      <Link
        href={href}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
      >
        View Details
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
      </Link>
    </div>
  )
}
