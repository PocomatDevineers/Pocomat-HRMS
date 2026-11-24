"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    Clock,
    CalendarDays,
    BarChart2,
    Building2,
    FolderKanban,
    User,
    Users,
    Settings,
    LogOut,
    Bell,
} from "lucide-react"

const employeeNav = [
    {label: "Dashboard", icon: LayoutDashboard, href: "/employee/dashboard"},
    {label: "Attendance", icon: Clock, href: "/employee/attendance"},
    {label: "Leave Management", icon: CalendarDays, href:"/employee/leave"},
    {label: "Daily Reports", icon: BarChart2, href: "/employee/reports"},
    {label: "Departments", icon: Building2, href:"/employee/departments"},
    {label: "My Projects", icon: FolderKanban, href: "/empoyee/projects"},
    {label: "My Profile", icon: User, href:"/employee/profile"},
];

const adminNav = [
  { label: "Dashboard",    icon: LayoutDashboard, href: "/admin/dashboard" },
  { label: "Departments",  icon: Building2,       href: "/admin/departments" },
  { label: "Users",        icon: Users,           href: "/admin/users" },
  { label: "Projects",     icon: FolderKanban,    href: "/admin/projects" },
  { label: "Reports",      icon: BarChart2,       href: "/admin/reports" },
  { label: "Settings",     icon: Settings,        href: "/admin/settings" },
];

type Role = "employee" | "admin";
type AppShellProps = {
    children: React.ReactNode;
    role?: Role;
    userName?: string;
    userRole?: string;
    userInitial?: string;
}

function Sidebar({ role, userName, userRole, userInitial }: Omit<AppShellProps, "children">) {
  const pathname = usePathname();
  const navItems = role === "admin" ? adminNav : employeeNav;

  return (
    <aside className="w-56 h-screen bg-card border-r border-border flex flex-col shrink-0">

      {/* Logo */}
      <div className="px-5 py-5 border-b border-border">
        <div className="flex items-center gap-2">
         
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
            {userInitial ?? "P"}
          </div>
          <div>
            <p className="text-sm font-bold text-foreground leading-tight">Pocomat</p>
            <p className="text-[10px] text-muted-foreground leading-tight">HRMS</p>
          </div>
        </div>

        {/* User info below logo */}
        <div className="mt-3">
          <p className="text-sm font-semibold text-foreground">{userName ?? "Employee"}</p>
          <p className="text-xs text-muted-foreground capitalize">
            {role === "admin" ? "Administrator" : "Employee"} ▾
          </p>
        </div>
      </div>


      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map(({ label, icon: Icon, href }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");

          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                  ? "bg-primary text-primary-foreground"       
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}
      </nav>


      <div className="px-3 py-4 border-t border-border">
        <button className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors">
          <LogOut size={16} />
          Logout
        </button>
      </div>

    </aside>
  );
}


function TopBar() {
  return (
    <header className="h-14 bg-card border-b border-border flex items-center justify-end px-6 shrink-0">
   
      <div className="relative cursor-pointer">
        <Bell size={18} className="text-muted-foreground" />
        <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
      </div>
    </header>
  );
}


export default function AppShell({
  children,
  role = "employee",
  userName,
  userRole,
  userInitial,
}: AppShellProps) {
  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar
        role={role}
        userName={userName}
        userRole={userRole}
        userInitial={userInitial}
      />

     
      <div className="flex flex-col flex-1 overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );

    
}