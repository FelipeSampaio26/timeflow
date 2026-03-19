"use client";

import { shellCard } from "@/components/ui/shellCard";
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";
type PaymentMethod = "cash" | "pix" | "card" | "other";

type ArchivedSaleItem = {
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    productId: string;
    productName: string;
    productImageUrl: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    totalAmount: number;
    saleStatus: SaleStatus;
    pickupStatus: PickupStatus;
    pickupCode: string;
    createdAt: string;
    archivedAt: string | null;
    pickedUpAt: string | null;
    pickedUpBy: string | null;
    source?: "online" | "presential";
    paymentMethod?: PaymentMethod;
    sellerName?: string;
};

export default function VendasArquivadasPage() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "");

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [sales, setSales] = useState<ArchivedSaleItem[]>([]);
    const [search, setSearch] = useState("");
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
        if (!slug) return;
        loadArchivedSales();
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const filteredSales = useMemo(() => {
        const term = search.trim().toLowerCase();

        return sales.filter((sale) => {
            if (!term) return true;

            return (
                sale.orderNumber.toLowerCase().includes(term) ||
                sale.customerName.toLowerCase().includes(term) ||
                sale.customerPhone.toLowerCase().includes(term) ||
                sale.productName.toLowerCase().includes(term) ||
                String(sale.sellerName ?? "").toLowerCase().includes(term)
            );
        });
    }, [sales, search]);

    async function loadArchivedSales() {
        try {
            setIsLoading(true);

            const res = await fetch(`/api/painel/${slug}/sales/archived`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar vendas arquivadas.");
                return;
            }

            setSales(Array.isArray(data?.sales) ? data.sales : []);
        } catch {
            setFeedback("Erro ao carregar vendas arquivadas.");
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
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Vendas arquivadas
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Histórico arquivado de vendas com mais de 2 meses.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Buscar venda arquivada</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por pedido, cliente, telefone, produto ou vendedor"
                            style={inputStyle(t)}
                        />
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
                            }}
                        >
                            {feedback}
                        </div>
                    ) : null}
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Histórico
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Total arquivado: {filteredSales.length}
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    {filteredSales.map((sale) => (
                        <div
                            key={sale.id}
                            style={{
                                borderRadius: 20,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 16,
                                display: "grid",
                                gridTemplateColumns: "84px minmax(0,1fr)",
                                gap: 16,
                                alignItems: "center",
                            }}
                        >
                            <ProductPreview
                                imageUrl={sale.productImageUrl}
                                name={sale.productName}
                                t={t}
                            />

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
                                    <div style={{ fontSize: 18, fontWeight: 900, color: t.title }}>
                                        {sale.orderNumber}
                                    </div>

                                    <Badge
                                        text="Arquivada"
                                        color="#64748b"
                                    />

                                    <Badge
                                        text={sale.pickupStatus === "waiting" ? "Aguardando retirada" : "Retirada concluída"}
                                        color={sale.pickupStatus === "waiting" ? "#3b82f6" : "#22c55e"}
                                    />
                                </div>

                                <div style={{ fontSize: 15, color: t.title, fontWeight: 800 }}>
                                    {sale.productName}
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                    Cliente: {sale.customerName} • {sale.customerPhone}
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                    Quantidade: {sale.quantity} • Unitário: {moneyBR(sale.unitPrice)} • Total: {moneyBR(sale.totalPrice)}
                                </div>

                                {(sale.sellerName || sale.paymentMethod) ? (
                                    <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                        {sale.sellerName ? `Vendedor: ${sale.sellerName}` : ""}
                                        {sale.sellerName && sale.paymentMethod ? " • " : ""}
                                        {sale.paymentMethod ? `Pagamento: ${paymentMethodLabel(sale.paymentMethod)}` : ""}
                                    </div>
                                ) : null}

                                <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                    Criada em: {formatDateTimeBR(sale.createdAt)}
                                    {sale.archivedAt ? ` • Arquivada em: ${formatDateTimeBR(sale.archivedAt)}` : ""}
                                </div>
                            </div>
                        </div>
                    ))}

                    {!filteredSales.length && !isLoading ? (
                        <div
                            style={{
                                borderRadius: 18,
                                padding: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                color: t.text,
                            }}
                        >
                            Nenhuma venda arquivada encontrada.
                        </div>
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

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function paymentMethodLabel(value: PaymentMethod) {
    if (value === "cash") return "Dinheiro";
    if (value === "pix") return "PIX";
    if (value === "card") return "Cartão";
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