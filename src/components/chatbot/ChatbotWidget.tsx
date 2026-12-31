"use client";

/**
 * Floating "Bechedaw Assistant" chat widget (Bengali + English).
 *
 * - Status (AI vs local engine, supported languages, suggested questions)
 *   comes from GET /assistantStatus — never any key material.
 * - POST /chat receives the message plus the last 10 turns (history), so
 *   follow-up questions keep their context. The assistant replies in the
 *   language the user wrote in (Bangla / Banglish / English).
 * - Typing indicator, inline error bubble with retry, and a compact mobile
 *   layout (panel spans the viewport width on small screens).
 * - Conversation lives in component state only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Languages, Loader2, MessageCircle, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { ApiError } from "@/lib/menu-api";
import { fetchAssistantStatus, sendChat, type AssistantStatus, type ChatHistoryItem } from "@/lib/marketplace-api";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  /** True for the inline "couldn't reach the assistant" bubble. */
  failed?: boolean;
}

type Lang = "en" | "bn";

const GREETING =
  "Hi! I'm the Bechedaw Assistant — ask me about buying, selling, refunds, or finding items. আপনি বাংলাতেও প্রশ্ন করতে পারেন।";

const FALLBACK_SUGGESTIONS: Record<Lang, string[]> = {
  en: ["How do I become a seller?", "Show me listings under 30000", "How do refunds work?"],
  bn: ["কীভাবে বিক্রেতা হব?", "৩০০০০ টাকার নিচে জিনিস দেখান", "রিফান্ড কীভাবে কাজ করে?"],
};

