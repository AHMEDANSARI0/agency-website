import { redirect } from "next/navigation";
import { legacyAdminRedirectPath } from "@/lib/admin/legacy-routes";

interface StorefrontPageProps {
  searchParams?: Promise<{ tab?: string; type?: string }>;
}

/**
 * Old Storefront Studio links (`/admin/storefront?tab=…`). Phase 35: each area
 * is its own Admin page now — same mapping as the middleware fast path.
 */
export default async function StorefrontPage({ searchParams }: StorefrontPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params?.tab) query.set("tab", params.tab);
  if (params?.type) query.set("type", params.type);
  redirect(legacyAdminRedirectPath("/admin/storefront", query) ?? "/admin/editor");
}
