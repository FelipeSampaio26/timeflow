"use client";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import { shellCard } from "@/components/ui/shellCard";

import React, { useEffect, useMemo, useState } from "react";

type ThemeMode = "dark" | "light";
type PaymentMethod = "cash" | "pix" | "card" | "other";
type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";

type DashboardResponse = {
    summary: {
        totalPaid: number;
        totalPending: number;
        totalCancelled: number;
        totalSales: number;
        paidSales: number;
        pendingSales: number;
        cancelledSales: number;
        averageTicket: number;
    };
    today: {
        total: number;
        count: number;
    };
    month: {
        total: number;
        count: number;
    };
    paymentMethods: Record<PaymentMethod, { total: number; count: number }>;
    chart7Days: Array<{
        label: string;
        total: number;
    }>;
    recentSales: Array<{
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
    }>;
};

const EMPTY_DASHBOARD: DashboardResponse = {
    summary: {
        totalPaid: 0,
        totalPending: 0,
        totalCancelled: 0,
        totalSales: 0,
        paidSales: 0,
        pendingSales: 0,
        cancelledSales: 0,
        averageTicket: 0,
    },
    today: {
        total: 0,
        count: 0,
    },
    month: {
        total: 0,
        count: 0,
    },
    paymentMethods: {
        cash: { total: 0, count: 0 },
        pix: { total: 0, count: 0 },
        card: { total: 0, count: 0 },
        other: { total: 0, count: 0 },
    },
    chart7Days: [],
    recentSales: [],
};

