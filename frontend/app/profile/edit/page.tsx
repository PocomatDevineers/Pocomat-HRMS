import EditProfileClient from "./EditProfileClient";
import { mockUserProfile } from "@/mocks/profileMockApi";

export default function EditProfilePage() {
  // TODO: replace with getMyProfile(token) when auth is wired
  return <EditProfileClient user={mockUserProfile} />;
}
