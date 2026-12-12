import { Link } from "react-router-dom";
import { ArchlyMark } from "@/components/Doodles";

const links = [
  { label: "Product", href: "/#product" },
  { label: "Features", href: "/#features" },
  { label: "About", href: "/#about" },
  { label: "GitHub", href: "https://github.com/", external: true },
];

export function Footer() {
  return (
    <footer className="w-full bg-canvas px-6 py-[40px] nav:px-10 desk:px-16 desk:pb-[28px] desk:pt-[48px]">
      <div className="mx-auto flex w-full max-w-content flex-col gap-8">
        <div className="flex flex-col gap-6 nav:flex-row nav:items-center nav:justify-between">
          <div className="flex flex-col gap-2">
            <Link to="/" className="flex items-center gap-2" aria-label="Archly home">
              <ArchlyMark className="h-[26px] w-[24px] text-rose" strokeWidth={2.7} />
              <span className="font-display text-[29px] font-bold leading-[1.1] tracking-[-0.05em] text-ink">
                archly
              </span>
            </Link>
            <p className="max-w-[125px] font-sans text-[10px] leading-[1.5] text-muted">
              See the structure behind your code.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-x-8 gap-y-2" aria-label="Footer">
            {links.map((l) =>
              l.external ? (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-sans text-[10px] text-muted transition-colors duration-300 hover:text-ink"
                >
                  {l.label}
                </a>
              ) : (
                <a
                  key={l.label}
                  href={l.href}
                  className="font-sans text-[10px] text-muted transition-colors duration-300 hover:text-ink"
                >
                  {l.label}
                </a>
              ),
            )}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-line pt-6 nav:flex-row nav:items-center nav:justify-between">
          <p className="type-eyebrow text-muted">© 2026 Archly. All rights reserved.</p>
          <p className="type-eyebrow text-muted">Made for curious developers.</p>
        </div>
      </div>
    </footer>
  );
}
