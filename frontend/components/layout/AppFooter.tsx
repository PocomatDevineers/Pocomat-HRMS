import { ContributorsList } from "@/components/shared/ContributorsList";

export function AppFooter() {
  return (
    <footer className="mt-auto border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center text-xs text-muted-foreground md:px-6">
      <ContributorsList />
    </footer>
  );
}