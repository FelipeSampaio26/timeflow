"use client";

import { useEffect, useState } from "react";

export default function MercadoPagoConnectBox({ tenantSlug }: { tenantSlug: string }) {
    const [loading, setLoading] = useState(true);
    const [connected, setConnected] = useState(false);
    const [userId, setUserId] = useState<string | number | null>(null);
    const [expiresAt, setExpiresAt] = useState<number | null>(null);
    const [err, setErr] = useState<string>("");

    async function refresh() {
        setErr("");
        setLoading(true);
        try {
            const res = await fetch(`/api/mercadopago/status?tenant=${encodeURIComponent(tenantSlug)}`, {
                cache: "no-store",
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error ?? "Falha ao consultar status.");

            setConnected(Boolean(data?.connected));
            setUserId(data?.user_id ?? null);
            setExpiresAt(typeof data?.expires_at === "number" ? data.expires_at : null);
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao consultar status.");
            setConnected(false);
            setUserId(null);
            setExpiresAt(null);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        refresh();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tenantSlug]);

    const connectUrl = `/api/mercadopago/connect?tenant=${encodeURIComponent(tenantSlug)}`;

    const exp =
        expiresAt && Number.isFinite(expiresAt)
            ? new Date(expiresAt).toLocaleString("pt-BR")
            : null;

    return (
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

                    {!loading && connected ? (
                        <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75, lineHeight: 1.35 }}>
                            {userId ? (
                                <div>
                                    <b>ID da conta:</b> {userId}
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
                Dica: se trocar o ngrok ou reiniciar, pode pedir reconexão. (Depois a gente deixa 100% automático com refresh_token.)
            </div>
        </div>
    );
}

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