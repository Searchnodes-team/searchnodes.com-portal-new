"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { ClientMessage, ClientRequest, ClientRequestStatus } from "@/lib/client-requests";
import {
  assignClientRequestAction,
  getClientRequestMessages,
  postTeamMessageAction,
  setClientRequestSheetNameAction,
  updateClientRequestStatusAction,
} from "@/lib/client-requests";
import { Badge } from "@/components/badge";

const STATUS_OPTIONS: ClientRequestStatus[] = ["New", "Assigned", "In talks", "Won", "Lost"];

interface RequestsInboxProps {
  requests: ClientRequest[];
  /** Registered sales accounts' salesPersonName values — admin only. */
  salesPeople: string[];
  canAssign: boolean;
}

export default function RequestsInbox({ requests, salesPeople, canAssign }: RequestsInboxProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(requests[0]?.id ?? null);
  const [messages, setMessages] = useState<ClientMessage[]>([]);
  const [messagesForId, setMessagesForId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();
  const [sheetName, setSheetName] = useState("");
  const [sheetNameFor, setSheetNameFor] = useState<string | null>(null);
  const [sheetNameSaved, setSheetNameSaved] = useState(false);

  const selected = requests.find((r) => r.id === selectedId) ?? null;
  const loadingMessages = selectedId !== null && selectedId !== messagesForId;

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    getClientRequestMessages(selectedId).then((msgs) => {
      if (cancelled) return;
      setMessages(msgs);
      setMessagesForId(selectedId);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  if (selected && sheetNameFor !== selected.id) {
    setSheetName(selected.sheetClientName ?? "");
    setSheetNameFor(selected.id);
    setSheetNameSaved(false);
  }

  function handleSaveSheetName() {
    if (!selected) return;
    startTransition(async () => {
      const res = await setClientRequestSheetNameAction(selected.id, sheetName);
      setSheetNameSaved(res.ok);
      router.refresh();
    });
  }

  function handleAssign(requestId: string, salesPerson: string) {
    startTransition(async () => {
      await assignClientRequestAction(requestId, salesPerson);
      router.refresh();
    });
  }

  function handleStatus(requestId: string, status: ClientRequestStatus) {
    startTransition(async () => {
      await updateClientRequestStatusAction(requestId, status);
      router.refresh();
    });
  }

  async function handleSend() {
    if (!selectedId || !body.trim()) return;
    const text = body;
    setBody("");
    const res = await postTeamMessageAction(selectedId, text);
    if (res.ok) {
      const fresh = await getClientRequestMessages(selectedId);
      setMessages(fresh);
    }
  }

  if (requests.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-400">
        No client requests yet. Once someone submits one from the public catalog, it&apos;ll show up here.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[22rem_1fr]">
      <div className="space-y-2 overflow-y-auto lg:max-h-[70vh]">
        {requests.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelectedId(r.id)}
            className={clsx(
              "w-full rounded-lg border px-4 py-3 text-left transition",
              r.id === selectedId
                ? "border-brand-400 bg-brand-50"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-800">{r.fullName}</span>
              <Badge>{r.status}</Badge>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{r.email}</div>
            <div className="mt-1 text-xs text-slate-400">
              {r.items.length} site{r.items.length === 1 ? "" : "s"} · $
              {r.items.reduce((s, i) => s + i.price, 0)}
              {r.assignedTo ? ` · ${r.assignedTo}` : ""}
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">{selected.fullName}</h2>
              <p className="text-sm text-slate-500">
                {selected.email}
                {selected.company ? ` · ${selected.company}` : ""}
                {selected.country ? ` · ${selected.country}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selected.status}
                disabled={pending}
                onChange={(e) => handleStatus(selected.id, e.target.value as ClientRequestStatus)}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {canAssign && (
                <select
                  value={selected.assignedTo ?? ""}
                  disabled={pending}
                  onChange={(e) => handleAssign(selected.id, e.target.value)}
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                >
                  <option value="">Assign to…</option>
                  {salesPeople.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {canAssign && (
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <label className="shrink-0 text-xs font-medium text-slate-500" htmlFor="sheet-client-name">
                Orders-sheet &quot;Client&quot; value
              </label>
              <input
                id="sheet-client-name"
                value={sheetName}
                onChange={(e) => {
                  setSheetName(e.target.value);
                  setSheetNameSaved(false);
                }}
                placeholder="Exact value from the Client column, e.g. Osman"
                className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={handleSaveSheetName}
                disabled={pending}
                className="shrink-0 rounded-md bg-slate-700 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800"
              >
                {sheetNameSaved ? "Saved" : "Save"}
              </button>
            </div>
          )}
          {canAssign && (
            <p className="mt-1 text-[11px] text-slate-400">
              Set this once the request is Won to show the client their real Live Links &amp; Billing from the
              Orders sheet — leave it blank until you&apos;ve confirmed the exact name, since a wrong value would
              show them someone else&apos;s data.
            </p>
          )}

          {selected.notes && (
            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
              {selected.notes}
            </div>
          )}

          <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {selected.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-slate-700">{item.domain}</div>
                  <div className="truncate text-xs text-slate-400">
                    {item.niche} · DA {item.da} · DR {item.dr} → {item.targetUrl || "no target URL"} (
                    {item.anchorText || "no anchor"})
                  </div>
                </div>
                <div className="shrink-0 font-medium text-slate-700">${item.price}</div>
              </div>
            ))}
          </div>

          <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">Conversation</h3>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
            {loadingMessages && <p className="text-xs text-slate-400">Loading…</p>}
            {!loadingMessages && messages.length === 0 && (
              <p className="text-xs text-slate-400">No messages yet.</p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={m.senderRole === "client" ? "" : "text-right"}>
                <div
                  className={clsx(
                    "inline-block max-w-[85%] rounded-lg px-3 py-1.5 text-left text-sm",
                    m.senderRole === "client" ? "bg-white text-slate-700" : "bg-brand-600 text-white"
                  )}
                >
                  {m.body}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {m.senderRole === "client" ? selected.fullName : m.senderName || "Team"}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSend();
              }}
              placeholder="Reply to this client…"
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={handleSend}
              className="shrink-0 rounded-md bg-brand-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
