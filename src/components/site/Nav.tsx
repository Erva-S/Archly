import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui";
import { ArchlyMark } from "@/components/Doodles";

const links = [
  { label: "Product", href: "#product" },
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "About", href: "#about" },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const appHref = user ? "/app" : "/signup";

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-line bg-canvas px-6 nav:px-10 desk:px-16">
      <div className="mx-auto flex h-[76px] w-full max-w-content items-center justify-between gap-8">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Archly home">
          <ArchlyMark className="h-[26px] w-[24px] text-rose" strokeWidth={2.7} />
          <span className="font-display text-[29px] font-bold leading-[1.1] tracking-[-0.05em] text-ink">
            archly
          </span>
        </Link>

        <div className="hidden items-center gap-8 desk:flex">
          <nav className="flex items-center gap-8" aria-label="Main">
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="font-sans text-[13px] font-medium text-muted transition-colors duration-300 hover:text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <Link
            to={user ? "/app" : "/signin"}
            className="font-sans text-[13px] font-medium text-muted transition-colors duration-300 hover:text-ink"
          >
            {user ? "Dashboard" : "Sign in"}
          </Link>

          <Button to={appHref} arrow>
            Explore Archly
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="-mr-1 flex h-9 w-9 items-center justify-center rounded-btn text-ink desk:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-x-0 top-[77px] bottom-0 z-40 flex flex-col items-start gap-1 border-t border-line bg-canvas px-6 py-6 nav:px-10 desk:hidden">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              onClick={() => setOpen(false)}
              className="w-full rounded-btn py-2.5 font-sans text-[14px] font-medium text-muted transition-colors hover:text-ink"
            >
              {l.label}
            </a>
          ))}
          <Link
            to={user ? "/app" : "/signin"}
            onClick={() => setOpen(false)}
            className="w-full rounded-btn py-2.5 font-sans text-[14px] font-medium text-muted transition-colors hover:text-ink"
          >
            {user ? "Dashboard" : "Sign in"}
          </Link>
          <Button to={appHref} arrow className="mt-3">
            Explore Archly
          </Button>
        </div>
      )}
    </header>
  );
}
