import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { Button, LiveDot } from "@/components/ui";
import { CurvedArrow, Sparkle } from "@/components/Doodles";
import { RepoWindow } from "@/components/mockups/RepoWindow";
import { ArchitectureGraph } from "@/components/mockups/ArchitectureGraph";

const nodeToFile: Record<string, string> = {
  patientList: "PatientList.tsx",
  usePatients: "usePatients.ts",
  api: "api.js",
  controller: "patientController.js",
};

const fileToNode: Record<string, string> = {
  "PatientList.tsx": "patientList",
  "usePatients.ts": "usePatients",
  "api.js": "api",
  "patientController.js": "controller",
};

export function Hero() {
  const reduce = useReducedMotion();
  const { user } = useAuth();
  const [selectedNode, setSelectedNode] = useState("patientList");
  const [activeTab, setActiveTab] = useState("Architecture");

  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section
      id="hero"
      className="relative w-full overflow-hidden bg-canvas px-6 pb-10 pt-[48px] nav:px-10 nav:pb-12 nav:pt-[64px] desk:px-16 desk:pb-14 desk:pt-[80px]"
    >
      <div className="mx-auto flex w-full max-w-content flex-col items-start gap-12 desk:flex-row desk:items-center desk:gap-12">
        {/* ---------------- copy ---------------- */}
        <div className="flex w-full shrink-0 flex-col items-start gap-6 desk:max-w-[513px]">
          <motion.div {...rise(0)} className="flex items-center gap-2.5">
            <span className="h-px w-4 bg-lilac" aria-hidden="true" />
            <p className="type-eyebrow uppercase text-ink">
              AI-powered codebase intelligence
            </p>
          </motion.div>

          <motion.h1 {...rise(0.06)} className="type-h1 max-w-[460px]">
            Your codebase has a structure.{" "}
            <span className="text-rose">Now you can see it.</span>
          </motion.h1>

          <motion.p {...rise(0.12)} className="type-lead max-w-[513px]">
            Understand unfamiliar repositories, explore architecture, and
            discover how everything connects — without spending hours digging
            through files.
          </motion.p>

          <motion.div
            {...rise(0.18)}
            className="flex flex-wrap items-center gap-3 pt-1"
          >
            <Button to={user ? "/app" : "/signup"} arrow>
              Explore Archly
            </Button>
            <Button href="#how-it-works" variant="secondary" arrow>
              See how it works
            </Button>
          </motion.div>
        </div>

        {/* ---------------- product composition ---------------- */}
        <motion.div
          {...rise(0.2)}
          className="relative flex w-full min-w-0 flex-1 flex-col"
        >
          <div className="flex items-end justify-end gap-1.5 pb-3 pr-1">
            <p className="type-hand -rotate-2">
              Less guessing. More understanding.
            </p>
            <CurvedArrow className="h-6 w-6 shrink-0 text-lilac" />
          </div>

          <RepoWindow
            className="h-[400px] nav:h-[445px]"
            bodyClassName="min-h-0"
            sidebarClassName="hidden nav:flex w-[144px]"
            activeTab={activeTab}
            onTabChange={setActiveTab}
            activeFile={nodeToFile[selectedNode]}
            onSelectFile={(name) => {
              const id = fileToNode[name];
              if (id) setSelectedNode(id);
            }}
            footer={
              <div className="flex shrink-0 items-start gap-2.5 border-t border-line bg-surface px-4 py-3">
                <Sparkle className="mt-0.5 h-4 w-4 shrink-0 text-rose/85" />
                <div className="min-w-0">
                  <p className="font-sans text-[10px] font-medium leading-[1.5] text-ink">
                    How does the patient dashboard work?
                  </p>
                  <p className="mt-0.5 font-sans text-[10px] leading-[1.55] text-muted">
                    PatientList.tsx uses usePatients.ts to fetch and display
                    patient data.
                  </p>
                </div>
              </div>
            }
          >
            <ArchitectureGraph
              selectedId={selectedNode}
              onSelect={setSelectedNode}
            />
          </RepoWindow>

          {/* ---------------- preview caption ---------------- */}
          <motion.div
            {...rise(0.5)}
            className="flex items-center justify-center gap-2 pt-5"
          >
            <LiveDot />
            <p className="type-eyebrow text-muted">
              A little context. A whole lot of clarity.
            </p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
