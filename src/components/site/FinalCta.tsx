import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui";
import { Reveal } from "./Reveal";

export function FinalCta() {
  const { user } = useAuth();
  return (
    <section className="section-shell border-b border-line bg-blush">
      <div className="mx-auto flex w-full max-w-content flex-col items-center gap-6 text-center">
        <Reveal className="flex flex-col items-center gap-4">
          <h2 className="type-h2 max-w-[650px]">
            Stop getting lost
            <br />
            in your own code.
          </h2>
          <p className="type-body max-w-[540px]">
            Understand the bigger picture. Explore the connections. Build with
            confidence.
          </p>
        </Reveal>
        <Reveal delay={0.08}>
          <Button to={user ? "/app" : "/signup"} arrow>
            Explore Archly
          </Button>
        </Reveal>
        <Reveal delay={0.14}>
          <p className="type-hand">
            Your codebase makes more sense already.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
