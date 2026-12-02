import DepartmentListClient from './DepartmentListClient'

export default function EmployeeDepartmentsPage() {
  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl">

      {/* Header section */}
      <div className="relative mb-8">
        {/* Decorative illustration — hidden on mobile, shown md+ */}
        <div className="absolute right-0 top-0 hidden md:block pointer-events-none" aria-hidden>
          <svg width="180" height="110" viewBox="0 0 180 110" fill="none">
            <rect x="60" y="10" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.7" />
            <rect x="92" y="10" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.5" />
            <rect x="124" y="10" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.4" />
            <rect x="60" y="42" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.5" />
            <rect x="92" y="42" width="28" height="28" rx="4" fill="#34B27B" fillOpacity="0.3" />
            <rect x="124" y="42" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.3" />
            <rect x="60" y="74" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.3" />
            <rect x="92" y="74" width="28" height="28" rx="4" fill="#BBF1D2" fillOpacity="0.2" />
            <circle cx="30" cy="80" r="22" fill="#BBF1D2" fillOpacity="0.6" />
            <circle cx="155" cy="90" r="18" fill="#34B27B" fillOpacity="0.25" />
            <circle cx="10" cy="55" r="10" fill="#BBF1D2" fillOpacity="0.4" />
          </svg>
        </div>

        {/* Content — padded right on md+ to avoid SVG overlap */}
        <div className="md:pr-48">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary border border-primary/20 text-xs font-semibold text-primary mb-3">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
            Organization Structure
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">Departments</h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Explore different departments in our organization
          </p>
        </div>
      </div>

      <DepartmentListClient />
    </div>
  )
}
