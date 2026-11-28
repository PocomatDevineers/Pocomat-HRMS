import AppShell from "@/components/layout/AppShell";

export default function Home() {
  return (
    <AppShell role="employee" userName="Muna Gurung" userInitial="M">
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <p>AppShell is working ✓</p>
      </div>
    </AppShell>
  );
}