const MAX_HISTORY = 10;

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 0, role: "assistant", text: GREETING }]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [lang, setLang] = useState<Lang>("en");

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);

  // Assistant status (configured → "AI", otherwise "Local"). Never fails the widget.
  useEffect(() => {
    const ac = new AbortController();
    fetchAssistantStatus(ac.signal)
      .then((s) => setStatus(s))
      .catch(() => setStatus(null));
    return () => ac.abort();
  }, []);

  // Cancel an in-flight chat request when the widget unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Escape closes the panel; the input takes focus whenever it opens.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, open]);

  const historyFrom = useCallback((all: ChatMessage[]): ChatHistoryItem[] => {
    return all
      .filter((m) => !m.failed)
      .slice(-MAX_HISTORY)
      .map((m) => ({ role: m.role, content: m.text }));
  }, []);

  const send = useCallback(
    async (value: string, retry = false) => {
      const message = value.trim();
      if (!message || sending) return;

      // Successful turns only, and on retry drop the previous attempt's user
      // bubble too (it is re-added below) so the conversation has no duplicates.
      let base = messages.filter((m) => !m.failed);
      if (retry) {
        const lastUserIdx = base.map((m) => m.role).lastIndexOf("user");
        if (lastUserIdx >= 0) base = base.slice(0, lastUserIdx);
        else base = [];
      }
      setMessages([...base, { id: nextId.current++, role: "user", text: message }]);
      setInput("");
      setSending(true);

      // Build the history from the conversation prior to this message.
      const history: ChatHistoryItem[] = historyFrom(base);

      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;

      try {
        const reply = await sendChat(message, history, ac.signal);
        if (ac.signal.aborted) return;
        setMessages((m) => [
          ...m,
          {
            id: nextId.current++,
            role: "assistant",
            text: reply?.reply?.trim() || "I don't have an answer for that yet — try rephrasing your question.",
          },
        ]);
      } catch (e) {
        if (ac.signal.aborted || (e as Error).name === "AbortError") return;
        const msg =
          e instanceof ApiError
            ? e.status === 429
              ? "Too many messages — please wait a moment and try again."
              : e.message
            : "Couldn't reach the assistant. Check your connection and try again.";
        // Keep the user's message; add an inline error bubble they can retry.
        setMessages((m) => [
          ...m,
          { id: nextId.current++, role: "assistant", text: msg, failed: true },
        ]);
        // Restore the text in the input so retrying is one Enter away.
        setInput(message);
      } finally {
        setSending(false);
      }
    },
    [sending, messages, historyFrom]
  );

  const isAI = status !== null && status.configured;
  const supportsBn = status?.languages ? status.languages.includes("bn") : true;
  const suggestions = (() => {
    const fromServer = status?.suggestedQuestions?.filter((q) => q.lang === lang).map((q) => q.text);
    if (fromServer && fromServer.length > 0) return fromServer.slice(0, 3);
    const extra = status?.suggestedQuestions?.map((q) => q.text) ?? [];
    return extra.length > 0 && lang === "en" ? extra.slice(0, 3) : FALLBACK_SUGGESTIONS[lang];
  })();

  const lastFailed = messages.length > 0 && messages[messages.length - 1].failed;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="chatbot-panel"
            role="dialog"
            aria-label="Bechedaw Assistant chat"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-x-3 bottom-24 z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl sm:inset-x-auto sm:right-4 sm:w-[min(400px,calc(100vw-2rem))]"
            style={{ height: "min(72dvh, 600px)", transformOrigin: "bottom right" }}
          >
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-border bg-pink-light px-4 py-3">
              <span className="inline-flex size-9 shrink-0 place-items-center rounded-full bg-primary text-white">
                <MessageCircle className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-foreground">Bechedaw Assistant</p>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${status === null ? "bg-muted-foreground/50" : isAI ? "bg-success" : "bg-[#EAB308]"}`}
                  />
                  {status === null ? "Checking…" : isAI ? "AI-powered" : "Local knowledge"}
                </p>
              </div>
              {status !== null && (
                <span
                  className={`inline-flex h-5 items-center rounded-full border px-2 text-[10px] font-extrabold uppercase tracking-wider ${
                    isAI ? "border-success/40 bg-success/10 text-success" : "border-[#EAB308]/50 bg-[#EAB308]/10 text-[#A16207]"
                  }`}
                >
                  {isAI ? "AI" : "Local"}
                </span>
              )}
              {supportsBn && (
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === "en" ? "bn" : "en"))}
                  aria-label={lang === "en" ? "Switch suggested questions to Bangla" : "Switch suggested questions to English"}
                  title={lang === "en" ? "বাংলা প্রশ্ন" : "English questions"}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-card px-2 text-[11px] font-extrabold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Languages className="size-3.5" aria-hidden="true" />
                  {lang === "en" ? "বাংলা" : "EN"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Bechedaw Assistant"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {/* Messages */}
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
              {messages.map((m) => (
                <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={
                      m.failed
                        ? "flex max-w-[88%] items-start gap-2 rounded-2xl rounded-bl-md border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-sm leading-6 text-danger"
                        : `max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                            m.role === "user"
                              ? "rounded-br-md bg-primary text-white"
                              : "rounded-bl-md bg-muted text-foreground"
                          }`
                    }
                    role={m.failed ? "alert" : undefined}
                  >
                    {m.failed ? (
                      <>
                        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>{m.text}</span>
                      </>
                    ) : (
                      m.text
                    )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start" role="status" aria-label="The assistant is typing">
                  <span className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                    <span className="sr-only">The assistant is typing</span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="inline-block size-1.5 rounded-full bg-muted-foreground/70"
                          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
                        />
                      ))}
                    </span>
                  </span>
                </div>
              )}

              {lastFailed && !sending && (
                <div className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      const lastUser = [...messages].reverse().find((m) => m.role === "user" && !m.failed);
                      if (lastUser) void send(lastUser.text, true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" /> Retry
                  </button>
                </div>
              )}
            </div>

            {/* Suggestion chips (only before the first question) */}
            {messages.length <= 1 && !sending && (
              <div className="border-t border-border px-4 py-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="size-3.5 text-secondary" aria-hidden="true" />
                  {lang === "bn" ? "জনপ্রিয় প্রশ্ন" : "Try asking"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-center gap-2 border-t border-border p-3"
            >
              <label className="sr-only" htmlFor="bechedaw-chat-input">
                Message the Bechedaw Assistant
              </label>
              <input
                id="bechedaw-chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={lang === "bn" ? "কেনাকাটা, বিক্রি বা রিফান্ড নিয়ে প্রশ্ন করুন…" : "Ask about buying, selling, refunds…"}
                autoComplete="off"
                maxLength={2000}
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Launcher */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close Bechedaw Assistant" : "Open Bechedaw Assistant"}
        aria-expanded={open}
        className="fixed bottom-6 right-4 z-50 inline-flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {open ? <X className="size-6" aria-hidden="true" /> : <MessageCircle className="size-6" aria-hidden="true" />}
      </button>
    </>
  );
}
