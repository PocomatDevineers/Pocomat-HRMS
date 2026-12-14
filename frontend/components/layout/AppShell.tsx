"use client";

import { AppFooter } from "@/components/layout/AppFooter";
import { BrandContact, BrandLogo } from "@/components/layout/BrandBar";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { Bell, LogOut, Menu } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { clearAuth, isMockMode } from "@/lib/auth";
import type { NavItem } from "@/lib/navigation";
import { getRefreshToken } from "@/lib/session";
import { cn } from "@/lib/utils";
import { authService } from "@/services/authService";
import type { SessionUser } from "@/types/auth";
import { NoticeTicker } from "@/components/notices/NoticeTicker";
import { useActiveNotices } from "@/hooks/useActiveNotices";

const ROLE_LABEL = {
  admin: "Administrator",
  employee: "Employee",
  intern: "Intern",
  student: "Student",
} as const;

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(href + "/");

const ROW = "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors";
const IDLE =
  "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const ON = "bg-sidebar-primary text-sidebar-primary-foreground";

function SidebarNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
      {items.map((item) => {
        const Icon = item.icon;
        const key = `${item.label}-${item.href}`;

        if (item.disabled) {
          return (
            <span
              key={key}
              title="Owned by another module"
              className={cn(ROW, "cursor-not-allowed text-sidebar-foreground/40")}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </span>
          );
        }

        if (!item.children) {
          return (
            <Link
              key={key}
              href={item.href}
              onClick={onNavigate}
              className={cn(ROW, isActive(pathname, item.href) ? ON : IDLE)}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        }

        const open = isActive(pathname, item.href);
        const activeChild = item.children
          .filter((c) => isActive(pathname, c.href))
          .sort((a, b) => b.href.length - a.href.length)[0]?.href;

        return (
          <div key={key}>
            <Link href={item.href} onClick={onNavigate} className={cn(ROW, open ? ON : IDLE)}>
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
            {open && (
              <div className="ml-5 mt-1 space-y-1 border-l border-sidebar-border pl-3">
                {item.children.map((c) => (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={onNavigate}
                    className={cn(
                      "block rounded-md px-3 py-1.5 text-sm transition-colors",
                      activeChild === c.href
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60",
                    )}
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  items,
  user,
  onNavigate,
  onLogout,
}: {
  items: NavItem[];
  user: SessionUser;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const initials =
    user.fullName
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <Image
          src="/Pocomat Devineers Logo.jpg"
          alt="Pocomat Devineers"
          width={40}
          height={40}
          priority
          className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-sm"
        />
        <div className="text-sm font-semibold leading-tight">
          POCOMAT
          <br />
          HRMS
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 px-4 pb-4 pt-2 text-center">
        <Avatar className="h-14 w-14 border-2 border-sidebar-primary/60">
          <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="text-sm font-medium text-sidebar-accent-foreground">{user.fullName}</div>
        <div className="text-xs text-sidebar-foreground/70">{ROLE_LABEL[user.role]}</div>
      </div>

      <Suspense fallback={<div className="flex-1" />}>
        <SidebarNav items={items} onNavigate={onNavigate} />
      </Suspense>

      <div className="border-t border-sidebar-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined") {
              // Clear any stored tokens or session data
              localStorage.removeItem("pocomat_auth");
              localStorage.removeItem("token");
              // Redirect to home/login page
              window.location.href = "/";
            }
          }}
          className={cn(ROW, IDLE, "w-full")}
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );
}

export function AppShell({
  items,
  user,
  children,
}: {
  items: NavItem[];
  user: SessionUser;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { notices: activeNotices } = useActiveNotices();

  async function handleLogout() {
    if (!isMockMode()) {
      const refresh = getRefreshToken();
      if (refresh) {
        try {
          await authService.logout(refresh);
        } catch {
          /* best effort */
        }
      }
    }
    clearAuth();
    setOpen(false);
    router.replace("/login");
  }

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarContent items={items} user={user} onLogout={handleLogout} />
      </aside>

      {/* Content column: flex so the footer stays at the bottom of short pages */}
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 bg-primary px-4 pt-[env(safe-area-inset-top)] text-primary-foreground shadow-sm lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground lg:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent side="left" className="w-72 max-w-[85vw] border-0 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent
                items={items}
                user={user}
                onNavigate={() => setOpen(false)}
                onLogout={handleLogout}
              />
            </SheetContent>
          </Sheet>

          <BrandLogo />

          <div className="ml-auto flex items-center gap-1">
            <BrandContact className="hidden md:flex" />
            <Button
              variant="ghost"
              size="icon"
              className="size-11 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
            </Button>
          </div>
        </header>
        <NoticeTicker notices={activeNotices} />
        

        {/* flex-1 pushes the footer down; your original spacing is kept */}
        <main className="w-full min-w-0 flex-1 space-y-6 px-6 py-8 md:px-8 lg:px-10">
          {children}
        </main>

        <AppFooter />
      </div>
    </div>
  );
}