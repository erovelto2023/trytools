import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import LoginForm from "./LoginForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(next?.startsWith("/") ? next : "/dashboard");

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to reach your saved tools and dashboard."
      footer={
        <>
          New to TryTools?{" "}
          <Link href="/register" className="font-semibold text-brand-600 hover:underline">
            Create a free account
          </Link>
        </>
      }
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
