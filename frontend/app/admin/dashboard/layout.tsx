import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Dashboard | POCOMAT HRMS",
  description: "System-wide analytics and administrative overview",
};

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
