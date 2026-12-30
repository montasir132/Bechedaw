"use client";

/**
 * Profile settings page for every role. The client component loads
 * GET /getProfile itself (Bearer token via authedRequest) and saves through
 * PATCH /updateProfile — email and role stay read-only by design.
 */

import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import ProfileSettings from "@/components/dashboard/ProfileSettings";

export default function ProfilePage() {
  return (
    <>
      <DashboardPageHeader
        title="Profile Settings"
        description="Manage your personal information. Email, role and platform status are handled by the platform."
      />
      <ProfileSettings />
    </>
  );
}
