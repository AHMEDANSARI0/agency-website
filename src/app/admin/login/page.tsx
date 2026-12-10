import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { LoginForm } from "@/features/admin/LoginForm";
import { ThemeToggle } from "@/features/themes/ThemeToggle";
import { getCurrentAdminUser } from "@/lib/auth/server";
import { db } from "@/lib/database";
import { isProductionEnvironment } from "@/lib/env";

export default async function AdminLoginPage() {
  const existingUser = await getCurrentAdminUser();
  if (existingUser) {
    if (existingUser.mustChangePassword) {
      redirect("/admin/account?forcePasswordChange=1");
    }
    redirect("/admin");
  }

  const [userCount, brand, settings, users] = await Promise.all([
    db.countUsers(),
    db.getBrandAssets(),
    db.getSiteSettings(),
    isProductionEnvironment() ? Promise.resolve([]) : db.listUsers(),
  ]);

  if (userCount === 0) {
    redirect("/admin/setup");
  }

  // Security (Phase 26.1): the local-dev sign-in hint is only for `next dev`.
  // A production build (NODE_ENV=production) never sends an email/password
  // hint to the browser — not even with MONTOLAB_ALLOW_LOCAL_DEV_DB=true.
  const devHintAllowed = !isProductionEnvironment() && process.env.NODE_ENV !== "production";
  const localDevAdmin = devHintAllowed
    ? users.find((u) => u.isActive && u.role === "SUPER_ADMIN") ?? users[0]
    : undefined;
  const localDevEmail = localDevAdmin?.email;
  const localDevDefaultPass =
    localDevEmail === "admin@montolab.local" &&
    !localDevAdmin?.passwordChangedAt
      ? "ChangeMe_StrongPass_2026!"
      : undefined;

  return (
    <div className="bg-tech-grid-subtle flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {settings.companyName}</span>
        </Link>
        <ThemeToggle />
      </div>

      <main className="mx-auto my-auto w-full max-w-md py-10">
        <div className="rounded-card border border-[var(--mt-border-card)] bg-surface-card p-6 shadow-elevated sm:p-8">
          <div className="mb-6 space-y-2">
            <BrandMark brand={brand} href="/" />
            <h1 className="pt-2 text-2xl font-bold tracking-tight text-ink-heading">
              Admin sign in
            </h1>
            <p className="text-sm text-ink-muted">
              Sign in to manage your workspace.
            </p>
          </div>

          <LoginForm
            localDevEmail={localDevEmail}
            localDevDefaultPassword={localDevDefaultPass}
          />
        </div>
      </main>
    </div>
  );
}
