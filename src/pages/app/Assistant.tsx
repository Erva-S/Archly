import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUp, FileCode2, Loader2, Sparkles } from "lucide-react";
import { api, ApiError, type Answer } from "@/lib/api";
import { useRepo } from "./RepoLayout";
import { ErrorState } from "@/components/app/States";
import { clsx } from "@/lib/clsx";

type Turn = { id: string; question: string; answer: Answer | null; error: string | null };

const suggestions = [
  "Where is authentication handled?",
  "How does the application connect to the database?",
  "Which component renders the dashboard?",
  "What happens when a user submits a form?",
];

export default function Assistant() {
  const { repo } = useRepo();
  const [params] = useSearchParams();
  const [question, setQuestion] = useState(params.get("q") ?? "");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = params.get("q");
    if (q) setQuestion(q);
  }, [params]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const id = crypto.randomUUID();
    setTurns((prev) => [...prev, { id, question: q, answer: null, error: null }]);
    setQuestion("");
    setBusy(true);
    try {
      const answer = await api.ask(repo.id, q);
      setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, answer } : t)));
    } catch (err) {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                error: err instanceof ApiError ? err.message : "Could not answer that.",
              }
            : t,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (repo.status !== "ready") {
    return (
      <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-5 py-4">
        <Loader2 size={16} className="animate-spin text-rose" />
        <p className="font-sans text-[15px] text-muted">
          The assistant needs a finished index. This page unlocks when indexing
          completes.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-[480px] flex-col gap-4 rounded-card border border-line bg-surface p-5">
        {turns.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blush">
              <Sparkles size={18} className="text-rose" />
            </span>
            <div>
              <p className="font-display text-[18px] font-semibold text-ink">
                Ask about {repo.full_name}
              </p>
              <p className="mt-1.5 max-w-[460px] font-sans text-[14.5px] leading-[1.6] text-muted">
                Answers are built only from files Archly has indexed, with the
                exact paths and line numbers it used.
              </p>
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-chip border border-line bg-canvas px-3 py-2 font-sans text-[13.5px] text-[#5f5462] transition-colors hover:border-[#d8d1d5] hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((turn) => (
          <div key={turn.id} className="flex flex-col gap-2.5">
            <div className="self-end rounded-[10px] rounded-br-[3px] border border-line bg-canvas px-3.5 py-2.5 font-sans text-[14.5px] text-ink">
              {turn.question}
            </div>

            {turn.error ? (
              <ErrorState title="No answer" message={turn.error} />
            ) : !turn.answer ? (
              <div className="flex items-center gap-2 px-1 text-muted">
                <Loader2 size={14} className="animate-spin text-rose" />
                <span className="font-sans text-[13.5px]">Reading the repository…</span>
              </div>
            ) : (
              <div className="rounded-[10px] rounded-bl-[3px] border border-[#eed9e1] bg-blush/40 px-4 py-3.5">
                <div className="mb-2 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-rose" />
                  <span className="font-sans text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#a5677c]">
                    Archly
                  </span>
                  {!turn.answer.grounded && (
                    <span className="ml-1 rounded-chip border border-[#efe1c9] bg-[#fbf7ef] px-2 py-0.5 font-sans text-[11px] text-[#a37f4d]">
                      not grounded in this repo
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap font-sans text-[15px] leading-[1.7] text-[#4b3f4e]">
                  {turn.answer.answer}
                </p>

                {turn.answer.citations.length > 0 && (
                  <div className="mt-3 flex flex-col gap-1.5 border-t border-[#eed9e1] pt-2.5">
                    <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a5677c]">
                      Sources
                    </span>
                    {turn.answer.citations.map((c, i) => (
                      <div
                        key={`${c.path}-${i}`}
                        className="flex items-center gap-2"
                      >
                        <FileCode2 size={12} className="shrink-0 text-[#a9a0ab]" />
                        <span className="truncate font-mono text-[12.5px] text-[#5f5462]">
                          {c.path}
                          {c.start_line
                            ? ` · L${c.start_line}${c.end_line ? `–${c.end_line}` : ""}`
                            : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {busy && turns.length > 0 && (
          <div className="flex items-center gap-2 px-1 text-muted">
            <Loader2 size={14} className="animate-spin text-rose" />
            <span className="font-sans text-[13.5px]">Thinking…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex items-center gap-2.5"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about this repository…"
          className="h-11 flex-1 rounded-btn border border-line bg-surface px-3.5 font-sans text-[15px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !question.trim()}
          className={clsx(
            "flex h-11 w-11 items-center justify-center rounded-btn bg-ink text-surface transition-colors hover:bg-rose disabled:opacity-40",
          )}
          aria-label="Ask"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={17} />}
        </button>
      </form>

      <p className="font-sans text-[13px] text-muted">
        Archly never invents file paths or line numbers. If nothing relevant is
        indexed, it says so.
      </p>
    </div>
  );
}
