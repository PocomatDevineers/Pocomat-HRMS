import ProfileClient from "@/app/profile/ProfileClient";
import { mockAdminProfile } from "@/mocks/profileMockApi";

export default function AdminProfilePage() {
  // TODO: replace with getMyProfile(token) when auth is wired
  return <ProfileClient user={mockAdminProfile} />;
}
