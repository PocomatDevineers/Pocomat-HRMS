"use client"

export default function DailyReportsHero({ onNewReport }: { onNewReport: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-emerald-600 to-emerald-500 px-6 py-6 shadow-md">
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 400 80" preserveAspectRatio="none" fill="white">
          <path d="M0 80 L80 20 L160 50 L240 10 L320 40 L400 0 L400 80 Z" opacity="0.3" />
          <path d="M0 80 L60 40 L120 60 L200 20 L280 50 L360 15 L400 30 L400 80 Z" opacity="0.2" />
        </svg>
      </div>
      <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-white/10 pointer-events-none" />
      <div className="absolute top-6 right-32 w-12 h-12 rounded-full bg-white/10 pointer-events-none" />

      <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm shrink-0">
            <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
              <path d="M9 12h6M9 16h4" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white leading-tight">Daily Reports</h1>
            <p className="text-sm text-white/80 mt-1">Track and manage your daily work activities, keep your progress. Stay productive!</p>
          </div>
        </div>

        <div className="shrink-0">
          <button
            onClick={onNewReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-primary text-sm font-bold rounded-xl hover:bg-white/90 transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M12 5v14M5 12h14" /></svg>
            New Report
          </button>
        </div>
      </div>
    </div>
  )
}
