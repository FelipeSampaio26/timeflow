"use client";

import { useEffect, useMemo, useState } from "react";

type WebhookLogRow = {
    id: string;
    topic: string;
    action: string;
    resourceId: string;
    eventType: string;
    payload: any;
    createdAt: number;
    createdAtLabel: string;
};

type DebugApiResponse = {
    ok?: boolean;
    total?: number;
    logs?: WebhookLogRow[];
    error?: string;
};

const panel = "rgba(255,255,255,0.03)";
const panelSoft = "rgba(255,255,255,0.022)";
const stroke = "rgba(255,255,255,0.07)";
const muted = "rgba(226,232,240,0.68)";

export default function AdminMercadoPagoPage() {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [logs, setLogs] = useState<WebhookLogRow[]>([]);
    const [limit, setLimit] = useState(50);
    const [search, setSearch] = useState("");
    const [eventFilter, setEventFilter] = useState<"all" | "payment" | "subscription">("all");
    const [selectedLog, setSelectedLog] = useState<WebhookLogRow | null>(null);

    useEffect(() => {
        loadLogs();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [limit]);

    async function loadLogs(silent?: boolean) {
        try {
            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const res = await fetch(`/api/mercadopago/debug?limit=${limit}`, {
                cache: "no-store",
            });

            const data = (await res.json().catch(() => ({}))) as DebugApiResponse;

            if (!res.ok || data?.ok !== true) {
                throw new Error(data?.error ?? "Falha ao carregar logs do Mercado Pago.");
            }

            const nextLogs = Array.isArray(data?.logs) ? data.logs : [];
            setLogs(nextLogs);

            if (selectedLog) {
                const stillExists = nextLogs.find((item) => item.id === selectedLog.id) ?? null;
                setSelectedLog(stillExists);
            }
        } catch (e: any) {
            setError(e?.message ?? "Erro ao carregar logs.");
            setLogs([]);
            setSelectedLog(null);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    const filteredLogs = useMemo(() => {
        const term = search.trim().toLowerCase();

        return logs.filter((log) => {
            const matchesEvent =
                eventFilter === "all" ? true : log.eventType === eventFilter;

            if (!matchesEvent) return false;

            if (!term) return true;

            const haystack = [
                log.id,
                log.topic,
                log.action,
                log.resourceId,
                log.eventType,
                JSON.stringify(log.payload ?? {}),
            ]
                .join(" ")
                .toLowerCase();

            return haystack.includes(term);
        });
    }, [logs, search, eventFilter]);

    const stats = useMemo(() => {
        const paymentCount = logs.filter((log) => log.eventType === "payment").length;
        const subscriptionCount = logs.filter((log) => log.eventType === "subscription").length;
        const lastAt = logs[0]?.createdAtLabel || "—";

        return {
            total: logs.length,
            paymentCount,
            subscriptionCount,
            lastAt,
        };
    }, [logs]);

    return (
        <div style={page}>
            <div aria-hidden style={bgGlow} />

            <section style={hero}>
                <div style={heroTop}>
                    <div>
                        <div style={eyebrow}>Monitoramento</div>
                        <h2 style={heroTitle}>Mercado Pago</h2>
                        <p style={heroDesc}>
                            Acompanhe eventos de pagamento, assinatura, payloads recebidos no webhook e respostas do ecossistema TimeFlow.
                        </p>
                    </div>

                    <div style={heroActions}>
                        <button
                            type="button"
                            onClick={() => loadLogs(true)}
                            style={secondaryBtn}
                            className="tf-btn tf-press"
                        >
                            {refreshing ? "Atualizando..." : "Atualizar"}
                        </button>
                    </div>
                </div>

                {error ? <div style={errorBox}>{error}</div> : null}

                <div style={statsGrid} className="mp-stats-grid">
                    <StatCard title="Eventos carregados" value={String(stats.total)} />
                    <StatCard title="Payments" value={String(stats.paymentCount)} />
                    <StatCard title="Subscriptions" value={String(stats.subscriptionCount)} />
                    <StatCard title="Último evento" value={stats.lastAt} small />
                </div>
            </section>

            <section style={toolbarCard}>
                <div style={toolbarGrid} className="mp-toolbar-grid">
                    <div style={searchWrap}>
                        <span style={searchIcon}>⌕</span>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por topic, action, id, payload..."
                            style={searchInput}
                        />
                    </div>

                    <select
                        value={eventFilter}
                        onChange={(e) =>
                            setEventFilter(e.target.value as "all" | "payment" | "subscription")
                        }
                        style={selectInput}
                    >
                        <option value="all">Todos os eventos</option>
                        <option value="payment">Somente payments</option>
                        <option value="subscription">Somente subscriptions</option>
                    </select>

                    <select
                        value={String(limit)}
                        onChange={(e) => setLimit(Number(e.target.value))}
                        style={selectInput}
                    >
                        <option value="20">20 registros</option>
                        <option value="50">50 registros</option>
                        <option value="100">100 registros</option>
                        <option value="150">150 registros</option>
                    </select>
                </div>
            </section>

            <section style={contentGrid} className="mp-content-grid">
                <div style={listCard}>
                    <div style={sectionHeader}>
                        <div>
                            <div style={sectionEyebrow}>Fila de eventos</div>
                            <div style={sectionTitle}>Logs recebidos</div>
                        </div>

                        <div style={sectionMeta}>
                            {loading ? "Carregando..." : `${filteredLogs.length} registro(s)`}
                        </div>
                    </div>

                    {loading ? (
                        <div style={emptyBox}>Carregando logs do Mercado Pago...</div>
                    ) : filteredLogs.length === 0 ? (
                        <div style={emptyBox}>Nenhum log encontrado com os filtros atuais.</div>
                    ) : (
                        <div style={logList}>
                            {filteredLogs.map((log) => {
                                const active = selectedLog?.id === log.id;
                                return (
                                    <button
                                        key={log.id}
                                        type="button"
                                        onClick={() => setSelectedLog(log)}
                                        style={logRow(active)}
                                        className="tf-btn tf-press"
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <div style={logTopLine}>
                                                <span style={topicBadge(log.topic || "sem-topic")}>
                                                    {log.topic || "sem-topic"}
                                                </span>
                                                <span style={eventTypeBadge(log.eventType)}>
                                                    {log.eventType || "unknown"}
                                                </span>
                                            </div>

                                            <div style={logAction}>
                                                {log.action || "Sem action"}
                                            </div>

                                            <div style={logMeta}>
                                                <span>ID recurso: {log.resourceId || "—"}</span>
                                                <span>•</span>
                                                <span>{log.createdAtLabel || "—"}</span>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div style={detailCard}>
                    <div style={sectionHeader}>
                        <div>
                            <div style={sectionEyebrow}>Inspeção</div>
                            <div style={sectionTitle}>Detalhes do evento</div>
                        </div>
                    </div>

                    {!selectedLog ? (
                        <div style={emptyBox}>
                            Selecione um evento ao lado para visualizar o payload completo.
                        </div>
                    ) : (
                        <div style={{ display: "grid", gap: 14 }}>
                            <div style={detailMetaGrid}>
                                <DetailMini label="Topic" value={selectedLog.topic || "—"} />
                                <DetailMini label="Action" value={selectedLog.action || "—"} />
                                <DetailMini
                                    label="Tipo"
                                    value={selectedLog.eventType || "—"}
                                />
                                <DetailMini
                                    label="Recurso"
                                    value={selectedLog.resourceId || "—"}
                                />
                            </div>

                            <div style={payloadBox}>
                                <div style={payloadHeader}>Payload bruto</div>
                                <pre style={payloadPre}>
                                    {safePrettyJson(selectedLog.payload)}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>
            </section>

            <style jsx global>{`
                .tf-btn {
                    transition: transform 120ms ease, filter 120ms ease, border-color 160ms ease;
                    -webkit-tap-highlight-color: transparent;
                    user-select: none;
                }

                .tf-btn:hover {
                    filter: brightness(1.04);
                    transform: translateY(-1px);
                }

                .tf-press:active {
                    transform: translateY(0px) scale(0.985);
                    filter: brightness(1.01);
                }

                * {
                    -webkit-font-smoothing: antialiased;
                    -moz-osx-font-smoothing: grayscale;
                }

                @media (max-width: 1180px) {
                    .mp-content-grid {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 900px) {
                    .mp-toolbar-grid {
                        grid-template-columns: 1fr !important;
                    }

                    .mp-stats-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    }
                }

                @media (max-width: 560px) {
                    .mp-stats-grid {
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
    small = false,
}: {
    title: string;
    value: string;
    small?: boolean;
}) {
    return (
        <div style={statCard}>
            <div style={statTitle}>{title}</div>
            <div
                style={{
                    ...statValue,
                    fontSize: small ? 16 : 28,
                    lineHeight: small ? 1.35 : 1.05,
                    wordBreak: "break-word",
                }}
            >
                {value}
            </div>
        </div>
    );
}

function DetailMini({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div style={detailMiniCard}>
            <div style={detailMiniLabel}>{label}</div>
            <div style={detailMiniValue}>{value}</div>
        </div>
    );
}

function safePrettyJson(value: any) {
    try {
        return JSON.stringify(value ?? {}, null, 2);
    } catch {
        return "{}";
    }
}

function logRow(active: boolean): React.CSSProperties {
    return {
        width: "100%",
        textAlign: "left",
        borderRadius: 16,
        border: active
            ? "1px solid rgba(34,197,94,0.18)"
            : "1px solid rgba(255,255,255,0.06)",
        background: active ? "rgba(34,197,94,0.08)" : panelSoft,
        color: "white",
        padding: "14px 14px",
        cursor: "pointer",
    };
}

function topicBadge(topic: string): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 24,
        padding: "0 10px",
        borderRadius: 999,
        border: "1px solid rgba(59,130,246,0.20)",
        background: "rgba(59,130,246,0.10)",
        color: "#bfdbfe",
        fontSize: 11.5,
        fontWeight: 900,
        whiteSpace: "nowrap",
    };
}

function eventTypeBadge(kind: string): React.CSSProperties {
    const isSubscription = kind === "subscription";
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 24,
        padding: "0 10px",
        borderRadius: 999,
        border: isSubscription
            ? "1px solid rgba(168,85,247,0.22)"
            : "1px solid rgba(34,197,94,0.18)",
        background: isSubscription
            ? "rgba(168,85,247,0.10)"
            : "rgba(34,197,94,0.08)",
        color: isSubscription ? "#ddd6fe" : "#bbf7d0",
        fontSize: 11.5,
        fontWeight: 900,
        whiteSpace: "nowrap",
    };
}

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
    position: "relative",
};

const bgGlow: React.CSSProperties = {
    position: "absolute",
    inset: -20,
    pointerEvents: "none",
    background:
        "radial-gradient(900px 260px at 12% 0%, rgba(34,197,94,0.05), transparent 60%), radial-gradient(820px 240px at 100% 0%, rgba(59,130,246,0.05), transparent 58%)",
    zIndex: 0,
};

const hero: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    borderRadius: 22,
    border: `1px solid ${stroke}`,
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 20,
    display: "grid",
    gap: 16,
};

const heroTop: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
};

const heroActions: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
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
    color: muted,
    lineHeight: 1.55,
};

const errorBox: React.CSSProperties = {
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(248,113,113,0.24)",
    background: "rgba(248,113,113,0.06)",
    color: "rgba(248,113,113,0.96)",
    fontWeight: 900,
    fontSize: 12.5,
};

const statsGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 12,
};

const statCard: React.CSSProperties = {
    borderRadius: 16,
    background: "rgba(255,255,255,0.02)",
    border: `1px solid ${stroke}`,
    padding: 14,
};

const statTitle: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.7)",
    fontWeight: 800,
};

const statValue: React.CSSProperties = {
    marginTop: 8,
    fontWeight: 1000,
    letterSpacing: -0.5,
    color: "white",
};

const toolbarCard: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    borderRadius: 20,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 16,
};

const toolbarGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 220px 160px",
    gap: 12,
};

const searchWrap: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    height: 44,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.03)",
};

const searchIcon: React.CSSProperties = {
    fontSize: 13,
    opacity: 0.62,
    flex: "0 0 auto",
};

const searchInput: React.CSSProperties = {
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    color: "white",
    fontSize: 13,
};

const selectInput: React.CSSProperties = {
    width: "100%",
    height: 44,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    outline: "none",
    fontSize: 13,
    padding: "0 12px",
};

const contentGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.1fr)",
    gap: 16,
    position: "relative",
    zIndex: 1,
    alignItems: "start",
};

const listCard: React.CSSProperties = {
    borderRadius: 20,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 18,
    minWidth: 0,
};

const detailCard: React.CSSProperties = {
    borderRadius: 20,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 18,
    minWidth: 0,
};

const sectionHeader: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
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

const sectionMeta: React.CSSProperties = {
    fontSize: 12.5,
    color: muted,
    fontWeight: 800,
};

const emptyBox: React.CSSProperties = {
    marginTop: 14,
    borderRadius: 16,
    border: "1px dashed rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.02)",
    padding: 22,
    color: muted,
    fontSize: 13,
    lineHeight: 1.55,
};

const logList: React.CSSProperties = {
    marginTop: 14,
    display: "grid",
    gap: 10,
    maxHeight: "72vh",
    overflowY: "auto",
    paddingRight: 4,
};

const logTopLine: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
};

const logAction: React.CSSProperties = {
    marginTop: 10,
    fontSize: 14,
    fontWeight: 900,
    color: "white",
    lineHeight: 1.35,
    wordBreak: "break-word",
};

const logMeta: React.CSSProperties = {
    marginTop: 8,
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    fontSize: 12,
    color: muted,
};

const detailMetaGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
};

const detailMiniCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.02)",
    padding: 14,
    minWidth: 0,
};

const detailMiniLabel: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.72)",
    fontWeight: 800,
};

const detailMiniValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 14,
    fontWeight: 900,
    color: "white",
    wordBreak: "break-word",
};

const payloadBox: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.02)",
    overflow: "hidden",
};

const payloadHeader: React.CSSProperties = {
    padding: "12px 14px",
    borderBottom: "1px solid rgba(255,255,255,0.06)",
    fontSize: 12.5,
    fontWeight: 900,
    color: "rgba(226,232,240,0.86)",
};

const payloadPre: React.CSSProperties = {
    margin: 0,
    padding: 14,
    fontSize: 12.5,
    lineHeight: 1.5,
    color: "#dbeafe",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    maxHeight: "70vh",
    overflow: "auto",
};

const secondaryBtn: React.CSSProperties = {
    minHeight: 42,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
};