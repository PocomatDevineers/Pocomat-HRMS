import ProfileClient from "./ProfileClient";
import { mockUserProfile } from "@/mocks/profileMockApi";

export default function ProfilePage() {
  // TODO: replace mockUserProfile with getMyProfile(token) when auth is wired
  return <ProfileClient user={mockUserProfile} />;
}
