"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type WhatsAppStatusData = {
    enabled: boolean;
    messagesSent: number;
    monthlyLimit: number;
    periodEnd: string;
};

type WhatsAppLogRow = {
    id: string;
    tenant_slug: string;
    booking_id: string | null;
    phone: string;
    message: string;
    type: string;
    status: "sent" | "blocked" | "error" | string;
    reason: string | null;
    created_at: number;
};

function formatDateTimeBR(timestamp: number | null | undefined) {
    if (!timestamp || !Number.isFinite(timestamp)) return "—";

    try {
        return new Date(timestamp).toLocaleString("pt-BR");
    } catch {
        return "—";
    }
}

function formatPhone(phone: string) {
    const digits = String(phone || "").replace(/\D+/g, "");
    if (!digits) return "—";
    return digits;
}

function getStatusLabel(status: string) {
    if (status === "sent") return "Enviada";
    if (status === "blocked") return "Bloqueada";
    if (status === "error") return "Erro";
    return status || "—";
}

function getReasonLabel(reason: string | null) {
    if (!reason) return "—";
    if (reason === "WHATSAPP_DESATIVADO") return "WhatsApp desativado";
    if (reason === "LIMITE_ATINGIDO") return "Limite atingido";
    return reason;
}

export default function WhatsAppPage() {
    const params = useParams();
    const rawSlug = params?.slug;
    const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    const [statusData, setStatusData] = useState<WhatsAppStatusData | null>(null);
    const [logs, setLogs] = useState<WhatsAppLogRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    async function load(currentSlug: string) {
        try {
            setError(null);

            const [statusRes, logsRes] = await Promise.all([
                fetch(`/api/painel/${currentSlug}/whatsapp/status`, {
                    cache: "no-store",
                }),
                fetch(`/api/painel/${currentSlug}/whatsapp/logs`, {
                    cache: "no-store",
                }),
            ]);

            const statusJson = await statusRes.json().catch(() => ({}));
            const logsJson = await logsRes.json().catch(() => ({}));

            if (!statusRes.ok || !statusJson?.ok) {
                throw new Error(statusJson?.error || "Erro ao carregar status do WhatsApp.");
            }

            if (!logsRes.ok || !logsJson?.ok) {
                throw new Error(logsJson?.error || "Erro ao carregar logs do WhatsApp.");
            }

            setStatusData(statusJson.data);
            setLogs(Array.isArray(logsJson.logs) ? logsJson.logs : []);
        } catch (err: any) {
            setError(err?.message || "Erro ao carregar dados do WhatsApp.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    useEffect(() => {
        if (!slug || typeof slug !== "string") {
            setLoading(false);
            setError("Slug inválido.");
            return;
        }

        load(slug);
    }, [slug]);

    async function handleRefresh() {
        if (!slug || typeof slug !== "string") return;
        setRefreshing(true);
        await load(slug);
    }

    const percent = useMemo(() => {
        if (!statusData?.monthlyLimit || statusData.monthlyLimit <= 0) return 0;
        return Math.min(
            (Number(statusData.messagesSent || 0) / Number(statusData.monthlyLimit || 0)) * 100,
            100
        );
    }, [statusData]);

    if (loading) {
        return <div style={{ padding: 20, color: "#fff" }}>Carregando...</div>;
    }

    if (error && !statusData) {
        return (
            <div style={{ padding: 20, color: "#fff" }}>
                <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 12 }}>
                    WhatsApp
                </h1>
                <p style={{ color: "#ef4444" }}>{error}</p>
            </div>
        );
    }

    return (
        <div style={{ padding: 20, color: "#fff", display: "grid", gap: 16 }}>
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                }}
            >
                <div>
                    <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
                        WhatsApp
                    </h1>
                    <p
                        style={{
                            marginTop: 8,
                            color: "rgba(255,255,255,0.72)",
                            fontSize: 14,
                        }}
                    >
                        Status, consumo e histórico de envios do módulo.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "1px solid rgba(255,255,255,0.10)",
                        background: refreshing ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.08)",
                        color: "#fff",
                        cursor: refreshing ? "not-allowed" : "pointer",
                        fontWeight: 600,
                    }}
                >
                    {refreshing ? "Atualizando..." : "Atualizar"}
                </button>
            </div>

            {error ? (
                <div
                    style={{
                        borderRadius: 14,
                        padding: "12px 14px",
                        background: "rgba(239,68,68,0.08)",
                        border: "1px solid rgba(239,68,68,0.16)",
                        color: "#fca5a5",
                    }}
                >
                    {error}
                </div>
            ) : null}

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: 16,
                }}
            >
                <div
                    style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 16,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            fontSize: 12,
                            color: "rgba(255,255,255,0.68)",
                            marginBottom: 10,
                        }}
                    >
                        Status do módulo
                    </div>
                    <div
                        style={{
                            fontSize: 22,
                            fontWeight: 700,
                        }}
                    >
                        {statusData?.enabled ? "Ativo" : "Desativado"}
                    </div>
                </div>

                <div
                    style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 16,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            fontSize: 12,
                            color: "rgba(255,255,255,0.68)",
                            marginBottom: 10,
                        }}
                    >
                        Consumo atual
                    </div>
                    <div
                        style={{
                            fontSize: 22,
                            fontWeight: 700,
                        }}
                    >
                        {statusData?.messagesSent ?? 0} / {statusData?.monthlyLimit ?? 0}
                    </div>
                </div>

                <div
                    style={{
                        background: "rgba(255,255,255,0.06)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: 16,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            fontSize: 12,
                            color: "rgba(255,255,255,0.68)",
                            marginBottom: 10,
                        }}
                    >
                        Fim do ciclo
                    </div>
                    <div
                        style={{
                            fontSize: 22,
                            fontWeight: 700,
                        }}
                    >
                        {statusData?.periodEnd
                            ? new Date(statusData.periodEnd).toLocaleDateString("pt-BR")
                            : "—"}
                    </div>
                </div>
            </div>

            <div
                style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 16,
                    padding: 20,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        marginBottom: 12,
                        flexWrap: "wrap",
                    }}
                >
                    <h2
                        style={{
                            margin: 0,
                            fontSize: 18,
                            fontWeight: 600,
                        }}
                    >
                        Uso do limite
                    </h2>

                    <span
                        style={{
                            fontSize: 13,
                            color: "rgba(255,255,255,0.72)",
                        }}
                    >
                        {percent.toFixed(0)}% utilizado
                    </span>
                </div>

                <div
                    style={{
                        width: "100%",
                        height: 12,
                        background: "rgba(255,255,255,0.08)",
                        borderRadius: 999,
                        overflow: "hidden",
                    }}
                >
                    <div
                        style={{
                            width: `${percent}%`,
                            height: "100%",
                            background:
                                percent >= 100
                                    ? "#ef4444"
                                    : percent >= 80
                                        ? "#f59e0b"
                                        : "#22c55e",
                            transition: "width 0.2s ease",
                        }}
                    />
                </div>

                <div
                    style={{
                        marginTop: 14,
                        color: "rgba(255,255,255,0.70)",
                        fontSize: 13,
                        lineHeight: 1.5,
                    }}
                >
                    O limite mensal é definido pela administração da plataforma TimeFlow.
                </div>
            </div>

            <div
                style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 16,
                    padding: 20,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        marginBottom: 16,
                        flexWrap: "wrap",
                    }}
                >
                    <div>
                        <h2
                            style={{
                                margin: 0,
                                fontSize: 18,
                                fontWeight: 600,
                            }}
                        >
                            Histórico recente
                        </h2>
                        <p
                            style={{
                                margin: "8px 0 0",
                                color: "rgba(255,255,255,0.72)",
                                fontSize: 13,
                            }}
                        >
                            Últimas 100 tentativas de envio do módulo WhatsApp.
                        </p>
                    </div>
                </div>

                {logs.length === 0 ? (
                    <div
                        style={{
                            borderRadius: 14,
                            border: "1px dashed rgba(255,255,255,0.12)",
                            background: "rgba(255,255,255,0.03)",
                            padding: 18,
                            color: "rgba(255,255,255,0.70)",
                            fontSize: 14,
                        }}
                    >
                        Nenhum log de mensagem encontrado ainda.
                    </div>
                ) : (
                    <div
                        style={{
                            display: "grid",
                            gap: 12,
                        }}
                    >
                        {logs.map((log) => (
                            <div
                                key={log.id}
                                style={{
                                    borderRadius: 14,
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    background: "rgba(255,255,255,0.03)",
                                    padding: 14,
                                    display: "grid",
                                    gap: 10,
                                }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: 12,
                                        flexWrap: "wrap",
                                    }}
                                >
                                    <div
                                        style={{
                                            display: "flex",
                                            gap: 8,
                                            flexWrap: "wrap",
                                            alignItems: "center",
                                        }}
                                    >
                                        <span
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                minHeight: 26,
                                                padding: "0 10px",
                                                borderRadius: 999,
                                                fontSize: 12,
                                                fontWeight: 700,
                                                background:
                                                    log.status === "sent"
                                                        ? "rgba(34,197,94,0.14)"
                                                        : log.status === "blocked"
                                                            ? "rgba(245,158,11,0.14)"
                                                            : "rgba(239,68,68,0.14)",
                                                color:
                                                    log.status === "sent"
                                                        ? "#86efac"
                                                        : log.status === "blocked"
                                                            ? "#fcd34d"
                                                            : "#fca5a5",
                                                border:
                                                    log.status === "sent"
                                                        ? "1px solid rgba(34,197,94,0.22)"
                                                        : log.status === "blocked"
                                                            ? "1px solid rgba(245,158,11,0.22)"
                                                            : "1px solid rgba(239,68,68,0.22)",
                                            }}
                                        >
                                            {getStatusLabel(log.status)}
                                        </span>

                                        <span
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                minHeight: 26,
                                                padding: "0 10px",
                                                borderRadius: 999,
                                                fontSize: 12,
                                                fontWeight: 700,
                                                background: "rgba(255,255,255,0.06)",
                                                color: "#fff",
                                                border: "1px solid rgba(255,255,255,0.10)",
                                            }}
                                        >
                                            {log.type === "automatic" ? "Automática" : "Manual"}
                                        </span>

                                        {log.booking_id ? (
                                            <span
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    minHeight: 26,
                                                    padding: "0 10px",
                                                    borderRadius: 999,
                                                    fontSize: 12,
                                                    fontWeight: 700,
                                                    background: "rgba(59,130,246,0.12)",
                                                    color: "#93c5fd",
                                                    border: "1px solid rgba(59,130,246,0.18)",
                                                }}
                                            >
                                                Booking vinculado
                                            </span>
                                        ) : null}
                                    </div>

                                    <div
                                        style={{
                                            fontSize: 12,
                                            color: "rgba(255,255,255,0.68)",
                                        }}
                                    >
                                        {formatDateTimeBR(log.created_at)}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                        gap: 12,
                                    }}
                                >
                                    <div>
                                        <div
                                            style={{
                                                fontSize: 12,
                                                color: "rgba(255,255,255,0.64)",
                                                marginBottom: 4,
                                            }}
                                        >
                                            Telefone
                                        </div>
                                        <div
                                            style={{
                                                fontSize: 14,
                                                fontWeight: 600,
                                            }}
                                        >
                                            {formatPhone(log.phone)}
                                        </div>
                                    </div>

                                    <div>
                                        <div
                                            style={{
                                                fontSize: 12,
                                                color: "rgba(255,255,255,0.64)",
                                                marginBottom: 4,
                                            }}
                                        >
                                            Motivo
                                        </div>
                                        <div
                                            style={{
                                                fontSize: 14,
                                                fontWeight: 600,
                                            }}
                                        >
                                            {getReasonLabel(log.reason)}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <div
                                        style={{
                                            fontSize: 12,
                                            color: "rgba(255,255,255,0.64)",
                                            marginBottom: 6,
                                        }}
                                    >
                                        Mensagem
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 14,
                                            lineHeight: 1.6,
                                            color: "rgba(255,255,255,0.92)",
                                            whiteSpace: "pre-wrap",
                                            wordBreak: "break-word",
                                        }}
                                    >
                                        {log.message}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}