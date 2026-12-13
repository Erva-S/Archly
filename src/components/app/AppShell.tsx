import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Plus } from "lucide-react";
import { clsx } from "@/lib/clsx";
import { useAuth } from "@/lib/auth";
import { ArchlyMark } from "@/components/Doodles";

export default function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const email = user?.email ?? "";
  const initial = (user?.user_metadata?.full_name as string | undefined)?.[0] ?? email[0] ?? "A";

  async function handleSignOut() {
    await signOut();
    navigate("/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-[64px] w-full max-w-[1360px] items-center gap-6 px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Archly landing page">
            <ArchlyMark className="h-[20px] w-[19px] text-rose" />
            <span className="font-display text-[20px] font-semibold tracking-[-0.04em] text-ink">
              archly
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="App">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                clsx(
                  "rounded-chip px-3 py-1.5 font-sans text-[14.5px] transition-colors",
                  isActive ? "bg-blush font-medium text-ink" : "text-muted hover:text-ink",
                )
              }
            >
              Repositories
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <Link
              to="/app/import"
              className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-ink px-3.5 font-sans text-[14px] font-medium text-surface transition-colors hover:bg-rose"
            >
              <Plus size={14} strokeWidth={2} />
              Connect repo
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-2.5 transition-colors hover:border-[#d8d1d5]"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blush font-sans text-[11px] font-semibold uppercase text-[#a5677c]">
                  {initial}
                </span>
                <ChevronDown size={13} className="text-muted" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className="absolute right-0 top-11 z-20 w-[236px] overflow-hidden rounded-card border border-line bg-surface shadow-float"
                    role="menu"
                  >
                    <div className="border-b border-line px-3.5 py-3">
                      <p className="truncate font-sans text-[13.5px] font-medium text-ink">
                        {email || "Signed in"}
                      </p>
                      <p className="mt-0.5 font-sans text-[12px] text-muted">Archly account</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left font-sans text-[13.5px] text-muted transition-colors hover:bg-canvas hover:text-ink"
                      role="menuitem"
                    >
                      <LogOut size={14} />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
