"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type StatusResp =
    | { connected: false }
    | { connected: true; tenantSlug: string; user_id: string | number | null; expires_at: number | null };

type RangeKey = "today" | "7d" | "month" | "year";

type ReportResp =
    | { ok: false; error?: string }
    | {
        ok: true;
        tenantSlug: string;
        range: { key: RangeKey; startISO: string; endISO: string };
        totalRange: number;
        countApproved: number;
        ticketMedio: number;
        maisVendidos: Array<{ name: string; count: number; total: number }>;
        totalToday: number;
        totalMonth: number;
        rawCount: number;
    };

type LocalPayment = {
    draftId: string;
    tenantSlug: string;
    status: string;
    paymentId: string | null;
    amount: number | null;

    createdAt: number | null;
    updatedAt: number | null;

    mpCreatedAt?: number | null;
    mpApprovedAt?: number | null;
};

function toNumberOrNull(v: any): number | null {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string") {
        const t = v.trim();
        if (!t) return null;
        const n = Number(t);
        return Number.isFinite(n) ? n : null;
    }
    return null;
}

function normalizePayment(raw: any): LocalPayment | null {
    if (!raw) return null;

    const draftId = String(raw.draftId ?? raw.draft_id ?? "").trim();
    const tenantSlug = String(raw.tenantSlug ?? raw.tenant_slug ?? "").trim();
    if (!draftId || !tenantSlug) return null;

    const paymentIdRaw = raw.paymentId ?? raw.payment_id ?? null;
    const paymentId = paymentIdRaw != null && String(paymentIdRaw).trim() ? String(paymentIdRaw).trim() : null;

    const amount = toNumberOrNull(raw.amount ?? raw.amount_value ?? null);

    const createdAt = toNumberOrNull(raw.createdAt ?? raw.created_at ?? null);
    const updatedAt = toNumberOrNull(raw.updatedAt ?? raw.updated_at ?? null);

    const mpCreatedAt = toNumberOrNull(raw.mpCreatedAt ?? raw.mp_created_at ?? null);
    const mpApprovedAt = toNumberOrNull(raw.mpApprovedAt ?? raw.mp_approved_at ?? null);

    const status = String(raw.status ?? "pending").toLowerCase();

    return { draftId, tenantSlug, status, paymentId, amount, createdAt, updatedAt, mpCreatedAt, mpApprovedAt };
}

function isApprovedStatus(s: string) {
    const v = String(s || "").toLowerCase();
    return v === "approved" || v === "paid" || v === "pago";
}

function startOfDay(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function startOfMonth(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), 1);
}
function startOfYear(d: Date) {
    return new Date(d.getFullYear(), 0, 1);
}
function addDays(d: Date, delta: number) {
    return new Date(d.getTime() + delta * 24 * 60 * 60 * 1000);
}
function pickRange(range: RangeKey) {
    const now = new Date();
    const todayStart = startOfDay(now);

    if (range === "today") return { start: todayStart, end: addDays(todayStart, 1) };
    if (range === "7d") return { start: addDays(todayStart, -6), end: addDays(todayStart, 1) };
    if (range === "month") return { start: startOfMonth(now), end: addDays(todayStart, 1) };
    return { start: startOfYear(now), end: addDays(todayStart, 1) };
}

function pickLocalTimeMs(p: LocalPayment): number | null {
    const t = p.mpApprovedAt ?? p.mpCreatedAt ?? p.createdAt ?? p.updatedAt ?? null;
    return typeof t === "number" && Number.isFinite(t) ? t : null;
}

