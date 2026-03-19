"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

type Msg = {
    id: string;
    sender: "client" | "admin";
    message: string;
    createdAt: any; // <- pode vir number, string ISO, null etc
};

function formatPtBRDate(v: any) {
    // number (ms)
    if (typeof v === "number" && Number.isFinite(v)) {
        const d = new Date(v);
        return Number.isFinite(d.getTime()) ? d.toLocaleString("pt-BR") : "—";
    }

    // string numérica (ms)
    if (typeof v === "string") {
        const s = v.trim();
        if (!s) return "—";

        // se for "1710000000000"
        if (/^\d+$/.test(s)) {
            const n = Number(s);
            const d = new Date(n);
            return Number.isFinite(d.getTime()) ? d.toLocaleString("pt-BR") : "—";
        }

        // se for ISO "2026-03-02T..."
        const d = new Date(s);
        return Number.isFinite(d.getTime()) ? d.toLocaleString("pt-BR") : "—";
    }

    // Date object
    if (v instanceof Date) {
        return Number.isFinite(v.getTime()) ? v.toLocaleString("pt-BR") : "—";
    }

    return "—";
}

export default function TicketChatPage() {
    const sp = useSearchParams();
    const params = useParams<{ id: string }>();
    const tenant = (sp.get("tenant") || "cliente-teste").trim();
    const ticketId = String(params?.id || "").trim();

    const [loading, setLoading] = useState(true);
    const [ticket, setTicket] = useState<any>(null);
    const [messages, setMessages] = useState<Msg[]>([]);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);

    const canSend = useMemo(() => text.trim().length >= 1 && !sending, [text, sending]);

    async function load() {
        setLoading(true);
        try {
            const res = await fetch(
                `/api/painel/suporte/${encodeURIComponent(ticketId)}?tenant=${encodeURIComponent(tenant)}`,
                { cache: "no-store" }
            );
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.ok) {
                setTicket(data.ticket);
                setMessages(Array.isArray(data.messages) ? data.messages : []);
            } else {
                setTicket(null);
                setMessages([]);
            }
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!tenant || !ticketId) return;
        load();

        const t = setInterval(load, 8000); // MVP: puxa novas msgs
        return () => clearInterval(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tenant, ticketId]);

    async function send() {
        if (!canSend) return;
        setSending(true);
        try {
            const res = await fetch(
                `/api/painel/suporte/${encodeURIComponent(ticketId)}?tenant=${encodeURIComponent(tenant)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ message: text.trim() }),
                }
            );

            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Falha ao enviar.");

            setText("");
            await load();
        } finally {
            setSending(false);
        }
    }

    return (
        <div style={{ display: "grid", gap: 12, position: "relative" }}>
            <div aria-hidden style={bgNoise} />

            <div style={hero}>
                <div style={{ fontWeight: 980, fontSize: 18 }}>Chat do suporte</div>
                <div style={{ marginTop: 6, opacity: 0.78, fontSize: 13 }}>
                    Ticket: <b style={{ color: "rgba(255,255,255,0.92)" }}>{ticketId}</b>
                    <span style={{ opacity: 0.6 }}> • </span>
                    Tenant: <b style={{ color: "rgba(255,255,255,0.92)" }}>{tenant}</b>
                </div>

                {ticket?.subject ? (
                    <div style={{ marginTop: 10, fontSize: 13, opacity: 0.85 }}>
                        <b>Assunto:</b> {ticket.subject}{" "}
                        {ticket?.status ? (
                            <span style={badge(ticket.status)}>{String(ticket.status).toUpperCase()}</span>
                        ) : null}
                    </div>
                ) : null}
            </div>

            <div style={box}>
                {loading ? (
                    <div style={{ opacity: 0.75 }}>Carregando…</div>
                ) : messages.length === 0 ? (
                    <div style={{ opacity: 0.75 }}>Sem mensagens ainda.</div>
                ) : (
                    <div style={{ display: "grid", gap: 10 }}>
                        {messages.map((m) => (
                            <div key={m.id} style={bubbleWrap(m.sender)}>
                                <div style={bubble(m.sender)}>
                                    <div style={{ fontWeight: 950, fontSize: 12, opacity: 0.85 }}>
                                        {m.sender === "admin" ? "TimeFlow" : "Você"}
                                    </div>

                                    <div style={{ marginTop: 6, whiteSpace: "pre-wrap", lineHeight: 1.35 }}>{m.message}</div>

                                    <div style={{ marginTop: 8, fontSize: 11.5, opacity: 0.65 }}>
                                        {formatPtBRDate(m.createdAt)}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div style={composer}>
                <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Escreva sua mensagem…"
                    rows={3}
                    style={input}
                />
                <button onClick={send} disabled={!canSend} style={btn(canSend)}>
                    {sending ? "Enviando…" : "Enviar"}
                </button>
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

const composer: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    padding: 12,
    display: "grid",
    gap: 10,
    position: "relative",
    zIndex: 1,
};

const input: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    resize: "vertical",
};

function btn(enabled: boolean): React.CSSProperties {
    return {
        padding: "12px 14px",
        borderRadius: 14,
        border: enabled ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
        background: enabled
            ? "linear-gradient(180deg, rgba(34,197,94,0.95), rgba(34,197,94,0.55))"
            : "rgba(0,0,0,0.20)",
        color: enabled ? "#05210f" : "rgba(255,255,255,0.75)",
        fontWeight: 950,
        cursor: enabled ? "pointer" : "not-allowed",
    };
}

function bubbleWrap(sender: "client" | "admin"): React.CSSProperties {
    return {
        display: "flex",
        justifyContent: sender === "client" ? "flex-end" : "flex-start",
    };
}

function bubble(sender: "client" | "admin"): React.CSSProperties {
    const mine = sender === "client";
    return {
        maxWidth: "min(680px, 92%)",
        borderRadius: 16,
        padding: 12,
        border: mine ? "1px solid rgba(34,197,94,0.28)" : "1px solid rgba(255,255,255,0.14)",
        background: mine ? "rgba(34,197,94,0.10)" : "rgba(255,255,255,0.06)",
    };
}

function badge(status: string): React.CSSProperties {
    const isOpen = status === "open";
    return {
        marginLeft: 10,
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