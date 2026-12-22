"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ClientMessage } from "@/lib/client-requests";
import { postClientMessageAction } from "@/lib/client-requests";
import { Card, PrimaryButton, inputClass } from "../../ui";

export default function RequestChat({ token, messages }: { token: string; messages: ClientMessage[] }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Lightweight polling so a reply from the sales team shows up without the
  // client needing to manually refresh — no websocket infra needed for this.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 15000);
    return () => clearInterval(id);
  }, [router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send() {
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    const res = await postClientMessageAction(token, body);
    setSending(false);
    if (res.ok) {
      setBody("");
      router.refresh();
    } else {
      setError(res.error ?? "Could not send your message.");
    }
  }

  return (
    <Card className="mt-3 flex flex-col p-4">
      <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="py-6 text-center text-sm text-adv-fg-faint">No messages yet — say hello!</p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={m.senderRole === "client" ? "text-right" : ""}>
            <div
              className={`inline-block max-w-[80%] rounded-xl px-3.5 py-2 text-left text-sm ${
                m.senderRole === "client" ? "bg-brand-500/20 text-adv-fg" : "bg-adv-surface-2 text-adv-fg"
              }`}
            >
              {m.body}
            </div>
            <div className="mt-1 text-[10px] text-adv-fg-faint">
              {m.senderRole === "client" ? "You" : m.senderName || "SearchNodes team"}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <div className="mt-2 text-xs text-rose-300">{error}</div>}

      <div className="mt-3 flex items-center gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Type a message…"
          className={inputClass}
        />
        <PrimaryButton onClick={send} disabled={sending} className="shrink-0 px-5 py-2.5">
          Send
        </PrimaryButton>
      </div>
    </Card>
  );
}
