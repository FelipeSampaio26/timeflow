"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

type Ticket = {
    id: string;
    subject: string;
    message: string;
    status: "open" | "done";
    createdAt: number;
};

export default function HistoricoSuportePage() {
    const sp = useSearchParams();
    const tenant = (sp.get("tenant") || "cliente-teste").trim();

    const [loading, setLoading] = useState(true);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [status, setStatus] = useState<"all" | "open" | "done">("all");

    const filtered = useMemo(() => {
        if (status === "all") return tickets;
        return tickets.filter((t) => t.status === status);
    }, [tickets, status]);

    useEffect(() => {
        let alive = true;

        async function load() {
            setLoading(true);
            try {
                const res = await fetch(
                    `/api/painel/suporte/historico?tenant=${encodeURIComponent(tenant)}&status=all&limit=80`,
                    { cache: "no-store" }
                );
                const data = await res.json().catch(() => ({}));
                if (!alive) return;

                if (res.ok && data?.ok) setTickets(Array.isArray(data.tickets) ? data.tickets : []);
                else setTickets([]);
            } finally {
                if (alive) setLoading(false);
            }
        }

        load();
        return () => {
            alive = false;
        };
    }, [tenant]);

    function withTenant(path: string) {
        return `${path}?tenant=${encodeURIComponent(tenant)}`;
    }

    return (
        <div style={{ display: "grid", gap: 14, position: "relative" }}>
            <div aria-hidden style={bgNoise} />

            <div style={hero}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ fontWeight: 980, fontSize: 18 }}>Histórico de suporte</div>
                        <div style={{ marginTop: 6, opacity: 0.78, fontSize: 13 }}>
                            Seus chamados, com status e acesso ao chat.
                        </div>
                        <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
                            Tenant: <b style={{ color: "rgba(255,255,255,0.92)" }}>{tenant}</b>
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                        <Link href={withTenant("/painel/suporte")} style={btnGhost}>
                            + Novo chamado
                        </Link>
                    </div>
                </div>

                <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button onClick={() => setStatus("all")} style={pill(status === "all")}>Todos</button>
                    <button onClick={() => setStatus("open")} style={pill(status === "open")}>Abertos</button>
                    <button onClick={() => setStatus("done")} style={pill(status === "done")}>Resolvidos</button>
                </div>
            </div>

            <div style={box}>
                {loading ? (
                    <div style={{ opacity: 0.75 }}>Carregando…</div>
                ) : filtered.length === 0 ? (
                    <div style={{ opacity: 0.75 }}>Nenhum chamado encontrado.</div>
                ) : (
                    <div style={{ display: "grid", gap: 10 }}>
                        {filtered.map((t) => (
                            <Link key={t.id} href={withTenant(`/painel/suporte/${t.id}`)} style={ticketCard}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontWeight: 950, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {t.subject || "Sem assunto"}
                                        </div>
                                        <div style={{ marginTop: 6, fontSize: 12.5, opacity: 0.72, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {t.message || ""}
                                        </div>
                                        <div style={{ marginTop: 8, fontSize: 12, opacity: 0.65 }}>
                                            {new Date(t.createdAt).toLocaleString("pt-BR")}
                                        </div>
                                    </div>

                                    <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                                        <span style={badge(t.status)}>{t.status === "open" ? "ABERTO" : "RESOLVIDO"}</span>
                                        <span style={{ fontSize: 12, opacity: 0.7 }}>Abrir chat →</span>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

const bgNoise: React.CSSProperties = {
    position: "absolute",
    inset: -24,
    pointerEvents: "none",
    borderRadius: 24,
    background:
        "radial-gradient(900px 420px at 20% 0%, rgba(34,197,94,0.10), transparent 60%), radial-gradient(900px 520px at 80% 0%, rgba(255,255,255,0.06), transparent 55%), radial-gradient(900px 650px at 70% 95%, rgba(34,197,94,0.06), transparent 60%)",
    filter: "saturate(1.05)",
    zIndex: 0,
};

const hero: React.CSSProperties = {
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background:
        "radial-gradient(1200px 260px at 20% 0%, rgba(34,197,94,0.18) 0%, rgba(34,197,94,0.06) 35%, rgba(255,255,255,0.05) 72%, rgba(255,255,255,0.03) 100%)",
    padding: 18,
    overflow: "hidden",
    position: "relative",
    zIndex: 1,
    backdropFilter: "blur(14px)",
    boxShadow: "0 20px 46px rgba(0,0,0,0.20)",
};

const box: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    padding: 16,
    backdropFilter: "blur(14px)",
    boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
    position: "relative",
    zIndex: 1,
};

const ticketCard: React.CSSProperties = {
    textDecoration: "none",
    color: "white",
    borderRadius: 16,
    padding: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
};

const btnGhost: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "rgba(255,255,255,0.92)",
    fontWeight: 950,
    textDecoration: "none",
};

function pill(active: boolean): React.CSSProperties {
    return {
        padding: "10px 14px",
        borderRadius: 999,
        border: active ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
        background: active ? "rgba(34,197,94,0.10)" : "rgba(0,0,0,0.20)",
        color: "rgba(255,255,255,0.92)",
        fontWeight: 950,
        cursor: "pointer",
    };
}

function badge(status: "open" | "done"): React.CSSProperties {
    const isOpen = status === "open";
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: 22,
        padding: "0 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 980,
        letterSpacing: 0.2,
        color: isOpen ? "#05210f" : "rgba(255,255,255,0.90)",
        background: isOpen ? "rgba(34,197,94,0.95)" : "rgba(255,255,255,0.10)",
        border: isOpen ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.14)",
    };
}