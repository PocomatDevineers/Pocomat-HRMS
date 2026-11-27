interface DailyReportHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  back?: React.ReactNode;
}

/**
 * Gradient banner shared by the admin and employee report pages.
 * Uses the same green palette as the rest of the HRMS modules.
 */
export function DailyReportHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
}: DailyReportHeaderProps) {
  return (
    <section className="relative mb-6 overflow-hidden rounded-2xl bg-linear-to-r from-primary via-emerald-600 to-emerald-500 p-5 shadow-md sm:p-7">
      <div className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute right-24 top-6 h-16 w-16 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-14 left-1/3 h-32 w-32 rounded-full bg-white/5" />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          {back && <div className="mb-1 [&_a]:text-white/80 [&_a]:hover:text-white">{back}</div>}
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
            {eyebrow}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/85">{description}</p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
