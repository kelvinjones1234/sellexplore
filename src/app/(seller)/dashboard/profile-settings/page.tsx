import type { Metadata } from "next";
import { getProfileAction } from "@/src/actions/profile.actions";
import ProfileSettingsPage from "./components/profile-settings-page";

export const metadata: Metadata = {
  title: "Profile",
};

export default async function ProfilePage() {
  const res = await getProfileAction();

  return (
    <ProfileSettingsPage
      initialProfile={res.success ? (res.profile ?? null) : null}
      initialError={
        res.success ? null : (res.error ?? "Failed to load profile.")
      }
    />
  );
}
