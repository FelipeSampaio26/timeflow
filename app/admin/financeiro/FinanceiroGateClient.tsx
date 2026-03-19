"use client";

import { useMemo, useState } from "react";

export default function FinanceiroGateClient() {
    const [senha, setSenha] = useState("");
    const [loading, setLoading] = useState(false);

    const canEnter = useMemo(() => senha.trim().length >= 3, [senha]);

    async function entrar() {
        setLoading(true);
        try {
            const res = await fetch("/api/admin/financeiro/auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ senha }),
            });

            if (!res.ok) {
                alert("Senha incorreta ❌");
                return;
            }

            window.location.reload();
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={page}>
            <section style={gateCard}>
                <div style={gateEyebrow}>Acesso protegido</div>
                <h1 style={gateTitle}>Financeiro</h1>
                <p style={gateDesc}>
                    Digite a senha para acessar a área financeira administrativa.
                </p>

                <div style={formWrap}>
                    <label style={{ display: "grid", gap: 6 }}>
                        <span style={label}>Senha</span>
                        <input
                            type="password"
                            value={senha}
                            onChange={(e) => setSenha(e.target.value)}
                            style={input}
                            placeholder="••••••••"
                        />
                    </label>

                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                        <button
                            onClick={entrar}
                            disabled={!canEnter || loading}
                            style={btnPrimary(!canEnter || loading)}
                        >
                            {loading ? "Entrando..." : "Entrar →"}
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
};

const gateCard: React.CSSProperties = {
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 20,
    maxWidth: 620,
};

const gateEyebrow: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(226,232,240,0.62)",
};

const gateTitle: React.CSSProperties = {
    margin: "8px 0 0",
    fontSize: 28,
    fontWeight: 1000,
    letterSpacing: -0.8,
    lineHeight: 1.04,
};

const gateDesc: React.CSSProperties = {
    marginTop: 10,
    fontSize: 13.5,
    color: "rgba(226,232,240,0.68)",
    lineHeight: 1.55,
};

const formWrap: React.CSSProperties = {
    marginTop: 18,
    borderRadius: 16,
    background: "rgba(255,255,255,0.025)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 14,
};

const label: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.68)",
    fontWeight: 900,
};

const input: React.CSSProperties = {
    padding: "11px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
};

function btnPrimary(disabled: boolean): React.CSSProperties {
    return {
        height: 38,
        padding: "0 14px",
        borderRadius: 10,
        border: disabled ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(34,197,94,0.20)",
        background: disabled
            ? "rgba(255,255,255,0.05)"
            : "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))",
        color: disabled ? "rgba(255,255,255,0.6)" : "#05210f",
        fontWeight: 950,
        cursor: disabled ? "not-allowed" : "pointer",
    };
}