import React from "react";
import type { Metadata } from "next";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { PositioningPackClient } from "@/features/admin/positioning/PositioningPackClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Positioning pack | Montolab Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPositioningPackPage() {
  await requireAdminPageAuth("content:edit_any");
  return <PositioningPackClient />;
}
