import { useEffect, useState } from "react";
import { Check, Copy, Download, FileText, Loader2, Sparkles } from "lucide-react";
import { api, ApiError, type GeneratedDoc } from "@/lib/api";
import { useRepo } from "./RepoLayout";
import { ErrorState } from "@/components/app/States";

function toMarkdown(doc: GeneratedDoc, repoName: string) {
  const lines = [`# ${doc.title}`, "", `_${repoName} · generated ${new Date(doc.generated_at).toLocaleString()}_`, ""];
  for (const s of doc.sections) {
    lines.push(`## ${s.title}`, "", s.body.trim(), "");
  }
  return lines.join("\n");
}

export default function Docs() {
  const { repo } = useRepo();
  const [doc, setDoc] = useState<GeneratedDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (repo.status !== "ready") {
      setLoading(false);
      return;
    }
    let alive = true;
    api
      .getDocs(repo.id)
      .then((d) => alive && setDoc(d))
      .catch((err) =>
        alive
          ? setError(err instanceof ApiError ? err.message : "Could not load documentation.")
          : undefined,
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [repo.id, repo.status]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      setDoc(await api.generateDocs(repo.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not generate documentation.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!doc) return;
    const blob = new Blob([toMarkdown(doc, repo.full_name)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${repo.full_name.replace("/", "-")}-architecture.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    if (!doc) return;
    await navigator.clipboard.writeText(toMarkdown(doc, repo.full_name));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (repo.status !== "ready") {
    return (
      <div className="flex items-center gap-2 rounded-card border border-line bg-surface px-4 py-3">
        <Loader2 size={14} className="animate-spin text-rose" />
        <p className="type-body !text-[13px]">
          Documentation is generated from the index, so it unlocks once indexing
          finishes.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-[18px] font-semibold text-ink">
            Generated documentation
          </h2>
          <p className="mt-0.5 font-sans text-[13px] text-muted">
            {doc
              ? `Generated ${new Date(doc.generated_at).toLocaleString()}`
              : "Nothing generated yet"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {doc && (
            <>
              <button
                type="button"
                onClick={() => void copy()}
                className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-3 font-sans text-[13.5px] text-muted transition-colors hover:text-ink"
              >
                {copied ? <Check size={14} className="text-sage" /> : <Copy size={14} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={download}
                className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-3 font-sans text-[13.5px] text-muted transition-colors hover:text-ink"
              >
                <Download size={14} />
                Export .md
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void generate()}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-ink px-3.5 font-sans text-[13.5px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-60"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {doc ? "Regenerate" : "Generate docs"}
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} />}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-muted">
          <Loader2 size={16} className="animate-spin text-rose" />
          <span className="font-sans text-[14.5px]">Checking for existing docs…</span>
        </div>
      ) : !doc ? (
        <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <FileText size={26} className="text-[#c3bbc6]" />
          <p className="font-display text-[18px] font-semibold text-ink">
            No documentation yet
          </p>
          <p className="max-w-[420px] font-sans text-[14.5px] leading-[1.6] text-muted">
            Generate a structured overview covering the project, its
            architecture, directory layout, modules and workflows.
          </p>
        </div>
      ) : (
        <article className="rounded-card border border-line bg-surface p-7">
          <h3 className="font-display text-[22px] font-semibold tracking-[-0.03em] text-ink">
            {doc.title}
          </h3>
          <div className="mt-5 flex flex-col gap-6">
            {doc.sections.map((s, i) => (
              <section key={s.title}>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[12px] text-[#a98bae]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h4 className="font-display text-[17px] font-semibold text-ink">
                    {s.title}
                  </h4>
                </div>
                <div className="mt-2 whitespace-pre-wrap font-sans text-[15px] leading-[1.7] text-muted">
                  {s.body}
                </div>
              </section>
            ))}
          </div>
        </article>
      )}
    </div>
  );
}
