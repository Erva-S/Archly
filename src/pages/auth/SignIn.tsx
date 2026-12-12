import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AuthLayout, Field, inputClass } from "@/components/auth/AuthLayout";
import { ErrorState, SetupNotice } from "@/components/app/States";

export default function SignIn() {
  const { signIn, configured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back."
      subtitle="Sign in to pick up where your codebase left off."
      footer={
        <p className="type-body !text-[13px]">
          New to Archly?{" "}
          <Link to="/signup" className="font-medium text-ink underline underline-offset-2">
            Create an account
          </Link>
        </p>
      }
    >
      {!configured ? (
        <SetupNotice title="Supabase isn’t configured yet">
          Add <code className="font-mono text-[12px]">VITE_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-[12px]">VITE_SUPABASE_ANON_KEY</code> to your{" "}
          <code className="font-mono text-[12px]">.env</code> file, then restart the dev
          server. See <code className="font-mono text-[12px]">.env.example</code>.
        </SetupNotice>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Email">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
            />
          </Field>

          {error && <ErrorState title="Sign in failed" message={error} />}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-btn bg-ink font-sans text-[13px] font-medium text-surface transition-colors hover:bg-[#413647] disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            Sign in
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
