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
        <div className="mx-auto flex h-[60px] w-full max-w-[1240px] items-center gap-6 px-6">
          <Link to="/" className="flex shrink-0 items-center gap-1.5" aria-label="Archly landing page">
            <ArchlyMark className="h-[17px] w-[16px] text-rose" />
            <span className="font-display text-[17px] font-semibold tracking-[-0.04em] text-ink">
              archly
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="App">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                clsx(
                  "rounded-chip px-2.5 py-1.5 font-sans text-[13px] transition-colors",
                  isActive ? "bg-blush font-medium text-ink" : "text-muted hover:text-ink",
                )
              }
            >
              Repositories
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/app/import"
              className="inline-flex h-8 items-center gap-1.5 rounded-btn bg-ink px-3 font-sans text-[12.5px] font-medium text-surface transition-colors hover:bg-[#413647]"
            >
              <Plus size={13} strokeWidth={2} />
              Connect repo
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-8 items-center gap-1.5 rounded-btn border border-line bg-surface px-2 transition-colors hover:border-[#d8d1d5]"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blush font-sans text-[10px] font-semibold uppercase text-[#a5677c]">
                  {initial}
                </span>
                <ChevronDown size={12} className="text-muted" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className="absolute right-0 top-10 z-20 w-[220px] overflow-hidden rounded-card border border-line bg-surface shadow-float"
                    role="menu"
                  >
                    <div className="border-b border-line px-3 py-2.5">
                      <p className="truncate font-sans text-[12px] font-medium text-ink">
                        {email || "Signed in"}
                      </p>
                      <p className="type-eyebrow mt-0.5">Archly account</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left font-sans text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-ink"
                      role="menuitem"
                    >
                      <LogOut size={13} />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