export default function PagamentosPage() {
    const tenantSlug = useMemo(() => {
        if (typeof window === "undefined") return "cliente-teste";
        const url = new URL(window.location.href);
        return (url.searchParams.get("tenant") || "cliente-teste").trim();
    }, []);

    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState<StatusResp | null>(null);
    const [err, setErr] = useState("");

    const [range, setRange] = useState<RangeKey>("month");
    const [reportLoading, setReportLoading] = useState(false);
    const [report, setReport] = useState<ReportResp | null>(null);
    const [reportErr, setReportErr] = useState("");

    const [localLoading, setLocalLoading] = useState(false);
    const [localErr, setLocalErr] = useState("");
    const [localPayments, setLocalPayments] = useState<LocalPayment[]>([]);

    const reportReqIdRef = useRef(0);
    const localReqIdRef = useRef(0);

    async function refresh() {
        setErr("");
        setLoading(true);

        try {
            const res = await fetch(`/api/mercadopago/status?tenant=${encodeURIComponent(tenantSlug)}`, {
                cache: "no-store",
            });
            const data = (await res.json()) as StatusResp & { error?: string };

            if (!res.ok) throw new Error((data as any)?.error ?? "Falha ao consultar status.");

            setStatus(data);
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao consultar status.");
            setStatus({ connected: false });
        } finally {
            setLoading(false);
        }
    }

    async function refreshReport(nextRange?: RangeKey) {
        const r = nextRange ?? range;
        const reqId = ++reportReqIdRef.current;

        setReportErr("");
        setReportLoading(true);

        try {
            const res = await fetch(
                `/api/payments/report?tenant=${encodeURIComponent(tenantSlug)}&range=${encodeURIComponent(r)}`,
                { cache: "no-store" }
            );

            const data = (await res.json()) as ReportResp & { error?: string };

            const key = (data as any)?.range?.key;
            if (key && key !== r) return;
            if (reqId !== reportReqIdRef.current) return;

            if (!res.ok || !data || (data as any).ok !== true) {
                throw new Error((data as any)?.error ?? "Falha ao carregar relatório.");
            }

            setReport(data as ReportResp);
        } catch (e: any) {
            if (reqId !== reportReqIdRef.current) return;
            setReportErr(e?.message ?? "Erro ao carregar relatório.");
            setReport({ ok: false, error: e?.message ?? "Erro" });
        } finally {
            if (reqId === reportReqIdRef.current) setReportLoading(false);
        }
    }

    async function refreshLocal() {
        const reqId = ++localReqIdRef.current;

        setLocalErr("");
        setLocalLoading(true);

        try {
            const res = await fetch(`/api/payments/list?tenant=${encodeURIComponent(tenantSlug)}`, {
                cache: "no-store",
            });

            if (reqId !== localReqIdRef.current) return;

            if (!res.ok) throw new Error(`Histórico local indisponível (HTTP ${res.status}).`);

            const data = await res.json();
            const rows = Array.isArray(data?.payments) ? data.payments : [];
            const norm = rows.map(normalizePayment).filter(Boolean) as LocalPayment[];

            const filtered = norm.filter((p) => p.tenantSlug === tenantSlug);
            if (reqId !== localReqIdRef.current) return;

            setLocalPayments(filtered);
        } catch (e: any) {
            if (reqId !== localReqIdRef.current) return;
            setLocalErr(e?.message ?? "Erro ao carregar histórico local.");
            setLocalPayments([]);
        } finally {
            if (reqId === localReqIdRef.current) setLocalLoading(false);
        }
    }

    useEffect(() => {
        refresh();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tenantSlug]);

    useEffect(() => {
        if (status?.connected === true) {
            refreshReport(range);
            refreshLocal();
        } else {
            setReport(null);
            setReportErr("");
            setLocalPayments([]);
            setLocalErr("");
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status?.connected]);

    useEffect(() => {
        if (status?.connected === true) refreshReport(range);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [range]);

    const connectUrl = `/api/mercadopago/connect?tenant=${encodeURIComponent(tenantSlug)}`;
    const connected = status?.connected === true;

    const exp =
        connected && status && "expires_at" in status && status.expires_at
            ? new Date(status.expires_at).toLocaleString("pt-BR")
            : null;

    const rangeLabel: Record<RangeKey, string> = {
        today: "Hoje",
        "7d": "Últimos 7 dias",
        month: "Este mês",
        year: "Este ano",
    };

    const showMp = (report as any)?.ok === true && (report as any)?.range?.key === range;

    const { start: localStart, end: localEnd } = pickRange(range);
    const localPaymentsInRange = localPayments.filter((p) => {
        const ms = pickLocalTimeMs(p);
        if (!ms) return false;
        const d = new Date(ms);
        return d >= localStart && d < localEnd;
    });

    const localApproved = localPaymentsInRange.filter((p) => isApprovedStatus(p.status));
    const localTotalApproved = localApproved.reduce((acc, p) => acc + (p.amount ?? 0), 0);
    const localTicket = localApproved.length ? localTotalApproved / localApproved.length : 0;

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={box}>
                <h1 style={{ marginTop: 0 }}>Pagamentos</h1>
                <p style={{ opacity: 0.85, marginTop: 6 }}>
                    Cliente atual (tenant): <b>{tenantSlug}</b>
                </p>
                <p style={{ opacity: 0.65, marginTop: 6, fontSize: 12 }}>
                    (Por enquanto esse tenant está fixo. Depois o login define automaticamente.)
                </p>
            </div>

            <div style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 950, fontSize: 16 }}>Mercado Pago</div>
                        <div style={{ opacity: 0.8, marginTop: 6, fontSize: 13 }}>
                            Conecte sua conta para receber pagamentos no seu próprio Mercado Pago.
                        </div>

                        <div style={{ marginTop: 10 }}>
                            {loading ? (
                                <span style={pill("rgba(255,255,255,0.16)")}>Verificando…</span>
                            ) : connected ? (
                                <span style={pill("rgba(34,197,94,0.20)")}>Conectado ✅</span>
                            ) : (
                                <span style={pill("rgba(248,113,113,0.20)")}>Não conectado</span>
                            )}
                        </div>

                        {!loading && connected && status && "user_id" in status ? (
                            <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75, lineHeight: 1.35 }}>
                                {status.user_id ? (
                                    <div>
                                        <b>ID da conta:</b> {status.user_id}
                                    </div>
                                ) : null}
                                {exp ? (
                                    <div>
                                        <b>Expira em:</b> {exp}
                                    </div>
                                ) : null}
                            </div>
                        ) : null}

                        {err ? (
                            <div style={{ marginTop: 10, color: "rgba(248,113,113,0.95)", fontWeight: 900, fontSize: 12 }}>
                                {err}
                            </div>
                        ) : null}
                    </div>

                    <div style={{ display: "grid", gap: 10, justifyItems: "end" }}>
                        <a href={connectUrl} style={btnPrimary}>
                            {connected ? "Reconectar" : "Conectar"}
                        </a>

                        <button onClick={refresh} style={btnGhost} disabled={loading}>
                            Atualizar
                        </button>
                    </div>
                </div>

                <div style={{ marginTop: 12, fontSize: 12, opacity: 0.65 }}>
                    Agora o pagamento do booking usa o token do tenant <b>{tenantSlug}</b>. ✅
                </div>
            </div>

            <div style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <div>
                        <div style={{ fontWeight: 950, fontSize: 16 }}>Dashboard financeiro</div>
                        <div style={{ opacity: 0.8, marginTop: 6, fontSize: 13 }}>
                            Período: <b>{rangeLabel[range]}</b>
                            {showMp ? (
                                <span style={{ opacity: 0.75 }}>
                                    {" "}
                                    • ({(report as any).range.startISO} → {(report as any).range.endISO})
                                </span>
                            ) : null}
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button onClick={() => setRange("today")} style={filterBtn(range === "today")}>
                            Hoje
                        </button>
                        <button onClick={() => setRange("7d")} style={filterBtn(range === "7d")}>
                            7 dias
                        </button>
                        <button onClick={() => setRange("month")} style={filterBtn(range === "month")}>
                            Mês
                        </button>
                        <button onClick={() => setRange("year")} style={filterBtn(range === "year")}>
                            Ano
                        </button>

                        <button onClick={() => refreshReport(range)} style={btnGhost} disabled={!connected || reportLoading}>
                            {reportLoading ? "Atualizando..." : "Atualizar"}
                        </button>

                        <button onClick={refreshLocal} style={btnGhost} disabled={!connected || localLoading}>
                            {localLoading ? "Histórico..." : "Atualizar histórico"}
                        </button>
                    </div>
                </div>

                {!connected ? (
                    <div style={{ marginTop: 12, fontSize: 13, opacity: 0.85 }}>
                        Conecte sua conta do Mercado Pago para liberar o dashboard.
                    </div>
                ) : null}

                {reportErr ? (
                    <div style={{ marginTop: 12, color: "rgba(248,113,113,0.95)", fontWeight: 900, fontSize: 12 }}>
                        {reportErr}
                    </div>
                ) : null}

                {connected ? (
                    <div style={{ marginTop: 14, display: "grid", gap: 14 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12 }}>
                            <MetricCard
                                title={`Total (${rangeLabel[range]})`}
                                value={formatBRL(showMp ? (report as any).totalRange : localTotalApproved)}
                                subtitle={showMp ? "Pagamentos aprovados (MP)" : "Aprovados (histórico local)"}
                            />
                            <MetricCard
                                title="Ticket médio"
                                value={formatBRL(showMp ? (report as any).ticketMedio : localTicket)}
                                subtitle={showMp ? "Média por pagamento (MP)" : "Média (histórico local)"}
                            />
                            <MetricCard
                                title="Vendas aprovadas"
                                value={String(showMp ? (report as any).countApproved : localApproved.length)}
                                subtitle={showMp ? "Quantidade (limit 100)" : "Quantidade (local)"}
                            />
                            <MetricCard
                                title="Debug"
                                value={String(showMp ? (report as any).rawCount : localPaymentsInRange.length)}
                                subtitle={showMp ? "pagamentos retornados pelo MP" : "pagamentos no DB (range)"}
                            />
                        </div>

                        <div style={{ display: "grid", gap: 10 }}>
                            <div style={{ fontWeight: 950, marginTop: 4 }}>Serviços mais vendidos</div>

                            {Array.isArray(showMp ? (report as any).maisVendidos : []) &&
                                (showMp ? (report as any).maisVendidos : []).length ? (
                                <div style={{ display: "grid", gap: 10 }}>
                                    {((report as any).maisVendidos as any[]).map((s) => (
                                        <div key={s.name} style={topRow}>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                    {s.name}
                                                </div>
                                                <div style={{ opacity: 0.7, fontSize: 12 }}>
                                                    {s.count} venda(s) • Total: {formatBRL(s.total ?? 0)}
                                                </div>
                                            </div>
                                            <div style={badge}>{s.count}x</div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div style={{ fontSize: 13, opacity: 0.8 }}>
                                    Ainda não existem pagamentos aprovados nesse período.
                                </div>
                            )}
                        </div>

                        <div style={{ display: "grid", gap: 10 }}>
                            <div style={{ fontWeight: 950, marginTop: 4 }}>Histórico local (DB)</div>

                            {localErr ? (
                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                    {localErr} <span style={{ opacity: 0.75 }}>(se você ainda não criou /api/payments/list, é normal)</span>
                                </div>
                            ) : null}

                            {localLoading ? (
                                <div style={{ fontSize: 13, opacity: 0.8 }}>Carregando histórico...</div>
                            ) : localPaymentsInRange.length ? (
                                <div style={{ display: "grid", gap: 10 }}>
                                    {localPaymentsInRange.slice(0, 20).map((p) => {
                                        const ok = isApprovedStatus(p.status);
                                        const valueLabel = p.amount == null ? "—" : formatBRL(p.amount);
                                        return (
                                            <div key={p.draftId} style={topRow}>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        Draft: {p.draftId}
                                                    </div>
                                                    <div style={{ opacity: 0.7, fontSize: 12 }}>
                                                        Status:{" "}
                                                        <b style={{ color: ok ? "#22c55e" : "#facc15" }}>{p.status.toUpperCase()}</b>
                                                        {" • "}
                                                        Valor: {valueLabel}
                                                        {" • "}
                                                        PaymentId: {p.paymentId ?? "—"}
                                                    </div>
                                                </div>
                                                <div style={badge}>{ok ? "OK" : "..."}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div style={{ fontSize: 13, opacity: 0.8 }}>
                                    Nenhum pagamento encontrado no banco para esse tenant nesse período.
                                </div>
                            )}
                        </div>

                        <div style={{ fontSize: 12, opacity: 0.65, lineHeight: 1.4 }}>
                            Observação: modo MVP (até 100 pagamentos aprovados). Quando colocarmos banco, vira histórico completo + gráficos.
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}

function MetricCard({ title, value, subtitle }: { title: string; value: string; subtitle?: string }) {
    return (
        <div style={metricCard}>
            <div style={{ fontSize: 12, opacity: 0.7, fontWeight: 900 }}>{title}</div>
            <div style={{ marginTop: 8, fontSize: 20, fontWeight: 950 }}>{value}</div>
            {subtitle ? <div style={{ marginTop: 6, fontSize: 12, opacity: 0.65 }}>{subtitle}</div> : null}
        </div>
    );
}

function formatBRL(v: number) {
    try {
        return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
    } catch {
        return `R$ ${Number(v || 0).toFixed(2)}`;
    }
}

/* styles */
const box: React.CSSProperties = {
    borderRadius: 16,
    background: "rgba(255,255,255,0.06)",
    padding: 16,
};

const card: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.35)",
    padding: 14,
};

function pill(bg: string): React.CSSProperties {
    return {
        display: "inline-block",
        padding: "6px 10px",
        borderRadius: 999,
        background: bg,
        border: "1px solid rgba(255,255,255,0.12)",
        fontWeight: 950,
        fontSize: 12,
    };
}

const btnPrimary: React.CSSProperties = {
    display: "inline-block",
    padding: "10px 12px",
    borderRadius: 12,
    background: "#22c55e",
    color: "#05210f",
    textDecoration: "none",
    fontWeight: 950,
};

const btnGhost: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.15)",
    background: "rgba(0,0,0,0.2)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
};

function filterBtn(active: boolean): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 12,
        border: active ? "1px solid rgba(34,197,94,0.65)" : "1px solid rgba(255,255,255,0.15)",
        background: active ? "rgba(34,197,94,0.16)" : "rgba(0,0,0,0.2)",
        color: "white",
        cursor: "pointer",
        fontWeight: 950,
    };
}

const metricCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    padding: 14,
};

const topRow: React.CSSProperties = {
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.25)",
    padding: 12,
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
};

const badge: React.CSSProperties = {
    borderRadius: 999,
    padding: "6px 10px",
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(34,197,94,0.16)",
    fontWeight: 950,
    fontSize: 12,
};