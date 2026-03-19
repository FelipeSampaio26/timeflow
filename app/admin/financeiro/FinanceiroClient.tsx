"use client";

import { useEffect, useMemo, useState } from "react";

type Tenant = {
    id: string;
    name: string;
    slug: string;
    siteConfigJson?: any;
    businessType?: string | null;
};

type Status = "em_dia" | "em_atraso" | "desativado";

export default function FinanceiroClient() {
    const ADMIN_KEY = process.env.NEXT_PUBLIC_ADMIN_KEY_FOR_DEV || "";

    const [tenants, setTenants] = useState<Tenant[]>([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<"todos" | "em_dia" | "em_atraso">("todos");
    const [query, setQuery] = useState("");

    async function loadTenants() {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/tenants", {
                headers: { "x-admin-key": ADMIN_KEY },
                cache: "no-store",
            });
            const data = await res.json().catch(() => ({}));
            setTenants(Array.isArray(data?.tenants) ? data.tenants : []);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadTenants();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function calcStatus(t: Tenant): Status {
        const site = t.siteConfigJson ?? {};
        const billing = site?.adminBilling ?? {};
        const ativo = site?.adminActive !== false;
        if (!ativo) return "desativado";

        const saved = String(billing?.status ?? "");
        if (saved === "em_dia") return "em_dia";
        if (saved === "em_atraso") return "em_atraso";

        const dueDay = Number(billing?.dueDay ?? 5);
        const today = new Date().getDate();
        return today > dueDay ? "em_atraso" : "em_dia";
    }

    function money(v: any) {
        const n = Number(String(v ?? "").replace(",", "."));
        if (!Number.isFinite(n)) return "R$ 0,00";
        return "R$ " + n.toFixed(2).replace(".", ",");
    }

    function monthKey(d = new Date()) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        return `${y}-${m}`;
    }

    async function patchTenant(slug: string, payload: any) {
        const res = await fetch(`/api/admin/tenants/${encodeURIComponent(slug)}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "x-admin-key": ADMIN_KEY,
            },
            body: JSON.stringify({ slug, ...payload }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error ?? "Falha ao salvar");
        return data;
    }

    async function marcarPago(t: Tenant) {
        const site = t.siteConfigJson ?? {};
        const billing = site?.adminBilling ?? {};
        const valor = Number(billing?.recurringValue ?? 0);

        const paidAt = new Date().toISOString();
        const key = monthKey();

        const payments: any[] = Array.isArray(billing?.payments) ? billing.payments : [];

        const exists = payments.some((p) => String(p?.month) === key);
        const nextPayments = exists
            ? payments.map((p) => (String(p?.month) === key ? { ...p, amount: valor, paidAt } : p))
            : [{ month: key, amount: valor, paidAt }, ...payments];

        const newSite = {
            ...site,
            adminBilling: {
                ...billing,
                status: "em_dia",
                lastPaymentAt: paidAt,
                payments: nextPayments,
            },
        };

        await patchTenant(t.slug, {
            name: t.name,
            businessType: t.businessType ?? null,
            siteConfigJson: newSite,
        });

        await loadTenants();
    }

    async function marcarAtraso(t: Tenant) {
        const site = t.siteConfigJson ?? {};
        const billing = site?.adminBilling ?? {};
        const newSite = {
            ...site,
            adminBilling: {
                ...billing,
                status: "em_atraso",
            },
        };

        await patchTenant(t.slug, {
            name: t.name,
            businessType: t.businessType ?? null,
            siteConfigJson: newSite,
        });

        await loadTenants();
    }

    function csvExport(rows: Tenant[]) {
        const header = [
            "slug",
            "nome",
            "plano",
            "recorrencia",
            "vencimento_dia",
            "status",
            "ultimo_pagamento",
        ];

        const lines = rows.map((t) => {
            const site = t.siteConfigJson ?? {};
            const billing = site?.adminBilling ?? {};
            const st = calcStatus(t);
            return [
                esc(t.slug),
                esc(t.name),
                esc(billing?.plan ?? ""),
                esc(String(billing?.recurringValue ?? "")),
                esc(String(billing?.dueDay ?? "")),
                esc(st),
                esc(String(billing?.lastPaymentAt ?? "")),
            ].join(",");
        });

        const csv = [header.join(","), ...lines].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = `timeflow-financeiro-${monthKey()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function esc(v: string) {
        const s = String(v ?? "");
        if (s.includes(",") || s.includes('"') || s.includes("\n")) {
            return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
    }

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        return tenants.filter((t) => {
            const st = calcStatus(t);
            if (st === "desativado") return false;

            if (filter !== "todos" && st !== filter) return false;

            if (!q) return true;
            return (
                String(t.name ?? "").toLowerCase().includes(q) ||
                String(t.slug ?? "").toLowerCase().includes(q)
            );
        });
    }, [tenants, filter, query]);

    const resumo = useMemo(() => {
        let faturamento = 0;
        let receber = 0;
        let pagantes = 0;

        filtered.forEach((t) => {
            const site = t.siteConfigJson ?? {};
            const billing = site?.adminBilling ?? {};
            const ativo = site?.adminActive !== false;
            const valor = Number(billing?.recurringValue ?? 0);

            if (ativo) {
                faturamento += valor;
                pagantes++;
            }

            if (calcStatus(t) === "em_atraso") receber += valor;
        });

        return { faturamento, receber, pagantes };
    }, [filtered]);

    const chart = useMemo(() => {
        const map = new Map<string, number>();

        tenants.forEach((t) => {
            const billing = (t.siteConfigJson ?? {})?.adminBilling ?? {};
            const payments: any[] = Array.isArray(billing?.payments) ? billing.payments : [];
            payments.forEach((p) => {
                const k = String(p?.month ?? "");
                const a = Number(p?.amount ?? 0);
                if (!k) return;
                map.set(k, (map.get(k) ?? 0) + (Number.isFinite(a) ? a : 0));
            });
        });

        const keys = Array.from(map.keys()).sort();
        const last = keys.slice(-6);

        const data = last.map((k) => ({ month: k, total: map.get(k) ?? 0 }));
        const max = Math.max(1, ...data.map((d) => d.total));
        return { data, max };
    }, [tenants]);

    async function sair() {
        await fetch("/api/admin/financeiro/auth", { method: "DELETE" }).catch(() => { });
        window.location.reload();
    }

    return (
        <div style={page}>
            <section style={hero}>
                <div style={heroTop}>
                    <div>
                        <div style={eyebrow}>Financeiro</div>
                        <h2 style={heroTitle}>Visão financeira</h2>
                        <p style={heroDesc}>
                            Controle simples de recorrência, atrasos, histórico e exportação.
                        </p>
                    </div>

                    <div style={heroActions}>
                        <button onClick={() => csvExport(filtered)} style={softButton("neutral")}>
                            Exportar CSV
                        </button>
                        <button onClick={loadTenants} style={softButton("neutral")}>
                            Recarregar
                        </button>
                        <button onClick={sair} style={softButton("danger")}>
                            Sair
                        </button>
                    </div>
                </div>

                <div style={statsGrid} className="financeiro-stats">
                    <StatCard
                        title="Faturamento (filtrado)"
                        value={money(resumo.faturamento)}
                        hint="Soma das recorrências exibidas"
                    />
                    <StatCard
                        title="A receber"
                        value={money(resumo.receber)}
                        hint="Clientes marcados em atraso"
                        tone="danger"
                    />
                    <StatCard
                        title="Clientes pagantes"
                        value={String(resumo.pagantes)}
                        hint="Clientes ativos no filtro"
                    />
                </div>
            </section>

            <section style={sectionBox}>
                <SectionHeader
                    eyebrow="Histórico"
                    title="Pagamentos por mês"
                    description="Baseado nas marcações reais de pagamento."
                />

                <div style={{ marginTop: 14 }}>
                    {chart.data.length === 0 ? (
                        <div style={emptyText}>Sem dados ainda. Marque alguns como pagos.</div>
                    ) : (
                        <div style={chartGrid} className="financeiro-chart">
                            {chart.data.map((d) => {
                                const h = Math.round((d.total / chart.max) * 88) + 12;
                                return (
                                    <div key={d.month} style={barWrap}>
                                        <div style={barArea}>
                                            <div
                                                style={{
                                                    ...barFill,
                                                    height: `${h}%`,
                                                }}
                                                title={`${d.month}: ${money(d.total)}`}
                                            />
                                        </div>
                                        <div style={barValue}>{money(d.total)}</div>
                                        <div style={barLabel}>{d.month}</div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            <section style={sectionBox}>
                <div style={filtersRow} className="financeiro-filters">
                    <input
                        placeholder="Buscar por nome ou slug..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        style={input}
                    />

                    <select value={filter} onChange={(e) => setFilter(e.target.value as any)} style={input}>
                        <option value="todos">Todos</option>
                        <option value="em_dia">Em dia</option>
                        <option value="em_atraso">Em atraso</option>
                    </select>

                    <div style={filtersCount}>
                        {loading ? "Carregando..." : `${filtered.length} cliente(s)`}
                    </div>
                </div>

                <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                    {filtered.map((t) => {
                        const site = t.siteConfigJson ?? {};
                        const billing = site?.adminBilling ?? {};
                        const st = calcStatus(t);

                        return (
                            <div key={t.id} style={rowCard}>
                                <div style={{ minWidth: 0 }}>
                                    <div style={rowTitle}>{t.name}</div>
                                    <div style={rowSub}>slug: {t.slug}</div>

                                    <div style={metaLine}>
                                        <span>
                                            plano: <b style={{ color: "white" }}>{billing?.plan ?? "-"}</b>
                                        </span>
                                        <span style={dot}>•</span>
                                        <span>
                                            valor: <b style={{ color: "white" }}>{money(billing?.recurringValue ?? 0)}</b>
                                        </span>
                                        <span style={dot}>•</span>
                                        <span>
                                            venc.: <b style={{ color: "white" }}>dia {billing?.dueDay ?? 5}</b>
                                        </span>
                                        <span style={dot}>•</span>
                                        <span>
                                            último pagamento:{" "}
                                            <b style={{ color: "white" }}>
                                                {billing?.lastPaymentAt
                                                    ? String(billing.lastPaymentAt).slice(0, 10)
                                                    : "—"}
                                            </b>
                                        </span>
                                    </div>
                                </div>

                                <div style={rowRight}>
                                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                        {st === "em_dia" && <Badge tone="ok">Em dia</Badge>}
                                        {st === "em_atraso" && <Badge tone="bad">Em atraso</Badge>}
                                    </div>

                                    <div style={rowActions}>
                                        <button onClick={() => marcarPago(t)} style={softButton("green")}>
                                            Marcar pago
                                        </button>
                                        <button onClick={() => marcarAtraso(t)} style={softButton("neutral")}>
                                            Marcar atraso
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {filtered.length === 0 && !loading ? (
                    <div style={emptyText}>Nenhum cliente nesse filtro.</div>
                ) : null}
            </section>

            <style jsx global>{`
                @media (max-width: 980px) {
                    .financeiro-stats {
                        grid-template-columns: 1fr !important;
                    }

                    .financeiro-filters {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 720px) {
                    .financeiro-chart {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    }
                }

                @media (max-width: 520px) {
                    .financeiro-chart {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

function StatCard({
    title,
    value,
    hint,
    tone = "neutral",
}: {
    title: string;
    value: string;
    hint?: string;
    tone?: "neutral" | "danger";
}) {
    return (
        <div
            style={{
                ...statCard,
                ...(tone === "danger"
                    ? {
                        border: "1px solid rgba(248,113,113,0.16)",
                        background: "rgba(248,113,113,0.04)",
                    }
                    : {}),
            }}
        >
            <div style={statTitle}>{title}</div>
            <div style={statValue}>{value}</div>
            {hint ? <div style={statHint}>{hint}</div> : null}
        </div>
    );
}

function SectionHeader({
    eyebrow,
    title,
    description,
}: {
    eyebrow: string;
    title: string;
    description?: string;
}) {
    return (
        <div>
            <div style={sectionEyebrow}>{eyebrow}</div>
            <div style={sectionTitle}>{title}</div>
            {description ? <div style={sectionDesc}>{description}</div> : null}
        </div>
    );
}

function Badge({ tone, children }: { tone: "ok" | "bad"; children: React.ReactNode }) {
    const base: React.CSSProperties = {
        display: "inline-flex",
        alignItems: "center",
        height: 24,
        padding: "0 10px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        fontSize: 12,
        fontWeight: 900,
        color: "rgba(255,255,255,0.92)",
    };

    if (tone === "ok") {
        return (
            <span
                style={{
                    ...base,
                    border: "1px solid rgba(34,197,94,0.22)",
                    background: "rgba(34,197,94,0.08)",
                }}
            >
                {children}
            </span>
        );
    }

    return (
        <span
            style={{
                ...base,
                border: "1px solid rgba(248,113,113,0.22)",
                background: "rgba(248,113,113,0.08)",
            }}
        >
            {children}
        </span>
    );
}

function softButton(tone: "neutral" | "green" | "danger" = "neutral"): React.CSSProperties {
    const base: React.CSSProperties = {
        height: 36,
        padding: "0 14px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        color: "rgba(255,255,255,0.92)",
        cursor: "pointer",
        fontWeight: 900,
        fontSize: 12.5,
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
    };

    if (tone === "green") {
        return {
            ...base,
            border: "1px solid rgba(34,197,94,0.20)",
            background: "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))",
            color: "#05210f",
        };
    }

    if (tone === "danger") {
        return {
            ...base,
            border: "1px solid rgba(248,113,113,0.20)",
            background: "rgba(248,113,113,0.08)",
            color: "#fecaca",
        };
    }

    return base;
}

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
};

const hero: React.CSSProperties = {
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 18,
};

const heroTop: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
    flexWrap: "wrap",
};

const eyebrow: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(226,232,240,0.62)",
};

const heroTitle: React.CSSProperties = {
    margin: "8px 0 0",
    fontSize: 28,
    fontWeight: 1000,
    letterSpacing: -0.8,
    lineHeight: 1.04,
};

const heroDesc: React.CSSProperties = {
    marginTop: 10,
    maxWidth: 760,
    fontSize: 13.5,
    color: "rgba(226,232,240,0.68)",
    lineHeight: 1.55,
};

const heroActions: React.CSSProperties = {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
};

const statsGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 12,
};

const statCard: React.CSSProperties = {
    borderRadius: 16,
    background: "rgba(255,255,255,0.025)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 14,
};

const statTitle: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.72)",
    fontWeight: 800,
};

const statValue: React.CSSProperties = {
    marginTop: 10,
    fontSize: 28,
    fontWeight: 1000,
    letterSpacing: -0.7,
};

const statHint: React.CSSProperties = {
    marginTop: 8,
    fontSize: 12,
    color: "rgba(226,232,240,0.68)",
};

const sectionBox: React.CSSProperties = {
    borderRadius: 20,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 18,
};

const sectionEyebrow: React.CSSProperties = {
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: 900,
    textTransform: "uppercase",
    color: "rgba(148,163,184,0.72)",
};

const sectionTitle: React.CSSProperties = {
    marginTop: 6,
    fontSize: 20,
    fontWeight: 1000,
    letterSpacing: -0.5,
};

const sectionDesc: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12.5,
    color: "rgba(226,232,240,0.68)",
    lineHeight: 1.45,
};

const chartGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
    gap: 12,
};

const barWrap: React.CSSProperties = {
    display: "grid",
    gap: 8,
};

const barArea: React.CSSProperties = {
    height: 140,
    display: "flex",
    alignItems: "flex-end",
};

const barFill: React.CSSProperties = {
    width: "100%",
    borderRadius: 12,
    background: "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(34,197,94,0.24))",
    border: "1px solid rgba(34,197,94,0.18)",
};

const barValue: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    color: "white",
};

const barLabel: React.CSSProperties = {
    fontSize: 11.5,
    color: "rgba(226,232,240,0.62)",
};

const filtersRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 220px auto",
    gap: 12,
    alignItems: "center",
};

const filtersCount: React.CSSProperties = {
    justifySelf: "end",
    color: "rgba(226,232,240,0.62)",
    fontSize: 12.5,
};

const input: React.CSSProperties = {
    padding: "11px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    width: "100%",
};

const rowCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "rgba(255,255,255,0.025)",
    padding: 14,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 14,
    alignItems: "start",
};

const rowTitle: React.CSSProperties = {
    fontWeight: 1000,
    fontSize: 18,
    letterSpacing: -0.3,
};

const rowSub: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12.5,
    color: "rgba(226,232,240,0.62)",
};

const metaLine: React.CSSProperties = {
    marginTop: 10,
    opacity: 0.82,
    fontSize: 12.5,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
};

const dot: React.CSSProperties = {
    opacity: 0.35,
    padding: "0 6px",
};

const rowRight: React.CSSProperties = {
    display: "grid",
    gap: 10,
    justifyItems: "end",
};

const rowActions: React.CSSProperties = {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "flex-end",
};

const emptyText: React.CSSProperties = {
    marginTop: 14,
    color: "rgba(226,232,240,0.68)",
    fontSize: 12.5,
};