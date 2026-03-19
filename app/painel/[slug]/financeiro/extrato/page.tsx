"use client";
import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { useEffect, useMemo, useState } from "react";

type ThemeMode = "dark" | "light";
type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";
type PaymentMethod = "cash" | "pix" | "card" | "other";
type FilterSaleStatus = "all" | SaleStatus;
type FilterPaymentMethod = "all" | PaymentMethod;

type StatementItem = {
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    saleStatus: SaleStatus;
    pickupStatus: PickupStatus;
    paymentMethod: PaymentMethod;
    sellerName: string;
    source: "online" | "presential";
    totalAmount: number;
    createdAt: string;
};

type StatementResponse = {
    statement: StatementItem[];
    totals: {
        total: number;
        paid: number;
        pending: number;
        cancelled: number;
    };
};



const SALE_STATUS_OPTIONS: SelectOption<FilterSaleStatus>[] = [
    { label: "Todos", value: "all" },
    { label: "Pago", value: "paid" },
    { label: "Pendente", value: "pending" },
    { label: "Cancelado", value: "cancelled" },
];

const PAYMENT_METHOD_OPTIONS: SelectOption<FilterPaymentMethod>[] = [
    { label: "Todos", value: "all" },
    { label: "PIX", value: "pix" },
    { label: "Cartão", value: "card" },
    { label: "Dinheiro", value: "cash" },
    { label: "Outro", value: "other" },
];

const EMPTY_RESPONSE: StatementResponse = {
    statement: [],
    totals: {
        total: 0,
        paid: 0,
        pending: 0,
        cancelled: 0,
    },
};

