import Link from "next/link";
import { ArrowRight, ClipboardList, ShieldCheck, UserRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const cards = [
  {
    href: "/employee/daily-reports",
    eyebrow: "Employee",
    title: "My daily reports",
    description: "Write today's update, save drafts and track every review decision.",
    icon: UserRound,
    tone: "bg-primary/10 text-primary",
  },
  {
    href: "/admin/daily-reports",
    eyebrow: "Admin & managers",
    title: "Team reports",
    description: "Review submitted updates, approve work or request changes.",
    icon: ShieldCheck,
    tone: "bg-amber-100 text-amber-700",
  },
];

export default function DailyReportsIndexPage() {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      <section className="relative mb-7 overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-emerald-600 to-emerald-500 p-6 shadow-md sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
            Daily Reports
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Choose your workspace
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/85">
            Daily reports record what the team worked on each day and keep review decisions in one
            place.
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="group">
            <Card className="h-full border-border/80 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${card.tone}`}>
                  <card.icon className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {card.eyebrow}
                  </p>
                  <h2 className="font-heading text-lg font-bold text-foreground">{card.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{card.description}</p>
                </div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Open workspace
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <ClipboardList className="h-4 w-4" />
        Reports are unique per person and date. A submitted report can be reviewed once, then sent
        back for changes if needed.
      </p>
    </div>
  );
}
