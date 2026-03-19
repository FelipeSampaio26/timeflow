"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { shellCard } from "@/components/ui/shellCard";

type ThemeMode = "dark" | "light";

type TopProductItem = {
    rank: number;
    id: string;
    name: string;
    imageUrl: string;
    sku: string;
    category: string;
    stock: number;
    salePrice: number;
    promoPrice: number | null;
    discountPercent: number;
    ordersCount: number;
    quantitySold: number;
    grossRevenue: number;
    averageTicket: number;
};

type ReportResponse = {
    summary: {
        totalProducts: number;
        totalQuantitySold: number;
        totalRevenue: number;
    };
    products: TopProductItem[];
};

const EMPTY_REPORT: ReportResponse = {
    summary: {
        totalProducts: 0,
        totalQuantitySold: 0,
        totalRevenue: 0,
    },
    products: [],
};

export default function ProdutosMaisVendidosPage() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [search, setSearch] = useState("");
    const [report, setReport] = useState<ReportResponse>(EMPTY_REPORT);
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

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const topByQuantity = report.products[0] ?? null;

    const topByRevenue = useMemo(() => {
        if (!report.products.length) return null;
        return [...report.products].sort((a, b) => b.grossRevenue - a.grossRevenue)[0];
    }, [report.products]);

    useEffect(() => {
        if (!slug) return;
        loadReport();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    async function loadReport() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);

            const params = new URLSearchParams();
            if (search.trim()) params.set("search", search.trim());

            const query = params.toString();
            const url = query
                ? `/api/painel/${encodeURIComponent(slug)}/reports/top-products?${query}`
                : `/api/painel/${encodeURIComponent(slug)}/reports/top-products`;

            const res = await fetch(url, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(
                    data?.details ||
                    data?.error ||
                    "Erro ao carregar relatório de produtos mais vendidos."
                );
                return;
            }

            setReport({
                summary: data?.summary || EMPTY_REPORT.summary,
                products: Array.isArray(data?.products) ? data.products : [],
            });

            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar relatório de produtos mais vendidos.");
        } finally {
            setIsLoading(false);
        }
    }

    async function clearSearchAndReload() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setSearch("");
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/reports/top-products`,
                {
                    cache: "no-store",
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(
                    data?.details ||
                    data?.error ||
                    "Erro ao limpar busca."
                );
                return;
            }

            setReport({
                summary: data?.summary || EMPTY_REPORT.summary,
                products: Array.isArray(data?.products) ? data.products : [],
            });
        } catch {
            setFeedback("Erro ao limpar busca.");
        } finally {
            setIsLoading(false);
        }
    }

    if (!slug) {
        return (
            <div style={{ display: "grid", gap: 18 }}>
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Cliente não encontrado
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 8 }}>
                        Não foi possível identificar o slug deste painel.
                    </div>
                </section>
            </div>
        );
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
                            Produtos Mais Vendidos
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Ranking dos produtos com melhor desempenho em quantidade e faturamento.
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadReport}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        {isLoading ? "Atualizando..." : "Atualizar relatório"}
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
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                }}
            >
                <MetricCard
                    title="Produtos no ranking"
                    value={String(report.summary.totalProducts)}
                    subtitle="Produtos com vendas pagas"
                    t={t}
                />
                <MetricCard
                    title="Unidades vendidas"
                    value={String(report.summary.totalQuantitySold)}
                    subtitle="Quantidade total vendida"
                    t={t}
                    accent="#22c55e"
                />
                <MetricCard
                    title="Faturamento total"
                    value={moneyBR(report.summary.totalRevenue)}
                    subtitle="Receita dos produtos vendidos"
                    t={t}
                    accent="#3b82f6"
                />
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 14,
                    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                }}
            >
                <HighlightCard
                    title="Líder em quantidade"
                    product={topByQuantity}
                    accent="#22c55e"
                    t={t}
                    subtitle="Produto mais vendido em unidades"
                />

                <HighlightCard
                    title="Líder em faturamento"
                    product={topByRevenue}
                    accent="#f59e0b"
                    t={t}
                    subtitle="Produto que mais gerou receita"
                />
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "end",
                        gap: 14,
                        flexWrap: "wrap",
                        marginBottom: 18,
                    }}
                >
                    <div style={{ flex: 1, minWidth: 280 }}>
                        <label style={labelStyle(t)}>Buscar produto</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por nome, SKU ou categoria"
                            style={{ ...inputStyle(t), marginTop: 8 }}
                        />
                    </div>

                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                        <button
                            type="button"
                            onClick={loadReport}
                            style={{
                                ...primaryButtonStyle(),
                                opacity: isLoading ? 0.7 : 1,
                                cursor: isLoading ? "not-allowed" : "pointer",
                            }}
                            disabled={isLoading}
                        >
                            Aplicar busca
                        </button>

                        <button
                            type="button"
                            onClick={clearSearchAndReload}
                            style={secondaryButtonStyle(t)}
                            disabled={isLoading}
                        >
                            Limpar busca
                        </button>
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    {report.products.map((product) => {
                        const effectivePrice =
                            product.discountPercent > 0 && product.promoPrice != null
                                ? product.promoPrice
                                : product.salePrice;

                        const lowStock = product.stock <= 3;

                        return (
                            <div
                                key={product.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "84px minmax(0, 1fr) auto",
                                    gap: 16,
                                    alignItems: "center",
                                }}
                            >
                                <ProductPreview imageUrl={product.imageUrl} name={product.name} t={t} />

                                <div style={{ minWidth: 0 }}>
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 10,
                                            flexWrap: "wrap",
                                            marginBottom: 6,
                                        }}
                                    >
                                        <div
                                            style={{
                                                minWidth: 34,
                                                height: 34,
                                                borderRadius: 999,
                                                display: "grid",
                                                placeItems: "center",
                                                background: "rgba(59,130,246,0.16)",
                                                border: "1px solid rgba(59,130,246,0.26)",
                                                color: "#60a5fa",
                                                fontWeight: 900,
                                                fontSize: 14,
                                            }}
                                        >
                                            #{product.rank}
                                        </div>

                                        <div style={{ fontSize: 18, fontWeight: 900, color: t.title }}>
                                            {product.name}
                                        </div>

                                        {product.category ? (
                                            <Badge text={product.category} color="#3b82f6" />
                                        ) : null}

                                        {lowStock ? (
                                            <Badge text="Estoque baixo" color="#ef4444" />
                                        ) : null}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                        SKU: {product.sku || "—"} • Pedidos: {product.ordersCount} •
                                        Quantidade vendida: {product.quantitySold}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                        Preço atual: {moneyBR(effectivePrice)} • Estoque atual: {product.stock}
                                    </div>

                                    <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                        Ticket médio por produto:{" "}
                                        <strong style={{ color: t.title }}>
                                            {moneyBR(product.averageTicket)}
                                        </strong>
                                    </div>
                                </div>

                                <div style={{ textAlign: "right" }}>
                                    <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                        Faturamento
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 24,
                                            fontWeight: 900,
                                            color: t.title,
                                            marginTop: 4,
                                        }}
                                    >
                                        {moneyBR(product.grossRevenue)}
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {!report.products.length && !isLoading ? (
                        <EmptyState t={t} text="Nenhum produto vendido encontrado." />
                    ) : null}
                </div>
            </section>
        </div>
    );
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
            previewBg: "rgba(241,245,249,1)",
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
        previewBg: "rgba(255,255,255,0.03)",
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

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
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

function HighlightCard({
    title,
    subtitle,
    product,
    accent,
    t,
}: {
    title: string;
    subtitle: string;
    product: TopProductItem | null;
    accent: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div
            style={{
                ...shellCard(t),
                padding: 18,
                borderColor: `${accent}55`,
            }}
        >
            <div style={{ fontSize: 13, color: t.text, fontWeight: 700 }}>{title}</div>
            <div style={{ fontSize: 13, color: t.text, marginTop: 8 }}>{subtitle}</div>

            {product ? (
                <div style={{ marginTop: 14 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        {product.name}
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Quantidade: {product.quantitySold} • Faturamento: {moneyBR(product.grossRevenue)}
                    </div>
                </div>
            ) : (
                <div style={{ fontSize: 14, color: t.text, marginTop: 14 }}>
                    Sem dados ainda.
                </div>
            )}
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

function ProductPreview({
    imageUrl,
    name,
    t,
}: {
    imageUrl: string;
    name: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    if (imageUrl) {
        return (
            <div
                style={{
                    width: 84,
                    height: 84,
                    borderRadius: 18,
                    overflow: "hidden",
                    border: `1px solid ${t.cardBorder}`,
                    background: t.previewBg,
                    flexShrink: 0,
                }}
            >
                <img
                    src={imageUrl}
                    alt={name}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                    }}
                />
            </div>
        );
    }

    return (
        <div
            style={{
                width: 84,
                height: 84,
                borderRadius: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.previewBg,
                display: "grid",
                placeItems: "center",
                color: t.text,
                fontSize: 12,
                fontWeight: 800,
                flexShrink: 0,
                textAlign: "center",
                padding: 8,
                boxSizing: "border-box",
            }}
        >
            Sem foto
        </div>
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