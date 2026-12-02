import { redirect } from "next/navigation";

export default function ProfilePage() {
  // TODO: read role from real session/JWT and redirect to the correct profile.
  // For now, default to employee. Change to "/admin/profile" for admin testing.
  redirect("/employee/profile");
}
