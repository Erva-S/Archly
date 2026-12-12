import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AuthLayout, Field, inputClass } from "@/components/auth/AuthLayout";
import { ErrorState, SetupNotice } from "@/components/app/States";

export default function SignUp() {
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(email.trim(), password, name.trim());
      if (needsConfirmation) {
        setConfirmSent(true);
      } else {
        navigate("/app", { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Start seeing the structure."
      subtitle="Create an account and connect your first repository."
      footer={
        <p className="type-body !text-[13px]">
          Already have an account?{" "}
          <Link to="/signin" className="font-medium text-ink underline underline-offset-2">
            Sign in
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
      ) : confirmSent ? (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef3ef]">
            <Check size={16} className="text-sage" />
          </span>
          <p className="font-display text-[15px] font-semibold text-ink">
            Check your inbox
          </p>
          <p className="type-body !text-[13px]">
            We sent a confirmation link to <strong className="text-ink">{email}</strong>.
            Follow it to finish creating your account.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Name" hint="Optional — used in your workspace.">
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Ada Lovelace"
            />
          </Field>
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
          <Field label="Password" hint="At least 8 characters.">
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
            />
          </Field>

          {error && <ErrorState title="Sign up failed" message={error} />}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-btn bg-ink font-sans text-[13px] font-medium text-surface transition-colors hover:bg-[#413647] disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            Create account
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
