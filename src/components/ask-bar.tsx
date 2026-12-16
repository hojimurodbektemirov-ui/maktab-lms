"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowUp, ChevronRight, Sparkles } from "lucide-react";
import { askSchool } from "@/app/actions";
import type { Answer } from "@/lib/insights";

export function AskBar({ suggestions }: { suggestions: string[] }) {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [ans, setAns] = useState<Answer | null>(null);
  const [pending, start] = useTransition();
  const ask = (text: string) => {
    if (!text.trim()) return;
    setQ(text);
    setAsked(text);
    start(async () => setAns(await askSchool(text)));
  };
  return (
    <section className="ask-bar card p-4">
      <form className="ask-input" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <span className="ask-ic"><Sparkles size={18} aria-hidden /></span>
        <label htmlFor="ask" className="sr-only">Maktabdan so&apos;rang</label>
        <input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Maktabdan so'rang: kimga e'tibor kerak? bugun kim kelmadi?" autoComplete="off" />
        <button className="ask-send" aria-label="So'rash" disabled={pending || !q.trim()}><ArrowUp size={18} /></button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button key={s} type="button" className="ask-chip" onClick={() => ask(s)}>{s}</button>
        ))}
      </div>
      {(pending || ans) && (
        <div className="ask-answer" aria-live="polite">
          <p className="text-xs text-[var(--text-3)]">«{asked}»</p>
          {pending ? (
            <p className="mt-1 text-sm text-[var(--text-2)]">Bazadan qidirilmoqda…</p>
          ) : ans && (
            <>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text)]">{ans.text}</p>
              {ans.items.length > 0 && (
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {ans.items.map((i) => (
                    <li key={i.href + i.label}>
                      <Link href={i.href} className="ask-item">
                        <span className="min-w-0 flex-1">
                          <b className="block truncate text-sm font-semibold">{i.label}</b>
                          {i.sub && <small className="block truncate text-xs text-[var(--text-3)]">{i.sub}</small>}
                        </span>
                        <ChevronRight size={16} aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
