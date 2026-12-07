import { redirect } from "next/navigation";

interface AdminCmsRedirectProps {
  searchParams?: Promise<{ tab?: string }>;
}

export default async function AdminCmsRedirect({ searchParams }: AdminCmsRedirectProps) {
  const tab = (await searchParams)?.tab;
  const type = tab && /^[a-z_]{2,20}$/.test(tab) ? `&type=${tab}` : "";
  redirect(`/admin/storefront?tab=content${type}`);
}
