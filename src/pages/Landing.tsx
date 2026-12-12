import { Nav } from "@/components/site/Nav";
import { Hero } from "@/components/site/Hero";
import { ContextStrip } from "@/components/site/ContextStrip";
import { Problems } from "@/components/site/Problems";
import { Features } from "@/components/site/Features";
import { Steps } from "@/components/site/Steps";
import { Showcase } from "@/components/site/Showcase";
import { FinalCta } from "@/components/site/FinalCta";
import { Footer } from "@/components/site/Footer";

export default function Landing() {
  return (
    <div className="min-h-screen bg-canvas">
      <Nav />
      <main>
        <Hero />
        <ContextStrip />
        <Problems />
        <Features />
        <Steps />
        <Showcase />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