export default function ExtratoFinanceiroPage() {
    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [search, setSearch] = useState("");
    const [saleStatusFilter, setSaleStatusFilter] = useState<FilterSaleStatus>("all");
    const [paymentMethodFilter, setPaymentMethodFilter] =
        useState<FilterPaymentMethod>("all");
    const [data, setData] = useState<StatementResponse>(EMPTY_RESPONSE);
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const syncTheme = () => {
            const current = document.documentElement.getAttribute("data-theme");
            setTheme(current === "light" ? "light" : "dark");
        };

        syncTheme();

        const observer = new MutationObserver(() => {
            syncTheme();
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        loadStatement();
    }, []);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    async function loadStatement() {
        try {
            setIsLoading(true);

            const params = new URLSearchParams();

            if (search.trim()) params.set("search", search.trim());
            if (saleStatusFilter !== "all") params.set("saleStatus", saleStatusFilter);
            if (paymentMethodFilter !== "all") {
                params.set("paymentMethod", paymentMethodFilter);
            }

            const query = params.toString();
            const url = query
                ? `/api/painel/finance/statement?${query}`
                : "/api/painel/finance/statement";

            const res = await fetch(url, {
                cache: "no-store",
            });

            const json = await res.json();

            if (!res.ok) {
                setFeedback(json?.details || json?.error || "Erro ao carregar extrato financeiro.");
                return;
            }

            setData({
                statement: Array.isArray(json?.statement) ? json.statement : [],
                totals: json?.totals || EMPTY_RESPONSE.totals,
            });
            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar extrato financeiro.");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "end",
                        gap: 14,
                        flexWrap: "wrap",
                    }}
                >
                    <div>
                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                            Extrato Financeiro
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Consulte os lançamentos das vendas com filtros por status, pagamento e busca rápida.
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadStatement}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        {isLoading ? "Atualizando..." : "Atualizar extrato"}
                    </button>
                </div>
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 14,
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                }}
            >
                <MetricCard
                    title="Total filtrado"
                    value={moneyBR(data.totals.total)}
                    subtitle={`${data.statement.length} lançamentos`}
                    t={t}
                />
                <MetricCard
                    title="Pagos"
                    value={moneyBR(data.totals.paid)}
                    subtitle="Entradas confirmadas"
                    t={t}
                    accent="#22c55e"
                />
                <MetricCard
                    title="Pendentes"
                    value={moneyBR(data.totals.pending)}
                    subtitle="Valores aguardando"
                    t={t}
                    accent="#f59e0b"
                />
                <MetricCard
                    title="Cancelados"
                    value={moneyBR(data.totals.cancelled)}
                    subtitle="Valores perdidos"
                    t={t}
                    accent="#ef4444"
                />
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "grid",
                        gap: 14,
                        marginBottom: 18,
                        gridTemplateColumns: "minmax(0, 1.5fr) minmax(220px, 0.8fr) minmax(220px, 0.8fr)",
                    }}
                >
                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Buscar lançamento</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por pedido, cliente, telefone ou vendedor"
                            style={inputStyle(t)}
                        />
                    </div>

                    <CustomSelect
                        label="Status"
                        value={saleStatusFilter}
                        onChange={setSaleStatusFilter}
                        options={SALE_STATUS_OPTIONS}
                        t={t}
                    />

                    <CustomSelect
                        label="Forma de pagamento"
                        value={paymentMethodFilter}
                        onChange={setPaymentMethodFilter}
                        options={PAYMENT_METHOD_OPTIONS}
                        t={t}
                    />
                </div>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
                    <button
                        type="button"
                        onClick={loadStatement}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        Aplicar filtros
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSearch("");
                            setSaleStatusFilter("all");
                            setPaymentMethodFilter("all");
                            setFeedback("");
                            setTimeout(() => {
                                loadStatement();
                            }, 0);
                        }}
                        style={secondaryButtonStyle(t)}
                        disabled={isLoading}
                    >
                        Limpar filtros
                    </button>
                </div>

                {feedback ? (
                    <div
                        style={{
                            borderRadius: 14,
                            padding: "12px 14px",
                            background: t.feedbackBg,
                            border: `1px solid ${t.feedbackBorder}`,
                            color: t.feedbackText,
                            fontSize: 14,
                            fontWeight: 700,
                            marginBottom: 16,
                        }}
                    >
                        {feedback}
                    </div>
                ) : null}

                <div style={{ display: "grid", gap: 12 }}>
                    {data.statement.map((item) => (
                        <div
                            key={item.id}
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 14,
                                display: "grid",
                                gridTemplateColumns: "minmax(0, 1fr) auto",
                                gap: 14,
                                alignItems: "center",
                            }}
                        >
                            <div>
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 10,
                                        flexWrap: "wrap",
                                        marginBottom: 6,
                                    }}
                                >
                                    <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                        {item.orderNumber}
                                    </div>

                                    <Badge
                                        text={saleStatusLabel(item.saleStatus)}
                                        color={saleStatusColor(item.saleStatus)}
                                    />

                                    <Badge
                                        text={paymentMethodLabel(item.paymentMethod)}
                                        color="#3b82f6"
                                    />

                                    <Badge
                                        text={item.source === "presential" ? "Presencial" : "Online"}
                                        color={item.source === "presential" ? "#8b5cf6" : "#06b6d4"}
                                    />
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                    Cliente: {item.customerName} • {item.customerPhone}
                                </div>

                                <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 4 }}>
                                    Vendedor: {item.sellerName || "—"} • Retirada: {item.pickupStatus === "delivered" ? "Concluída" : "Pendente"} • {formatDateTimeBR(item.createdAt)}
                                </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                    Valor
                                </div>
                                <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginTop: 4 }}>
                                    {moneyBR(item.totalAmount)}
                                </div>
                            </div>
                        </div>
                    ))}

                    {!data.statement.length && !isLoading ? (
                        <EmptyState t={t} text="Nenhum lançamento encontrado." />
                    ) : null}
                </div>
            </section>
        </div>
    );
}

function saleStatusLabel(status: SaleStatus) {
    if (status === "paid") return "Pago";
    if (status === "pending") return "Pendente";
    return "Cancelado";
}

