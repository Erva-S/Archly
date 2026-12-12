import {
  FileCode2,
  GitBranch,
  Layers,
  Network,
} from "lucide-react";
import { clsx } from "@/lib/clsx";
import { MongoIcon, ReactIcon, Sparkle } from "@/components/Doodles";

/* ------------------------------------------------------------------ */
/* 01 — Architecture Explorer                                          */
/* ------------------------------------------------------------------ */

export function ExplorerPreview() {
  return (
    <div className="flex w-full flex-col items-center">
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-lilac">
        <FileCode2 size={11} strokeWidth={1.6} className="text-lilac" />
        App.tsx
      </span>
      <span className="h-9 w-px bg-rose/50" aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-center gap-3">
        {[
          { label: "Dashboard", Icon: Layers },
          { label: "API routes", Icon: GitBranch },
        ].map(({ label, Icon }) => (
          <span
            key={label}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-lilac"
          >
            <Icon size={11} strokeWidth={1.6} className="text-lilac" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 02 — AI Codebase Assistant                                          */
/* ------------------------------------------------------------------ */

export function AssistantPreview({
  question = "Where is authentication handled?",
  answer = "Auth lives in middleware/auth.js. It verifies the token before protected routes.",
  reference = "auth.js · L8–24",
  className,
}: {
  question?: string;
  answer?: string;
  reference?: string;
  className?: string;
}) {
  return (
    <div className={clsx("flex w-full flex-col gap-3", className)}>
      <div className="rounded-[8px] border border-line bg-surface px-3 py-2 font-sans text-[10px] leading-[1.5] text-ink">
        {question}
      </div>
      <div className="flex items-start gap-2">
        <Sparkle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose/85" />
        <p className="font-sans text-[10px] leading-[1.55] text-muted">{answer}</p>
      </div>
      <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-lilac">
        <FileCode2 size={10} strokeWidth={1.6} className="text-lilac" />
        <span>{reference}</span>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 03 — Dependency Intelligence                                        */
/* ------------------------------------------------------------------ */

export function DependencyPreview() {
  const rows = [
    { name: "PatientList.tsx", kind: "direct" },
    { name: "Dashboard.tsx", kind: "indirect" },
    { name: "patient.test.ts", kind: "test" },
  ];
  return (
    <div className="flex w-full flex-col gap-2">
      <span className="px-0.5 font-mono text-[9px] text-ink">
        usePatients.ts
      </span>
      {rows.map((r) => (
        <div
          key={r.name}
          className="flex items-center gap-2 rounded-[8px] border border-line bg-surface px-3 py-2"
        >
          <GitBranch size={11} strokeWidth={1.6} className="shrink-0 text-lilac" />
          <span className="truncate font-mono text-[9px] text-ink">
            {r.name}
          </span>
          <span className="ml-auto shrink-0 font-sans text-[10px] text-muted">
            {r.kind}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 04 — Change Impact Analysis                                         */
/* ------------------------------------------------------------------ */

export function ImpactPreview({ compact = false }: { compact?: boolean }) {
  const stats = [
    { value: "3", label: "files" },
    { value: "1", label: "route" },
    { value: "2", label: "tests" },
  ];
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <GitBranch size={11} strokeWidth={1.6} className="shrink-0 text-lilac" />
        <p className="font-sans text-[10px] text-ink">
          Before you change this file…
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-[8px] border border-line bg-surface px-3 py-2.5 text-left"
          >
            <p className="font-display text-[22px] font-semibold leading-[1.2] text-ink">
              {s.value}
            </p>
            <p className="mt-0.5 font-sans text-[10px] text-muted">{s.label}</p>
          </div>
        ))}
      </div>
      {!compact && (
        <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-tan">
          <Network size={11} strokeWidth={1.6} />
          Trace the ripple effect
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 05 — Automatic Documentation                                        */
/* ------------------------------------------------------------------ */

export function DocsPreview() {
  const rows = [
    "01 Project structure",
    "02 Patient data workflow",
    "03 API & database layer",
  ];
  return (
    <div className="flex w-full flex-col gap-2 rounded-[10px] border border-line bg-surface p-4">
      <span className="font-mono text-[9px] text-ink">
        # Architecture overview
      </span>
      {rows.map((label) => (
        <p key={label} className="font-sans text-[10px] leading-[1.5] text-muted">
          {label}
        </p>
      ))}
      <div className="mt-1.5 h-[2px] w-[72%] rounded-full bg-[#e9d5de]" aria-hidden="true" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 06 — Repository Overview                                            */
/* ------------------------------------------------------------------ */

export function OverviewPreview() {
  const stack = ["React", "Node.js", "Express", "MongoDB"];
  return (
    <div className="flex w-full flex-col gap-3">
      <span className="font-mono text-[9px] text-ink">
        ShreeduttaClinic
      </span>
      <div className="flex flex-wrap gap-1.5">
        {stack.map((s) => (
          <span
            key={s}
            className="inline-flex items-center rounded-[6px] bg-blush px-2.5 py-1 font-sans text-[10px] text-muted"
          >
            {s}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-2 pt-1">
        <div className="flex items-center">
          <span className="w-[74px] shrink-0 font-sans text-[10px] text-muted">
            Entry point
          </span>
          <span className="font-mono text-[9px] text-ink">src/App.tsx</span>
        </div>
        <div className="flex items-center">
          <span className="w-[74px] shrink-0 font-sans text-[10px] text-muted">
            API
          </span>
          <span className="font-mono text-[9px] text-ink">server/index.js</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Showcase right intelligence panel                                   */
/* ------------------------------------------------------------------ */

export function ShowcaseRightPanel() {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 border-t border-line bg-surface p-4 desk:w-[276px] desk:border-l desk:border-t-0">
      <div className="flex flex-col gap-2.5 rounded-[10px] border border-line bg-surface p-3.5">
        <div className="flex items-center gap-1.5">
          <Sparkle className="h-3.5 w-3.5 shrink-0 text-rose/85" />
          <span className="font-sans text-[13px] font-medium text-ink">
            Ask Archly
          </span>
        </div>
        <div className="rounded-[8px] bg-canvas p-2.5 font-sans text-[10px] leading-[1.5] text-ink">
          How does patient data reach the dashboard?
        </div>
        <p className="font-sans text-[10px] leading-[1.55] text-muted">
          PatientList fetches data through usePatients. The API route calls
          patientController, which reads from MongoDB.
        </p>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-lilac">
          <FileCode2 size={10} strokeWidth={1.6} className="text-lilac" />
          <span>usePatients.ts · L12–28</span>
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface p-3.5">
        <span className="font-sans text-[13px] font-medium text-ink">
          Change impact
        </span>
        <p className="font-mono text-[9px] text-ink">usePatients.ts</p>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-[6px] bg-blush px-2.5 py-1.5 font-sans text-[10px] text-tan">
          <GitBranch size={10} strokeWidth={1.6} />
          <span>3 affected files</span>
        </span>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Supported stack row                                                 */
/* ------------------------------------------------------------------ */

export function StackRow({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      {items.map((name) => (
        <span
          key={name}
          className="inline-flex items-center gap-1.5 font-sans text-[10px] text-ink"
        >
          {name === "React" && <ReactIcon className="h-3.5 w-3.5 text-ink" />}
          {name === "MongoDB" && <MongoIcon className="h-3.5 w-3.5 text-ink" />}
          {name}
        </span>
      ))}
    </div>
  );
}