export default function FinanceiroDashboardPage() {
    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [dashboard, setDashboard] = useState<DashboardResponse>(EMPTY_DASHBOARD);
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
        loadDashboard();
    }, []);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const bestDay = useMemo(() => {
        if (!dashboard.chart7Days.length) return null;
        return dashboard.chart7Days.reduce((best, current) =>
            current.total > best.total ? current : best
        );
    }, [dashboard.chart7Days]);

    async function loadDashboard() {
        try {
            setIsLoading(true);

            const res = await fetch("/api/painel/finance/dashboard", {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar dashboard financeiro.");
                return;
            }

            setDashboard(data?.dashboard || EMPTY_DASHBOARD);
        } catch {
            setFeedback("Erro ao carregar dashboard financeiro.");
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
                        alignItems: "end",
                        justifyContent: "space-between",
                        gap: 14,
                        flexWrap: "wrap",
                    }}
                >
                    <div>
                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                            Dashboard Financeiro
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Visão geral das vendas, ticket médio, faturamento e comportamento financeiro do painel.
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadDashboard}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        {isLoading ? "Atualizando..." : "Atualizar dashboard"}
                    </button>
                </div>

                {feedback ? (
                    <div
                        style={{
                            marginTop: 16,
                            borderRadius: 14,
                            padding: "12px 14px",
                            background: t.feedbackBg,
                            border: `1px solid ${t.feedbackBorder}`,
                            color: t.feedbackText,
                            fontSize: 14,
                            fontWeight: 700,
                        }}
                    >
                        {feedback}
                    </div>
                ) : null}
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 14,
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                }}
            >
                <MetricCard
                    title="Faturamento total"
                    value={moneyBR(dashboard.summary.totalPaid)}
                    subtitle={`${dashboard.summary.paidSales} vendas pagas`}
                    t={t}
                />
                <MetricCard
                    title="Hoje"
                    value={moneyBR(dashboard.today.total)}
                    subtitle={`${dashboard.today.count} vendas hoje`}
                    t={t}
                />
                <MetricCard
                    title="Este mês"
                    value={moneyBR(dashboard.month.total)}
                    subtitle={`${dashboard.month.count} vendas no mês`}
                    t={t}
                />
                <MetricCard
                    title="Ticket médio"
                    value={moneyBR(dashboard.summary.averageTicket)}
                    subtitle="Média das vendas pagas"
                    t={t}
                />
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 14,
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                }}
            >
                <MetricCard
                    title="Pendente"
                    value={moneyBR(dashboard.summary.totalPending)}
                    subtitle={`${dashboard.summary.pendingSales} vendas pendentes`}
                    t={t}
                    accent="#f59e0b"
                />
                <MetricCard
                    title="Cancelado"
                    value={moneyBR(dashboard.summary.totalCancelled)}
                    subtitle={`${dashboard.summary.cancelledSales} vendas canceladas`}
                    t={t}
                    accent="#ef4444"
                />
                <MetricCard
                    title="Total de vendas"
                    value={String(dashboard.summary.totalSales)}
                    subtitle={bestDay ? `Melhor dia: ${bestDay.label}` : "Sem dados ainda"}
                    t={t}
                    accent="#3b82f6"
                />
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 18,
                    gridTemplateColumns: "minmax(0, 1.2fr) minmax(320px, 0.8fr)",
                }}
            >
                <div style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Faturamento dos últimos 7 dias
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Visão rápida da curva recente de faturamento pago.
                        </div>
                    </div>

                    <div style={{ display: "grid", gap: 12 }}>
                        {dashboard.chart7Days.map((item) => (
                            <MiniBar
                                key={item.label}
                                label={item.label}
                                value={item.total}
                                max={Math.max(...dashboard.chart7Days.map((d) => d.total), 1)}
                                t={t}
                            />
                        ))}

                        {!dashboard.chart7Days.length ? (
                            <EmptyState t={t} text="Sem dados suficientes para o gráfico." />
                        ) : null}
                    </div>
                </div>

                <div style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Formas de pagamento
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Distribuição das vendas pagas por método.
                        </div>
                    </div>

                    <div style={{ display: "grid", gap: 12 }}>
                        <PaymentMethodCard
                            label="PIX"
                            total={dashboard.paymentMethods.pix.total}
                            count={dashboard.paymentMethods.pix.count}
                            t={t}
                            color="#22c55e"
                        />
                        <PaymentMethodCard
                            label="Cartão"
                            total={dashboard.paymentMethods.card.total}
                            count={dashboard.paymentMethods.card.count}
                            t={t}
                            color="#3b82f6"
                        />
                        <PaymentMethodCard
                            label="Dinheiro"
                            total={dashboard.paymentMethods.cash.total}
                            count={dashboard.paymentMethods.cash.count}
                            t={t}
                            color="#f59e0b"
                        />
                        <PaymentMethodCard
                            label="Outro"
                            total={dashboard.paymentMethods.other.total}
                            count={dashboard.paymentMethods.other.count}
                            t={t}
                            color="#8b5cf6"
                        />
                    </div>
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Últimas vendas
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Últimos registros financeiros para leitura rápida.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 12 }}>
                    {dashboard.recentSales.map((sale) => (
                        <div
                            key={sale.id}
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
                                        {sale.orderNumber}
                                    </div>

                                    <Badge
                                        text={saleStatusLabel(sale.saleStatus)}
                                        color={saleStatusColor(sale.saleStatus)}
                                    />

                                    <Badge
                                        text={paymentMethodLabel(sale.paymentMethod)}
                                        color="#3b82f6"
                                    />
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                    Cliente: {sale.customerName} • {sale.customerPhone}
                                </div>

                                <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 4 }}>
                                    Vendedor: {sale.sellerName || "—"} • Origem: {sale.source === "presential" ? "Presencial" : "Online"} • {formatDateTimeBR(sale.createdAt)}
                                </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                    Total
                                </div>
                                <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginTop: 4 }}>
                                    {moneyBR(sale.totalAmount)}
                                </div>
                            </div>
                        </div>
                    ))}

                    {!dashboard.recentSales.length && !isLoading ? (
                        <EmptyState t={t} text="Nenhuma venda encontrada." />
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
            feedbackBg: "rgba(59,130,246,0.08)",
            feedbackBorder: "rgba(59,130,246,0.18)",
            feedbackText: "#1d4ed8",
            barBg: "rgba(59,130,246,0.10)",
            barFill: "linear-gradient(90deg, rgba(59,130,246,0.92) 0%, rgba(37,99,235,0.96) 100%)",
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
        feedbackBg: "rgba(59,130,246,0.12)",
        feedbackBorder: "rgba(59,130,246,0.20)",
        feedbackText: "#bfdbfe",
        barBg: "rgba(255,255,255,0.06)",
        barFill: "linear-gradient(90deg, rgba(57,232,169,0.92) 0%, rgba(47,220,159,0.96) 100%)",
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

function MiniBar({
    label,
    value,
    max,
    t,
}: {
    label: string;
    value: number;
    max: number;
    t: ReturnType<typeof getThemeTokens>;
}) {
    const width = max > 0 ? Math.max((value / max) * 100, value > 0 ? 8 : 0) : 0;

    return (
        <div style={{ display: "grid", gap: 8 }}>
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "center",
                }}
            >
                <div style={{ fontSize: 13, color: t.text, fontWeight: 700 }}>{label}</div>
                <div style={{ fontSize: 13, color: t.title, fontWeight: 900 }}>{moneyBR(value)}</div>
            </div>

            <div
                style={{
                    width: "100%",
                    height: 12,
                    borderRadius: 999,
                    background: t.barBg,
                    overflow: "hidden",
                }}
            >
                <div
                    style={{
                        width: `${width}%`,
                        height: "100%",
                        borderRadius: 999,
                        background: t.barFill,
                    }}
                />
            </div>
        </div>
    );
}

function PaymentMethodCard({
    label,
    total,
    count,
    t,
    color,
}: {
    label: string;
    total: number;
    count: number;
    t: ReturnType<typeof getThemeTokens>;
    color: string;
}) {
    return (
        <div
            style={{
                borderRadius: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.miniBg,
                padding: 14,
                display: "grid",
                gap: 6,
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "center",
                }}
            >
                <div style={{ fontSize: 14, fontWeight: 900, color }}>{label}</div>
                <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>{count} vendas</div>
            </div>

            <div style={{ fontSize: 20, color: t.title, fontWeight: 900 }}>
                {moneyBR(total)}
            </div>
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