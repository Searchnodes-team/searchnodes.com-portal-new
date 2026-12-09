"use client";

import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import {
  getOrderPayMonth,
  incentiveFlagEquals,
  isLate,
  isOrderFinished,
} from "@/lib/business-rules";
import { AgeBadge } from "@/components/badge";
import ProcessorGrid from "@/components/processor-grid";
import OrderDetailDrawer from "@/components/order-detail-drawer";
import { updateOrderStatusAction } from "@/lib/order-actions";

interface ProcessorViewProps {
  orders: Order[]; // already stripped of sell price / profit
  processors: string[];
}

const BOARD_COLUMNS = [
  "Not started",
  "Writing article",
  "In progress",
  "Waiting for advance payment",
  "Waiting for new deal",
  "Live",
  "Request rejected",
];

const STATUS_OPTIONS = BOARD_COLUMNS;

export default function ProcessorView({ orders, processors }: ProcessorViewProps) {
  const [processor, setProcessor] = useState("All");
  const [incentiveFilter, setIncentiveFilter] = useState<"All" | "Not paid" | "Paid">("All");
  const [payMonth, setPayMonth] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"board" | "list">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [localEdits, setLocalEdits] = useState<Record<string, Partial<Order>>>({});

  const liveOrders = useMemo(
    () => orders.map((o) => (localEdits[o.orderId] ? { ...o, ...localEdits[o.orderId] } : o)),
    [orders, localEdits]
  );

  function applyLocalEdit(orderId: string, patch: Partial<Order>) {
    setLocalEdits((prev) => ({ ...prev, [orderId]: { ...prev[orderId], ...patch } }));
  }

  const processorOrders = useMemo(
    () => liveOrders.filter((o) => processor === "All" || o.processor === processor),
    [liveOrders, processor]
  );

  const payMonthOptions = useMemo(() => {
    const labels = new Set<string>();
    processorOrders.forEach((o) => {
      const pm = getOrderPayMonth(o, "processor");
      if (pm) labels.add(pm.label);
    });
    return ["All", ...Array.from(labels)];
  }, [processorOrders]);

  const filtered = useMemo(() => {
    return processorOrders.filter((o) => {
      if (payMonth !== "All") {
        const pm = getOrderPayMonth(o, "processor");
        if (!pm || pm.label !== payMonth) return false;
      }
      if (incentiveFilter !== "All") {
        if (!incentiveFlagEquals(o.processorIncentivePaidFlag, incentiveFilter)) return false;
      }
      if (search) {
        const haystack = `${o.orderId} ${o.client} ${o.website} ${o.processor}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [processorOrders, payMonth, incentiveFilter, search]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => {
        acc.cost += o.costPrice;
        acc.incentivePkr += o.incentivePkr;
        if (!isOrderFinished(o)) acc.active += 1;
        if (isLate(o)) acc.late += 1;
        if (!incentiveFlagEquals(o.processorIncentivePaidFlag, "Paid")) {
          acc.incentivePending += o.incentivePkr;
        }
        return acc;
      },
      { cost: 0, incentivePkr: 0, active: 0, late: 0, incentivePending: 0 }
    );
  }, [filtered]);

  const columns = useMemo(() => {
    const byStatus = new Map<string, Order[]>();
    BOARD_COLUMNS.forEach((s) => byStatus.set(s, []));
    filtered.forEach((o) => {
      const key = BOARD_COLUMNS.includes(o.processingStatus) ? o.processingStatus : "Other";
      if (!byStatus.has(key)) byStatus.set(key, []);
      byStatus.get(key)!.push(o);
    });
    return Array.from(byStatus.entries());
  }, [filtered]);

  const selected = selectedId ? filtered.find((o) => o.orderId === selectedId) ?? null : null;

  return (
    <div>
      {/* Stat tiles */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TotalCard label="Active orders" value={totals.active.toLocaleString()} />
        <TotalCard
          label="Late (>5d)"
          value={totals.late.toLocaleString()}
          tone={totals.late > 0 ? "danger" : "default"}
        />
        <TotalCard label="Cost total" value={`$${totals.cost.toLocaleString()}`} />
        <TotalCard label="Incentive pending" value={`₨${totals.incentivePending.toLocaleString()}`} />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order, client, site…"
          className="w-64 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
        {processors.length > 1 && (
          <select
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="All">All processors</option>
            {processors.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        )}
        <select
          value={payMonth}
          onChange={(e) => setPayMonth(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          {payMonthOptions.map((m) => (
            <option key={m} value={m}>
              {m === "All" ? "All pay months" : m}
            </option>
          ))}
        </select>
        <select
          value={incentiveFilter}
          onChange={(e) => setIncentiveFilter(e.target.value as typeof incentiveFilter)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="All">All incentive statuses</option>
          <option value="Not paid">Incentive: Not paid</option>
          <option value="Paid">Incentive: Paid</option>
        </select>

        <div className="ml-auto flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          <ViewToggleButton active={view === "board"} onClick={() => setView("board")}>
            Board
          </ViewToggleButton>
          <ViewToggleButton active={view === "list"} onClick={() => setView("list")}>
            List
          </ViewToggleButton>
        </div>
      </div>

      {view === "board" ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {columns.map(([status, orders]) => (
            <div key={status} className="flex w-72 shrink-0 flex-col rounded-lg bg-slate-100/70">
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-sm font-semibold text-slate-700">{status}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 shadow-sm">
                  {orders.length}
                </span>
              </div>
              <div className="flex flex-col gap-2 px-2 pb-2">
                {orders.map((o) => (
                  <OrderCard
                    key={o.orderId}
                    order={o}
                    onOpen={() => setSelectedId(o.orderId)}
                    onStatusChanged={(status) => applyLocalEdit(o.orderId, { processingStatus: status })}
                  />
                ))}
                {orders.length === 0 && (
                  <div className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-400">
                    No orders
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ProcessorGrid
          orders={filtered}
          statusOptions={STATUS_OPTIONS}
          onSaved={(orderId, patch) => applyLocalEdit(orderId, patch)}
        />
      )}

      {/* Board cards are compact, so clicking one still opens the full detail panel. */}
      {selected && view === "board" && (
        <OrderDetailDrawer
          order={selected}
          showFinancials={false}
          showCostPrice
          canEditStatus
          canEditProcessorFields
          statusOptions={STATUS_OPTIONS}
          onSaved={(patch) => applyLocalEdit(selected.orderId, patch)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

function ViewToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "rounded-md px-3 py-1 text-sm font-medium transition",
        active ? "bg-brand-ink text-white" : "text-slate-500 hover:text-slate-700"
      )}
    >
      {children}
    </button>
  );
}

function OrderCard({
  order,
  onOpen,
  onStatusChanged,
}: {
  order: Order;
  onOpen: () => void;
  onStatusChanged: (status: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const late = isLate(order);

  function handleStatusChange(next: string) {
    startTransition(async () => {
      const res = await updateOrderStatusAction(order.orderId, next);
      if (res.ok) onStatusChanged(next);
    });
  }

  return (
    <div
      onClick={onOpen}
      className={clsx(
        "cursor-pointer rounded-lg border bg-white p-3 shadow-sm transition hover:shadow-md",
        late ? "border-red-200" : "border-slate-200"
      )}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800">{order.orderId}</span>
        <AgeBadge days={order.ageDays} late={late} />
      </div>
      <div className="mb-1 truncate text-sm text-slate-700">{order.client}</div>
      <div className="mb-2 truncate text-xs text-slate-500">{order.website}</div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">${order.costPrice}</span>
        <span className="text-slate-400">{order.dealType}</span>
      </div>
      <div onClick={(e) => e.stopPropagation()}>
        <select
          value={order.processingStatus}
          disabled={pending}
          onChange={(e) => handleStatusChange(e.target.value)}
          className={clsx(
            "w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs",
            pending && "opacity-60"
          )}
        >
          {!STATUS_OPTIONS.includes(order.processingStatus) && (
            <option value={order.processingStatus}>{order.processingStatus}</option>
          )}
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function TotalCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "danger";
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div
        className={clsx(
          "mt-1 text-lg font-semibold",
          tone === "danger" ? "text-red-600" : "text-slate-900"
        )}
      >
        {value}
      </div>
    </div>
  );
}
