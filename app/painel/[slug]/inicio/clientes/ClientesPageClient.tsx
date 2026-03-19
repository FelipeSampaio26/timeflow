"use client";

import React, { useEffect, useMemo, useState } from "react";

type CustomerRow = {
    id: string;
    tenantSlug: string;
    fullName: string;
    cpf: string;
    email?: string | null;
    phone?: string | null;
    birthDate?: string | null;
    address?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
};

function safeStr(v: unknown) {
    return String(v ?? "").trim();
}

function onlyDigits(v: unknown) {
    return String(v ?? "").replace(/\D+/g, "");
}

function formatCpf(v: unknown) {
    const d = onlyDigits(v).slice(0, 11);
    if (!d) return "—";

    return d
        .replace(/^(\d{3})(\d)/, "$1.$2")
        .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

function formatPhone(v: unknown) {
    const d = onlyDigits(v).slice(0, 11);
    if (!d) return "—";

    if (d.length <= 10) {
        return d
            .replace(/^(\d{2})(\d)/, "($1) $2")
            .replace(/(\d{4})(\d)/, "$1-$2");
    }

    return d
        .replace(/^(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{5})(\d)/, "$1-$2");
}

function formatDate(v: unknown) {
    const raw = safeStr(v);
    if (!raw) return "—";

    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return raw;

    return dt.toLocaleDateString("pt-BR");
}

function formatDateTime(v: unknown) {
    const raw = safeStr(v);
    if (!raw) return "—";

    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return raw;

    return dt.toLocaleString("pt-BR");
}

export default function ClientesPageClient({ slug }: { slug: string }) {
    const [customers, setCustomers] = useState<CustomerRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    async function loadCustomers(term?: string) {
        setLoading(true);
        setError("");

        try {
            const query = new URLSearchParams();
            query.set("tenant", slug);

            if (term?.trim()) {
                query.set("search", term.trim());
            }


            const res = await fetch(
                `/api/painel/clientes?${query.toString()}`,
                { cache: "no-store" }
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok || !data?.ok) {
                setError(data?.error || "Não foi possível carregar os clientes.");
                setCustomers([]);
                return;
            }

            setCustomers(Array.isArray(data.customers) ? data.customers : []);
        } catch {
            setError("Não foi possível carregar os clientes agora.");
            setCustomers([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCustomers();
    }, [slug]);

    const total = customers.length;

    const stats = useMemo(() => {
        const withEmail = customers.filter((c) => safeStr(c.email)).length;
        const withPhone = customers.filter((c) => safeStr(c.phone)).length;

        return {
            withEmail,
            withPhone,
        };
    }, [customers]);

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <div
                style={{
                    borderRadius: 24,
                    border: "1px solid var(--panel-card-border)",
                    background: "var(--panel-card-bg)",
                    boxShadow: "var(--panel-card-shadow)",
                    padding: 20,
                    display: "grid",
                    gap: 18,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 14,
                        alignItems: "center",
                        flexWrap: "wrap",
                    }}
                >
                    <div style={{ display: "grid", gap: 6 }}>
                        <div
                            style={{
                                fontSize: 12,
                                fontWeight: 900,
                                letterSpacing: 0.6,
                                color: "var(--panel-muted)",
                                textTransform: "uppercase",
                            }}
                        >
                            Clientes cadastrados
                        </div>

                        <h1
                            style={{
                                margin: 0,
                                fontSize: 30,
                                lineHeight: 1.02,
                                color: "var(--panel-title)",
                            }}
                        >
                            Base de clientes do booking
                        </h1>

                        <div
                            style={{
                                fontSize: 14,
                                color: "var(--panel-text)",
                                maxWidth: 760,
                            }}
                        >
                            Aqui aparecem os clientes que fizeram identificação ou cadastro pelo booking do seu estabelecimento.
                        </div>
                    </div>

                    <button
                        onClick={() => loadCustomers(search)}
                        style={{
                            minHeight: 46,
                            padding: "0 16px",
                            borderRadius: 14,
                            border: "1px solid var(--panel-primary-btn-border)",
                            background: "var(--panel-primary-btn-bg)",
                            color: "var(--panel-primary-btn-text)",
                            fontWeight: 1000,
                            cursor: "pointer",
                            boxShadow: "var(--panel-primary-btn-shadow)",
                        }}
                    >
                        Atualizar
                    </button>
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                        gap: 12,
                    }}
                >
                    <div style={statCard}>
                        <div style={statLabel}>Total de clientes</div>
                        <div style={statValue}>{total}</div>
                    </div>

                    <div style={statCard}>
                        <div style={statLabel}>Com telefone</div>
                        <div style={statValue}>{stats.withPhone}</div>
                    </div>

                    <div style={statCard}>
                        <div style={statLabel}>Com e-mail</div>
                        <div style={statValue}>{stats.withEmail}</div>
                    </div>
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr) auto",
                        gap: 12,
                        alignItems: "center",
                    }}
                >
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") loadCustomers(search);
                        }}
                        placeholder="Buscar por nome, CPF, telefone, e-mail ou endereço"
                        style={{
                            minHeight: 50,
                            borderRadius: 16,
                            border: "1px solid var(--panel-card-border)",
                            background: "var(--panel-mini-bg)",
                            color: "var(--panel-title)",
                            padding: "0 16px",
                            outline: "none",
                            fontSize: 15,
                            fontWeight: 700,
                        }}
                    />

                    <button
                        onClick={() => loadCustomers(search)}
                        style={{
                            minHeight: 50,
                            padding: "0 18px",
                            borderRadius: 16,
                            border: "1px solid var(--panel-secondary-btn-border)",
                            background: "var(--panel-secondary-btn-bg)",
                            color: "var(--panel-secondary-btn-text)",
                            fontWeight: 950,
                            cursor: "pointer",
                        }}
                    >
                        Buscar
                    </button>
                </div>
            </div>

            {error ? (
                <div
                    style={{
                        borderRadius: 18,
                        border: "1px solid rgba(248,113,113,0.25)",
                        background: "rgba(248,113,113,0.10)",
                        padding: 14,
                        color: "#fecaca",
                        fontWeight: 900,
                    }}
                >
                    {error}
                </div>
            ) : null}

            <div
                style={{
                    borderRadius: 24,
                    border: "1px solid var(--panel-card-border)",
                    background: "var(--panel-card-bg)",
                    boxShadow: "var(--panel-card-shadow)",
                    padding: 16,
                }}
            >
                {loading ? (
                    <div
                        style={{
                            padding: 24,
                            color: "var(--panel-text)",
                            fontWeight: 800,
                        }}
                    >
                        Carregando clientes...
                    </div>
                ) : customers.length === 0 ? (
                    <div
                        style={{
                            padding: 24,
                            color: "var(--panel-text)",
                            fontWeight: 800,
                        }}
                    >
                        Nenhum cliente cadastrado ainda.
                    </div>
                ) : (
                    <div style={{ display: "grid", gap: 12 }}>
                        {customers.map((customer) => (
                            <div
                                key={customer.id}
                                style={{
                                    borderRadius: 20,
                                    border: "1px solid var(--panel-card-border)",
                                    background: "var(--panel-mini-bg)",
                                    padding: 16,
                                    display: "grid",
                                    gap: 12,
                                }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        gap: 12,
                                        alignItems: "flex-start",
                                        flexWrap: "wrap",
                                    }}
                                >
                                    <div style={{ display: "grid", gap: 6 }}>
                                        <div
                                            style={{
                                                fontSize: 18,
                                                fontWeight: 1000,
                                                color: "var(--panel-title)",
                                            }}
                                        >
                                            {customer.fullName || "Sem nome"}
                                        </div>

                                        <div
                                            style={{
                                                display: "flex",
                                                flexWrap: "wrap",
                                                gap: 8,
                                            }}
                                        >
                                            <span style={pillStyle}>
                                                CPF: {formatCpf(customer.cpf)}
                                            </span>
                                            <span style={pillStyle}>
                                                Telefone: {formatPhone(customer.phone)}
                                            </span>
                                            <span style={pillStyle}>
                                                Nascimento: {formatDate(customer.birthDate)}
                                            </span>
                                        </div>
                                    </div>

                                    <div
                                        style={{
                                            fontSize: 12,
                                            fontWeight: 900,
                                            color: "var(--panel-muted)",
                                            textAlign: "right",
                                        }}
                                    >
                                        Cadastro em
                                        <div
                                            style={{
                                                marginTop: 4,
                                                color: "var(--panel-title)",
                                                fontSize: 13,
                                            }}
                                        >
                                            {formatDateTime(customer.createdAt)}
                                        </div>
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                                        gap: 12,
                                    }}
                                >
                                    <div style={infoBox}>
                                        <div style={infoLabel}>E-mail</div>
                                        <div style={infoValue}>
                                            {safeStr(customer.email) || "Não informado"}
                                        </div>
                                    </div>

                                    <div style={infoBox}>
                                        <div style={infoLabel}>Endereço</div>
                                        <div style={infoValue}>
                                            {safeStr(customer.address) || "Não informado"}
                                        </div>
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

const statCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid var(--panel-card-border)",
    background: "var(--panel-mini-bg)",
    padding: 16,
    display: "grid",
    gap: 8,
};

const statLabel: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: "var(--panel-muted)",
};

const statValue: React.CSSProperties = {
    fontSize: 28,
    fontWeight: 1000,
    color: "var(--panel-title)",
    lineHeight: 1,
};

const pillStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 32,
    padding: "0 10px",
    borderRadius: 999,
    border: "1px solid var(--panel-card-border)",
    background: "rgba(255,255,255,0.04)",
    fontSize: 12,
    fontWeight: 900,
    color: "var(--panel-text)",
};

const infoBox: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid var(--panel-card-border)",
    background: "rgba(255,255,255,0.03)",
    padding: 14,
    display: "grid",
    gap: 6,
};

const infoLabel: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    color: "var(--panel-muted)",
    textTransform: "uppercase",
    letterSpacing: 0.5,
};

const infoValue: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 700,
    color: "var(--panel-title)",
    wordBreak: "break-word",
};