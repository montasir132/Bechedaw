"use client";

/**
 * Floating "Bechedaw Assistant" chat widget: a bottom-right launcher that
 * toggles a compact panel (motion enter/exit) backed by POST /chat. The
 * assistant status (AI vs local engine) comes from GET /assistantStatus —
 * never any key material. Conversation lives in component state only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, MessageCircle, Send, X } from "lucide-react";
import { toast } from "@heroui/react";
import { ApiError } from "@/lib/menu-api";
import { fetchAssistantStatus, sendChat } from "@/lib/marketplace-api";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
}

const GREETING =
  "Hi! I'm the Bechedaw Assistant. Ask me anything about buying, selling, refunds, or finding items on the marketplace.";

const SUGGESTIONS = ["How do I sell an item?", "Show me electronics", "How do refunds work?"];

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 0, role: "assistant", text: GREETING }]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ configured: boolean; engine: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // Assistant status (configured → "AI", otherwise "Local"). Never fails the widget.
  useEffect(() => {
    const ac = new AbortController();
    fetchAssistantStatus(ac.signal)
      .then((s) => setStatus(s))
      .catch(() => setStatus(null));
    return () => ac.abort();
  }, []);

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

  const send = useCallback(
    async (value: string) => {
      const message = value.trim();
      if (!message || sending) return;
      setInput("");
      setSending(true);
      setMessages((m) => [...m, { id: nextId.current++, role: "user", text: message }]);
      try {
        const reply = await sendChat(message);
        setMessages((m) => [
          ...m,
          { id: nextId.current++, role: "assistant", text: reply?.reply?.trim() || "I don't have an answer for that yet — try rephrasing." },
        ]);
      } catch (e) {
        // Drop the optimistic bubble and restore the draft so sending again retries.
        setMessages((m) => m.slice(0, -1));
        setInput(message);
        toast.danger("Couldn't reach the assistant", {
          description: e instanceof ApiError ? e.message : "Please try again.",
        });
      } finally {
        setSending(false);
      }
    },
    [sending]
  );

  const isAI = status !== null && status.configured;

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
            className="fixed bottom-24 right-4 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
            style={{ height: "min(70vh, 560px)" }}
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
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
              {messages.map((m) => (
                <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                      m.role === "user"
                        ? "rounded-br-md bg-primary text-white"
                        : "rounded-bl-md bg-muted text-foreground"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start" role="status">
                  <span className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                    <span className="sr-only">The assistant is typing</span>
                    Typing…
                  </span>
                </div>
              )}
            </div>

            {/* Suggestion chips (only before the first question) */}
            {messages.length <= 1 && !sending && (
              <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {s}
                  </button>
                ))}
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
                placeholder="Ask about buying, selling, refunds…"
                autoComplete="off"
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
