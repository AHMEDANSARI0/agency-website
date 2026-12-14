import React from "react";
import { AccessDeniedCard } from "@/components/admin/AccessDeniedCard";
import { BrandManagerClient } from "@/features/admin/BrandManagerClient";
import { requireAdminPageAuth } from "@/lib/auth/server";
import { db } from "@/lib/database";

/** Phase 35: Logo & brand is an Admin sidebar page (it used to open tab=brand in the editor). */
export default async function AdminBrandPage() {
  const { user, allowed } = await requireAdminPageAuth("brand:manage");
  if (!allowed) {
    return <AccessDeniedCard role={user.role} moduleName="Logo & brand" />;
  }
  const brand = await db.getBrandAssetsDraft();

  return (
    <div className="space-y-6">
      <div>
        <p className="t-eyebrow text-primary">Online store</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-ink-heading">Logo &amp; brand</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Logos, favicon, social share card and brand assets used across the whole site.
        </p>
      </div>
      <BrandManagerClient initialBrand={brand} />
    </div>
  );
}
