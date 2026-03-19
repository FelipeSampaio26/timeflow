"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function SuportePage() {
    const sp = useSearchParams();
    const router = useRouter();
    const tenant = (sp.get("tenant") || "cliente-teste").trim();

    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");

    const [loading, setLoading] = useState(false);
    const [ok, setOk] = useState(false);
    const [createdId, setCreatedId] = useState<string | null>(null);
    const [err, setErr] = useState("");

    const canSend = useMemo(
        () => subject.trim().length >= 3 && message.trim().length >= 10,
        [subject, message]
    );

    async function send() {
        setErr("");
        setOk(false);
        setCreatedId(null);
        setLoading(true);

        try {
            const res = await fetch("/api/painel/suporte", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tenant,
                    subject: subject.trim(),
                    message: message.trim(),
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Falha ao enviar.");

            setOk(true);
            setCreatedId(String(data?.id || ""));
            setSubject("");
            setMessage("");
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao enviar.");
        } finally {
            setLoading(false);
        }
    }

    function withTenant(path: string) {
        return `${path}?tenant=${encodeURIComponent(tenant)}`;
    }

    function goToTicket() {
        if (!createdId) return;
        router.push(withTenant(`/painel/suporte/${createdId}`));
    }

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={hero}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ fontWeight: 950, fontSize: 18 }}>Suporte TimeFlow</div>
                        <div style={{ marginTop: 6, opacity: 0.78, fontSize: 13 }}>
                            Escreva seu problema. Isso vai cair direto na caixa de avisos do admin.
                        </div>
                        <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
                            Tenant atual: <b style={{ color: "rgba(255,255,255,0.92)" }}>{tenant}</b>
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <Link href={withTenant("/painel/suporte/historico")} style={btnGhost}>
                            Ver histórico
                        </Link>
                    </div>
                </div>
            </div>

            <div style={card}>
                <label style={field}>
                    <span style={label}>Assunto</span>
                    <input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Ex: Não consigo conectar Mercado Pago"
                        style={input}
                    />
                </label>

                <label style={field}>
                    <span style={label}>Mensagem</span>
                    <textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Explique o que aconteceu, se apareceu erro, e o que você esperava que acontecesse..."
                        style={textarea}
                        rows={6}
                    />
                </label>

                {err ? <div style={errBox}>⚠️ {err}</div> : null}

                {ok ? (
                    <div style={okBox}>
                        ✅ Enviado! O time vai olhar isso já já.
                        {createdId ? (
                            <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <button onClick={goToTicket} style={btn(true)}>
                                    Abrir chat do ticket →
                                </button>
                                <Link href={withTenant("/painel/suporte/historico")} style={btnGhost}>
                                    Ver histórico
                                </Link>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <button onClick={send} disabled={!canSend || loading} style={btn(canSend && !loading)}>
                    {loading ? "Enviando..." : "Enviar para o suporte"}
                </button>

                <div style={{ fontSize: 12, opacity: 0.65, marginTop: 8, lineHeight: 1.35 }}>
                    Dica: mínimo 3 caracteres no assunto e 10 na mensagem.
                </div>
            </div>
        </div>
    );
}

const hero: React.CSSProperties = {
    borderRadius: 18,
    padding: 16,
    border: "1px solid rgba(34,197,94,0.25)",
    background: "radial-gradient(900px 220px at 20% 0%, rgba(34,197,94,0.18), rgba(255,255,255,0.03))",
};

const card: React.CSSProperties = {
    borderRadius: 18,
    padding: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    display: "grid",
    gap: 12,
};

const field: React.CSSProperties = { display: "grid", gap: 6 };

const label: React.CSSProperties = { fontSize: 13, opacity: 0.82, fontWeight: 900 };

const input: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
};

const textarea: React.CSSProperties = {
    ...input,
    resize: "vertical",
    minHeight: 130,
};

const errBox: React.CSSProperties = {
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(248,113,113,0.35)",
    background: "rgba(248,113,113,0.10)",
    fontWeight: 900,
    fontSize: 12.5,
};

const okBox: React.CSSProperties = {
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(34,197,94,0.30)",
    background: "rgba(34,197,94,0.12)",
    fontWeight: 900,
    fontSize: 12.5,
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

const btnGhost: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "rgba(255,255,255,0.92)",
    fontWeight: 950,
    textDecoration: "none",
};