import { redirect } from "next/navigation";
import { adminContentHrefForLegacyTab } from "@/lib/admin/content-routes";

interface AdminCmsRedirectProps {
  searchParams?: Promise<{ tab?: string; type?: string }>;
}

/** Old Content Studio URL (`/admin/cms?tab=blog`) → `/admin/content/blog`. */
export default async function AdminCmsRedirect({ searchParams }: AdminCmsRedirectProps) {
  const params = await searchParams;
  redirect(adminContentHrefForLegacyTab(params?.tab ?? params?.type));
}
