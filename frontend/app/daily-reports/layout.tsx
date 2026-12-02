import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Daily Reports - POCOMAT HRMS",
  description: "Manage and review employee daily reports",
};

export default function DailyReportsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
