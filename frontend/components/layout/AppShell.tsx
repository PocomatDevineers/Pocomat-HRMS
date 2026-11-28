"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Users, ChevronRight } from "lucide-react";
import {
  getDepartments,
  getDepartmentHead,
} from "@/mocks/employeeMockApi";
import type { Department } from "@/types/employee";

// Each department gets a colour for its icon background
// We cycle through these based on index
const DEPT_COLORS = [
  "bg-blue-100 text-blue-600",
  "bg-purple-100 text-purple-600",
  "bg-orange-100 text-orange-600",
  "bg-green-100 text-green-600",
  "bg-pink-100 text-pink-600",
  "bg-yellow-100 text-yellow-600",
];

export default function EmployeeDepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Fetch departments when page loads
  useEffect(() => {
    getDepartments().then((data) => {
      setDepartments(data);
      setLoading(false);
    });
  }, []);

  // Filter departments based on search input
  const filtered = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.description.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        Loading departments...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4">

      {/* Page heading */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Departments</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Explore different departments in our organization
        </p>
      </div>

      {/* Search bar */}
      <div className="relative mb-6 max-w-sm">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          placeholder="Search departments..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Department cards grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          No departments found.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((dept, index) => {
            const head = getDepartmentHead(dept.id);
            const colorClass = DEPT_COLORS[index % DEPT_COLORS.length];

            return (
              <DepartmentCard
                key={dept.id}
                dept={dept}
                headName={
                  head?.profile
                    ? `${head.profile.first_name} ${head.profile.last_name}`
                    : "No Head Assigned"
                }
                colorClass={colorClass}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Department Card Component ────────────────────────────────────────────────

function DepartmentCard({
  dept,
  headName,
  colorClass,
}: {
  dept: Department;
  headName: string;
  colorClass: string;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 hover:shadow-md transition-shadow">

      {/* Top: icon + name + description */}
      <div className="flex items-start gap-3">
        {/* Coloured icon circle showing department code */}
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${colorClass}`}
        >
          {dept.code.slice(0, 2)}
        </div>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{dept.name}</h2>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
            {dept.description}
          </p>
        </div>
      </div>

      {/* Middle: Head name + employee count */}
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          Head:{" "}
          <span className="font-medium text-foreground">{headName}</span>
        </p>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Users size={12} />
          <span>{dept.active_member_count} Employees</span>
        </div>
      </div>

      {/* Bottom: View Details button */}
      <Link
        href={`/employee/departments/${dept.id}`}
        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline mt-auto"
      >
        View Details
        <ChevronRight size={14} />
      </Link>
    </div>
  );
}