function saleStatusColor(status: SaleStatus) {
    if (status === "paid") return "#22c55e";
    if (status === "pending") return "#f59e0b";
    return "#ef4444";
}

function paymentMethodLabel(method: PaymentMethod) {
    if (method === "pix") return "PIX";
    if (method === "card") return "Cartão";
    if (method === "cash") return "Dinheiro";
    return "Outro";
}

function formatDateTimeBR(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
    });
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function getThemeTokens(theme: ThemeMode) {
    if (theme === "light") {
        return {
            cardBorder: "rgba(15,23,42,0.08)",
            cardBg:
                "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
            cardShadow: "0 18px 42px rgba(15,23,42,0.08)",
            title: "#0f172a",
            text: "#475569",
            miniBg:
                "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
            inputBg: "#ffffff",
            inputText: "#0f172a",
            inputBorder: "rgba(15,23,42,0.10)",
            feedbackBg: "rgba(59,130,246,0.08)",
            feedbackBorder: "rgba(59,130,246,0.18)",
            feedbackText: "#1d4ed8",
            menuBg: "#ffffff",
            menuShadow: "0 16px 38px rgba(15,23,42,0.12)",
        };
    }

    return {
        cardBorder: "rgba(255,255,255,0.08)",
        cardBg:
            "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
        cardShadow: "0 20px 46px rgba(0,0,0,0.16)",
        title: "#ffffff",
        text: "#b7c3da",
        miniBg:
            "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
        inputBg: "rgba(255,255,255,0.04)",
        inputText: "#ffffff",
        inputBorder: "rgba(255,255,255,0.10)",
        feedbackBg: "rgba(59,130,246,0.12)",
        feedbackBorder: "rgba(59,130,246,0.20)",
        feedbackText: "#bfdbfe",
        menuBg: "#0f1a30",
        menuShadow: "0 18px 44px rgba(0,0,0,0.35)",
    };
}



function labelStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        fontSize: 14,
        fontWeight: 800,
        color: t.title,
    };
}

function inputStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        width: "100%",
        minHeight: 48,
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        padding: "0 14px",
        outline: "none",
        fontSize: 14,
        boxSizing: "border-box",
    };
}

function primaryButtonStyle(): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 18px",
        borderRadius: 14,
        border: "1px solid rgba(74, 255, 186, 0.28)",
        background:
            "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
        color: "#07261c",
        fontWeight: 900,
        fontSize: 14,
        cursor: "pointer",
    };
}

function secondaryButtonStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 16px",
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function MetricCard({
    title,
    value,
    subtitle,
    t,
    accent,
}: {
    title: string;
    value: string;
    subtitle: string;
    t: ReturnType<typeof getThemeTokens>;
    accent?: string;
}) {
    return (
        <div
            style={{
                ...shellCard(t),
                padding: 18,
                borderColor: accent ? `${accent}55` : t.cardBorder,
            }}
        >
            <div style={{ fontSize: 13, color: t.text, fontWeight: 700 }}>{title}</div>
            <div style={{ fontSize: 28, color: t.title, fontWeight: 900, marginTop: 8 }}>
                {value}
            </div>
            <div style={{ fontSize: 13, color: t.text, marginTop: 8 }}>{subtitle}</div>
        </div>
    );
}

function Badge({
    text,
    color,
}: {
    text: string;
    color: string;
}) {
    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 28,
                padding: "0 10px",
                borderRadius: 999,
                background: `${color}18`,
                border: `1px solid ${color}33`,
                color,
                fontSize: 12,
                fontWeight: 800,
            }}
        >
            {text}
        </span>
    );
}

function EmptyState({
    t,
    text,
}: {
    t: ReturnType<typeof getThemeTokens>;
    text: string;
}) {
    return (
        <div
            style={{
                borderRadius: 18,
                padding: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.miniBg,
                color: t.text,
            }}
        >
            {text}
        </div>
    );
}


