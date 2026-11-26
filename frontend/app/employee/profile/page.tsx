import ProfileClient from "@/app/profile/ProfileClient";
import { mockUserProfile } from "@/mocks/profileMockApi";

export default function EmployeeProfilePage() {
  // TODO: replace with getMyProfile(token) when auth is wired
  return <ProfileClient user={mockUserProfile} />;
}
