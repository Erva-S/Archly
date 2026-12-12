import { useState } from "react";
import { Reveal } from "./Reveal";
import { SparkleLarge } from "@/components/Doodles";
import { RepoWindow } from "@/components/mockups/RepoWindow";
import { ArchitectureGraph } from "@/components/mockups/ArchitectureGraph";
import { ShowcaseRightPanel, StackRow } from "@/components/mockups/previews";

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

export function Showcase() {
  const [selectedNode, setSelectedNode] = useState("patientList");
  const [activeTab, setActiveTab] = useState("Architecture");

  return (
    <section id="product" className="section-shell border-b border-line bg-canvas">
      <div className="section-inner">
        <Reveal className="flex w-full flex-col gap-6 nav:flex-row nav:items-end nav:justify-between">
          <div className="flex flex-col items-start gap-4">
            <p className="type-eyebrow uppercase text-lilac">
              The big picture, all in one place
            </p>
            <h2 className="type-h2 max-w-[520px]">
              Less file-hopping.
              <br />
              More aha moments.
            </h2>
            <p className="type-body max-w-[360px]">
              Meet your repository from a whole new perspective.
            </p>
          </div>

          <div className="hidden flex-col items-center gap-1.5 pb-1 nav:flex">
            <SparkleLarge className="h-6 w-6 text-rose/85" />
            <p className="type-hand">Go on, connect the dots.</p>
          </div>
        </Reveal>

        <Reveal className="w-full">
          <RepoWindow
            className="w-full"
            sidebarClassName="hidden desk:flex w-[204px]"
            activeTab={activeTab}
            onTabChange={setActiveTab}
            activeFile={nodeToFile[selectedNode]}
            onSelectFile={(name) => {
              const id = fileToNode[name];
              if (id) setSelectedNode(id);
            }}
            rightPanel={<ShowcaseRightPanel />}
          >
            <div className="h-[340px] nav:h-[390px] desk:h-[430px]">
              <ArchitectureGraph
                selectedId={selectedNode}
                onSelect={setSelectedNode}
              />
            </div>
          </RepoWindow>
        </Reveal>

        <Reveal className="flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2">
          <p className="type-eyebrow uppercase text-muted">
            Your stack. In context.
          </p>
          <StackRow items={["React", "Node.js", "Express", "MongoDB"]} />
        </Reveal>
      </div>
    </section>
  );
}
