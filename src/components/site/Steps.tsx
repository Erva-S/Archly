import { FolderGit2, Network, Sparkles } from "lucide-react";
import { Reveal } from "./Reveal";

const steps = [
  {
    n: "01",
    title: "Connect your repository",
    body: "Import your GitHub repository into Archly.",
    Icon: FolderGit2,
  },
  {
    n: "02",
    title: "Let Archly understand it",
    body: "Archly analyzes the structure, maps dependencies, and builds repository-wide context.",
    Icon: Sparkles,
  },
  {
    n: "03",
    title: "Explore with confidence",
    body: "Ask questions, inspect architecture, generate docs, and analyze the impact of changes.",
    Icon: Network,
  },
];

export function Steps() {
  return (
    <section id="how-it-works" className="section-shell border-b border-line bg-surface">
      <div className="section-inner">
        <Reveal className="flex w-full flex-col items-center gap-4 text-center">
          <p className="type-eyebrow uppercase text-lilac">
            Three steps. One big exhale.
          </p>
          <h2 className="type-h2 max-w-[720px]">
            From repository to understanding. Just like that.
          </h2>
        </Reveal>

        <div className="grid w-full grid-cols-1 gap-10 desk:grid-cols-3 desk:gap-8">
          {steps.map(({ n, title, body, Icon }, i) => (
            <Reveal key={n} delay={i * 0.08}>
              <div className="flex flex-col items-start gap-4">
                <div className="flex w-full items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-blush text-lilac">
                    <Icon size={18} strokeWidth={1.6} />
                  </div>
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  <span className="font-mono text-[9px] leading-[1.6] text-lilac">
                    {n}
                  </span>
                </div>
                <h3 className="type-h3">{title}</h3>
                <p className="type-body">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
