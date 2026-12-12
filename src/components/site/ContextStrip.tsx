import { GitBranch, Network, Sparkles } from "lucide-react";

const items = [
  { icon: Network, label: "Explore the architecture" },
  { icon: Sparkles, label: "Ask better questions" },
  { icon: GitBranch, label: "Change with confidence" },
];

/** The hairline strip that closes the hero in the reference. */
export function ContextStrip() {
  return (
    <div className="w-full border-b border-line bg-canvas px-6 nav:px-10 desk:px-16">
      <div className="mx-auto flex w-full max-w-content flex-col gap-3 border-t border-line py-6 nav:flex-row nav:items-center nav:justify-between nav:gap-8">
        <p className="type-eyebrow uppercase text-muted">
          For the moments between “git clone” and “I get it.”
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {items.map(({ icon: Icon, label }) => (
            <span key={label} className="flex items-center gap-1.5">
              <Icon size={12} strokeWidth={1.5} className="text-lilac" />
              <span className="font-sans text-[10px] leading-[1.5] text-muted">
                {label}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
