import type { ComponentType } from "react";
import { Reveal } from "./Reveal";
import {
  AssistantPreview,
  DependencyPreview,
  DocsPreview,
  ExplorerPreview,
  ImpactPreview,
  OverviewPreview,
} from "@/components/mockups/previews";

type Feature = {
  n: string;
  title: string;
  body: string;
  Preview: ComponentType;
};

const features: Feature[] = [
  {
    n: "01",
    title: "Architecture Explorer",
    body: "Visualize your repository as an interactive architecture graph. Explore modules, files, components, and their relationships.",
    Preview: ExplorerPreview,
  },
  {
    n: "02",
    title: "AI Codebase Assistant",
    body: "Ask natural-language questions about your repository. Get contextual answers backed by source files and line references.",
    Preview: AssistantPreview,
  },
  {
    n: "03",
    title: "Dependency Intelligence",
    body: "Explore how files depend on one another. Navigate direct and indirect dependencies through an interactive graph.",
    Preview: DependencyPreview,
  },
  {
    n: "04",
    title: "Change Impact Analysis",
    body: "Understand which files, components, routes, and tests may be affected before modifying a file.",
    Preview: () => <ImpactPreview />,
  },
  {
    n: "05",
    title: "Automatic Documentation",
    body: "Generate structured documentation explaining architecture, modules, important files, and workflows.",
    Preview: DocsPreview,
  },
  {
    n: "06",
    title: "Repository Overview",
    body: "Get a clear overview of your stack, directory structure, key modules, and entry points.",
    Preview: OverviewPreview,
  },
];

export function Features() {
  return (
    <section id="features" className="section-shell border-b border-line bg-canvas">
      <div className="section-inner">
        <Reveal className="flex w-full flex-col items-center gap-4 text-center">
          <p className="type-eyebrow uppercase text-lilac">
            A little clarity goes a long way
          </p>
          <h2 className="type-h2 max-w-[560px]">
            Meet your codebase’s new best friend.
          </h2>
          <p className="type-body max-w-[580px]">
            Everything you need to go from unfamiliar files to a familiar
            feeling.
          </p>
        </Reveal>

        <div className="grid w-full grid-cols-1 gap-6 nav:grid-cols-2 desk:grid-cols-3">
          {features.map(({ n, title, body, Preview }, i) => (
            <Reveal key={n} delay={(i % 3) * 0.06}>
              <article className="group flex h-full flex-col rounded-[14px] border border-line bg-surface p-3 transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1 hover:border-[#ddd4d8] hover:shadow-[0_14px_34px_-14px_rgba(48,39,53,0.14)]">
                <div className="flex h-[212px] items-center justify-center rounded-[10px] bg-canvas p-5">
                  <Preview />
                </div>
                <div className="flex flex-col gap-2.5 px-3 pb-4 pt-5">
                  <span className="font-mono text-[9px] leading-[1.6] text-lilac">
                    {n} /
                  </span>
                  <h3 className="type-h3">{title}</h3>
                  <p className="type-body">{body}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
