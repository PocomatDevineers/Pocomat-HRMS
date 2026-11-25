import Link from 'next/link'
import type { Department } from '@/types/department'

// Icon config per department code — matches backend `code` field
const DEPT_ICON: Record<string, { icon: React.ReactNode }> = {
  DEV: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  UIUX: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </svg>
    ),
  },
  SEO: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
      </svg>
    ),
  },
  CONTENT: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4M7 8h10M7 12h6" />
      </svg>
    ),
  },
  HR: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
      </svg>
    ),
  },
  FIN: {
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
      </svg>
    ),
  },
}

function getIcon(code: string): React.ReactNode {
  return (
    DEPT_ICON[code]?.icon ?? (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4l3 3" />
      </svg>
    )
  )
}

interface Props {
  department: Department
  role?: 'employee' | 'admin'
}

export default function DepartmentCard({ department, role = 'employee' }: Props) {
  const href =
    role === 'admin'
      ? `/admin/department/${department.id}`
      : `/employee/department/${department.id}`

  return (
    <div className="group relative bg-card border border-border rounded-2xl overflow-hidden hover:shadow-md transition-all duration-200 flex flex-col min-h-[140px]">
      {/* Left green accent bar */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l-2xl" />

      <div className="pl-5 pr-4 pt-4 pb-5 flex flex-col gap-3 flex-1">
        {/* Top row: icon + arrow button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {/* Icon */}
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-secondary text-primary shrink-0">
              {getIcon(department.code)}
            </div>
            {/* Name + description */}
            <div>
              <h3 className="font-bold text-foreground text-sm leading-tight">
                {department.name}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">
                {department.description || 'No description available.'}
              </p>
            </div>
          </div>

          {/* Arrow button */}
          <Link
            href={href}
            className="flex items-center justify-center w-7 h-7 rounded-full bg-secondary text-primary hover:bg-primary hover:text-primary-foreground transition-colors shrink-0 mt-0.5"
            aria-label={`View ${department.name}`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
        </div>

        {/* Divider */}
        <div className="h-px bg-border" />

        {/* Bottom row: employee count + View Details */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
            <span>{department.active_member_count} Employees</span>
          </div>

          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline transition-colors"
          >
            View Details
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  )
}
