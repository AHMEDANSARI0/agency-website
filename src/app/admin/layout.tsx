import React from "react";
import type { Metadata } from "next";
import { AdminLightMode } from "@/components/admin/AdminLightMode";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin Console — Montolab",
    template: "%s | Montolab Admin",
  },
  description: "Restricted Montolab administration, CRM, and CMS workspace.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="admin-console min-h-screen bg-canvas text-ink-body" data-admin-theme="light">
      <AdminLightMode />
      {children}
    </div>
  );
}
