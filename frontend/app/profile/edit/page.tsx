import EditProfileClient from "./EditProfileClient";
import { mockUserProfile, mockAdminProfile } from "@/mocks/profileMockApi";

// TODO: replace with real session role from your auth layer.
// Must match SESSION_ROLE in app/profile/layout.tsx and app/profile/page.tsx.
const SESSION_ROLE: "admin" | "employee" = "admin" as "admin" | "employee";

export default function EditProfilePage() {
  const user = SESSION_ROLE === "admin" ? mockAdminProfile : mockUserProfile;
  return <EditProfileClient user={user} />;
}
