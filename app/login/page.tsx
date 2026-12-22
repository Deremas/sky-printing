"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { PasswordInput } from "@/components/password-input";

export default function LoginPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (status === "authenticated" && session?.user) router.replace("/dashboard");
  }, [router, session, status]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await signIn("credentials", { identifier, password, redirect: false });
    setLoading(false);
    if (!result?.ok) {
      setError("The username or password is incorrect.");
      return;
    }
    router.replace("/dashboard");
  }

  return (
    <main className="min-h-screen bg-paper flex items-center justify-center p-6">
      <form onSubmit={onSubmit} className="w-full max-w-md bg-white border border-line rounded-2xl p-8 shadow-sm">
        <p className="text-sm text-muted">Sky Printing</p>
        <h1 className="text-2xl font-semibold mt-1">Sign in</h1>
        <p className="text-sm text-muted mt-2">Use your staff username or phone number.</p>
        <label className="block mt-6 text-sm">Username or phone</label>
        <input className="mt-1 w-full border border-line rounded-lg px-3 py-2" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" />
        <label className="block mt-4 text-sm">Password</label>
        <PasswordInput className="mt-1 w-full border border-line rounded-lg px-3 py-2" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        {error ? <p className="text-sm text-red-700 mt-3">{error}</p> : null}
        <button disabled={loading} className="mt-6 w-full bg-zinc-800 text-white rounded-lg py-2.5 disabled:opacity-60">
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
