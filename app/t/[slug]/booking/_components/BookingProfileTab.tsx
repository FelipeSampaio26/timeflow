"use client";

import React from "react";

export default function BookingProfileTab({
    customer,
    subscription,
    onLogout,
}: {
    customer: {
        id?: string;
        fullName?: string | null;
        cpf?: string | null;
        email?: string | null;
        phone?: string | null;
    } | null;
    subscription?: {
        active: boolean;
        remaining: number | null;
        cpf?: string;
    };
    onLogout?: () => void;
}) {
    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={card}>
                <div style={title}>Perfil</div>

                <div style={{ display: "grid", gap: 10 }}>
                    <div style={row}>
                        <span style={label}>Nome</span>
                        <span style={value}>
                            {customer?.fullName || "Não identificado"}
                        </span>
                    </div>

                    <div style={row}>
                        <span style={label}>CPF</span>
                        <span style={value}>{maskCpf(customer?.cpf || "")}</span>
                    </div>

                    <div style={row}>
                        <span style={label}>Telefone</span>
                        <span style={value}>{customer?.phone || "—"}</span>
                    </div>

                    <div style={row}>
                        <span style={label}>E-mail</span>
                        <span style={value}>{customer?.email || "—"}</span>
                    </div>
                </div>
            </div>

            <div style={card}>
                <div style={title}>Minha assinatura</div>

                {subscription?.active ? (
                    <div style={okPill}>
                        Assinatura ativa
                        {typeof subscription.remaining === "number"
                            ? ` • ${subscription.remaining} restante(s)`
                            : ""}
                    </div>
                ) : (
                    <div style={muted}>Nenhuma assinatura ativa.</div>
                )}
            </div>

            <div style={card}>
                <div style={title}>Atalhos</div>

                <div style={{ display: "grid", gap: 10 }}>
                    <button style={ghostBtn}>Histórico</button>
                    <button style={ghostBtn}>Minha assinatura</button>
                    <button style={dangerBtn} onClick={onLogout}>
                        Sair
                    </button>
                </div>
            </div>
        </div>
    );
}

function maskCpf(v: string) {
    const digits = String(v || "").replace(/\D/g, "");
    if (digits.length !== 11) return v || "—";
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

const card: React.CSSProperties = {
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 18,
};

const title: React.CSSProperties = {
    fontSize: 18,
    fontWeight: 1000,
    color: "#fff",
    marginBottom: 12,
};

const row: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    paddingBottom: 8,
};

const label: React.CSSProperties = {
    fontSize: 13,
    opacity: 0.7,
    color: "#E5E7EB",
};

const value: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 900,
    color: "#fff",
    textAlign: "right",
};

const muted: React.CSSProperties = {
    fontSize: 14,
    color: "rgba(255,255,255,0.78)",
};

const okPill: React.CSSProperties = {
    display: "inline-flex",
    width: "fit-content",
    padding: "10px 12px",
    borderRadius: 999,
    background: "rgba(34,197,94,0.16)",
    border: "1px solid rgba(34,197,94,0.30)",
    color: "#dcfce7",
    fontWeight: 900,
    fontSize: 13,
};

const ghostBtn: React.CSSProperties = {
    minHeight: 46,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.16)",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
};

const dangerBtn: React.CSSProperties = {
    ...ghostBtn,
    border: "1px solid rgba(248,113,113,0.25)",
    background: "rgba(248,113,113,0.12)",
};