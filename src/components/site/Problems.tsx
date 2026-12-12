import { Reveal } from "./Reveal";
import { Bow, Flower, Laptop, Sparkle } from "@/components/Doodles";

const problems = [
  {
    n: "01",
    title: "The unfamiliar codebase",
    body: "Understanding someone else’s project means jumping between files and piecing everything together manually.",
    Art: Laptop,
  },
  {
    n: "02",
    title: "The hidden connections",
    body: "A small change in one file can affect components and modules you didn’t even know were connected.",
    Art: Bow,
  },
  {
    n: "03",
    title: "The endless onboarding",
    body: "New developers spend hours understanding project structure before they can contribute confidently.",
    Art: Flower,
  },
];

export function Problems() {
  return (
    <section id="about" className="section-shell border-b border-line bg-surface">
      <div className="section-inner">
        <Reveal className="flex w-full flex-col items-center gap-4 text-center">
          <p className="type-eyebrow uppercase text-lilac">
            Sound familiar?
          </p>
          <h2 className="type-h2 max-w-[720px]">
            Ever opened a project and had absolutely no idea where to start?
          </h2>
        </Reveal>

        <div className="grid w-full grid-cols-1 gap-6 nav:grid-cols-2 desk:grid-cols-3">
          {problems.map(({ n, title, body, Art }, i) => (
            <Reveal key={n} delay={i * 0.07}>
              <article className="flex h-full flex-col gap-6 rounded-[12px] border border-line bg-canvas p-8">
                <div className="flex items-start justify-between">
                  <Art className="h-10 w-10 text-rose/85" />
                  <span className="font-mono text-[9px] leading-[1.6] text-lilac">
                    {n}
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="type-h3">{title}</h3>
                  <p className="type-body">{body}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal className="flex w-full items-center justify-center gap-2.5 pt-2">
          <Sparkle className="h-5 w-5 shrink-0 text-rose/85" />
          <p className="type-hand text-center">
            There’s a gentler way to get the bigger picture.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
