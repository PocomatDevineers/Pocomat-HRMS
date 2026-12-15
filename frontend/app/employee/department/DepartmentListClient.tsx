"use client";

import { useEffect, useState } from "react";
import DepartmentCard from "@/components/department/DepartmentCard";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage } from "@/lib/errorHelpers";
import { departmentService } from "@/services/departmentService";
import type { Department } from "@/types/department";

type Filter = "all" | "active" | "inactive";

export default function DepartmentListClient() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [filterOpen, setFilterOpen] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await departmentService.getDepartments({ page_size: 100 });
      setDepartments(res.results);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const q = query.trim().toLowerCase();

  const filtered = departments.filter((d) => {
    const matchStatus =
      filter === "all" ||
      (filter === "active" && d.is_active) ||
      (filter === "inactive" && !d.is_active);

    if (!matchStatus) return false;
    if (!q) return true;

    return (
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q)
    );
  });

  const filterLabel: Record<Filter, string> = {
    all: "All Departments",
    active: "Active",
    inactive: "Inactive",
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading departments...</div>;
  }

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <>
      <div className="mb-7 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <svg
            className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Search departments..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground placeholder-muted-foreground shadow-sm transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div className="relative">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-secondary/50"
          >
            <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
            </svg>
            {filterLabel[filter]}
            <svg
              className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
                filterOpen ? "rotate-180" : ""
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {filterOpen ? (
            <div className="absolute right-0 top-full z-10 mt-1 w-44 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              {(["all", "active", "inactive"] as Filter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    setFilter(f);
                    setFilterOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-sm transition-colors ${
                    filter === f
                      ? "bg-secondary font-semibold text-primary"
                      : "text-foreground hover:bg-secondary/50"
                  }`}
                >
                  {filterLabel[f]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
          <p className="text-sm">No departments match your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((dept) => (
            <DepartmentCard key={dept.id} department={dept} role="employee" />
          ))}
        </div>
      )}
    </>
  );
}
