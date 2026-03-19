"use client";

import React, { useEffect, useMemo, useState } from "react";

type ProductItem = {
    id: string;
    name: string;
    imageUrl?: string | null;
    category?: string | null;
    salePrice: number;
    promoPrice?: number | null;
    description?: string | null;
    stock?: number | null;
    status?: string | null;
};

export type SelectedBookingProduct = {
    id: string;
    name: string;
    price: number;
    quantity: number;
    imageUrl?: string | null;
};

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}

function toMoney(v: number) {
    const n = Number(v || 0);
    return n.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function parseNumber(v: any) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function getProductPrice(product: any) {
    const promo = parseNumber(product?.promo_price ?? product?.promoPrice);
    const sale = parseNumber(product?.sale_price ?? product?.salePrice);
    return promo > 0 ? promo : sale;
}

function getProductImage(product: any) {
    return safeStr(product?.image_url) || safeStr(product?.imageUrl) || null;
}

function getStock(product: any) {
    const n = Number(product?.stock);
    return Number.isFinite(n) ? n : 0;
}

export default function BookingProductsWidget({
    tenantSlug,
    primary,
    titleColor,
    textColor,
    selectedProducts,
    setSelectedProducts,
}: {
    tenantSlug: string;
    primary: string;
    titleColor: string;
    textColor: string;
    selectedProducts: SelectedBookingProduct[];
    setSelectedProducts: React.Dispatch<React.SetStateAction<SelectedBookingProduct[]>>;
}) {
    const [products, setProducts] = useState<ProductItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let alive = true;

        async function loadProducts() {
            setLoading(true);
            setError("");

            try {
                const res = await fetch(`/api/painel/${encodeURIComponent(tenantSlug)}/products`, {
                    cache: "no-store",
                });

                const data = await res.json().catch(() => null);

                if (!alive) return;

                if (!res.ok) {
                    setProducts([]);
                    setError(data?.error || "Não foi possível carregar os produtos.");
                    return;
                }

                const rows = Array.isArray(data?.products) ? data.products : [];

                const normalized: ProductItem[] = rows
                    .map((item: any) => ({
                        id: safeStr(item?.id),
                        name: safeStr(item?.name),
                        imageUrl: getProductImage(item),
                        category: safeStr(item?.category) || null,
                        salePrice: parseNumber(item?.sale_price ?? item?.salePrice),
                        promoPrice: parseNumber(item?.promo_price ?? item?.promoPrice) || null,
                        description: safeStr(item?.description) || null,
                        stock: getStock(item),
                        status: safeStr(item?.status) || null,
                    }))
                    .filter((item: ProductItem) => {
                        const active = safeStr(item.status || "").toLowerCase();
                        return item.id && item.name && (active === "" || active === "active");
                    });

                setProducts(normalized);
            } catch {
                if (!alive) return;
                setProducts([]);
                setError("Erro ao carregar produtos.");
            } finally {
                if (alive) setLoading(false);
            }
        }

        if (tenantSlug) loadProducts();

        return () => {
            alive = false;
        };
    }, [tenantSlug]);

    const visibleProducts = useMemo(() => {
        return products.filter((item) => Number(item.stock || 0) > 0);
    }, [products]);

    function getSelected(productId: string) {
        return selectedProducts.find((item) => item.id === productId) || null;
    }

    function addProduct(product: ProductItem) {
        const stock = Number(product.stock || 0);
        const unitPrice = getProductPrice(product);

        setSelectedProducts((prev) => {
            const existing = prev.find((item) => item.id === product.id);

            if (existing) {
                if (existing.quantity >= stock) return prev;

                return prev.map((item) =>
                    item.id === product.id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }

            return [
                ...prev,
                {
                    id: product.id,
                    name: product.name,
                    price: unitPrice,
                    quantity: 1,
                    imageUrl: product.imageUrl ?? null,
                },
            ];
        });
    }

    function decreaseProduct(productId: string) {
        setSelectedProducts((prev) =>
            prev
                .map((item) =>
                    item.id === productId
                        ? { ...item, quantity: item.quantity - 1 }
                        : item
                )
                .filter((item) => item.quantity > 0)
        );
    }

    function removeProduct(productId: string) {
        setSelectedProducts((prev) => prev.filter((item) => item.id !== productId));
    }

    return (
        <div
            style={{
                borderRadius: 24,
                border: "1px solid rgba(255,255,255,0.10)",
                background:
                    "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)",
                boxShadow: "0 14px 34px rgba(0,0,0,0.18)",
                overflow: "hidden",
            }}
        >
            <div
                style={{
                    padding: "18px 18px 12px",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                }}
            >
                <div
                    style={{
                        fontSize: 16,
                        fontWeight: 1000,
                        color: titleColor,
                        lineHeight: 1.2,
                    }}
                >
                    Deseja adicionar algo ao atendimento?{" "}
                    <span
                        style={{
                            opacity: 0.72,
                            fontWeight: 700,
                            color: textColor,
                        }}
                    >
                        (opcional)
                    </span>
                </div>
            </div>

            <div style={{ display: "grid", gap: 14, padding: 18 }}>
                {loading ? (
                    <div style={{ color: textColor, opacity: 0.82 }}>
                        Carregando produtos...
                    </div>
                ) : error ? (
                    <div
                        style={{
                            borderRadius: 14,
                            border: "1px solid rgba(248,113,113,0.30)",
                            background: "rgba(248,113,113,0.10)",
                            padding: 12,
                            color: "#fecaca",
                            fontWeight: 800,
                            fontSize: 13,
                        }}
                    >
                        {error}
                    </div>
                ) : visibleProducts.length === 0 ? (
                    <div style={{ color: textColor, opacity: 0.8 }}>
                        Nenhum produto disponível no momento.
                    </div>
                ) : (
                    visibleProducts.map((product) => {
                        const selected = getSelected(product.id);
                        const qty = selected?.quantity ?? 0;
                        const unitPrice = getProductPrice(product);
                        const hasPromo =
                            Number(product.promoPrice || 0) > 0 &&
                            Number(product.promoPrice || 0) < Number(product.salePrice || 0);

                        return (
                            <div
                                key={product.id}
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "170px minmax(0,1fr) auto",
                                    gap: 18,
                                    alignItems: "center",
                                    borderRadius: 22,
                                    border: "1px solid rgba(255,255,255,0.10)",
                                    background: "rgba(255,255,255,0.03)",
                                    padding: 14,
                                }}
                                className="tf-product-card"
                            >
                                <div
                                    style={{
                                        width: "100%",
                                        height: 124,
                                        borderRadius: 18,
                                        overflow: "hidden",
                                        border: "1px solid rgba(255,255,255,0.10)",
                                        background: "rgba(0,0,0,0.22)",
                                    }}
                                >
                                    {product.imageUrl ? (
                                        <img
                                            src={product.imageUrl}
                                            alt={product.name}
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                objectFit: "cover",
                                                display: "block",
                                            }}
                                        />
                                    ) : (
                                        <div
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                display: "grid",
                                                placeItems: "center",
                                                color: textColor,
                                                opacity: 0.55,
                                                fontWeight: 900,
                                                letterSpacing: 0.5,
                                            }}
                                        >
                                            PRODUTO
                                        </div>
                                    )}
                                </div>

                                <div style={{ minWidth: 0 }}>
                                    {product.category ? (
                                        <div
                                            style={{
                                                fontSize: 11,
                                                fontWeight: 900,
                                                letterSpacing: 0.7,
                                                opacity: 0.65,
                                                color: textColor,
                                                textTransform: "uppercase",
                                                marginBottom: 6,
                                            }}
                                        >
                                            {product.category}
                                        </div>
                                    ) : null}

                                    <div
                                        style={{
                                            fontSize: 18,
                                            fontWeight: 1000,
                                            color: titleColor,
                                            lineHeight: 1.1,
                                        }}
                                    >
                                        {product.name}
                                    </div>

                                    <div
                                        style={{
                                            marginTop: 8,
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 10,
                                            flexWrap: "wrap",
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: 18,
                                                fontWeight: 1000,
                                                color: titleColor,
                                            }}
                                        >
                                            {toMoney(unitPrice)}
                                        </div>

                                        {hasPromo ? (
                                            <div
                                                style={{
                                                    fontSize: 13,
                                                    color: textColor,
                                                    opacity: 0.58,
                                                    textDecoration: "line-through",
                                                }}
                                            >
                                                {toMoney(Number(product.salePrice || 0))}
                                            </div>
                                        ) : null}
                                    </div>

                                    <div
                                        style={{
                                            marginTop: 10,
                                            fontSize: 13,
                                            color: textColor,
                                            opacity: 0.84,
                                            lineHeight: 1.5,
                                        }}
                                    >
                                        {product.description || "Produto disponível para complementar seu atendimento."}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        display: "grid",
                                        gap: 10,
                                        justifyItems: "end",
                                        minWidth: 150,
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 15,
                                            fontWeight: 1000,
                                            color: titleColor,
                                        }}
                                    >
                                        {toMoney(unitPrice)}
                                    </div>

                                    {qty <= 0 ? (
                                        <button
                                            onClick={() => addProduct(product)}
                                            style={{
                                                minWidth: 138,
                                                padding: "12px 18px",
                                                borderRadius: 16,
                                                border: "1px solid rgba(255,255,255,0.14)",
                                                background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.92) 100%)`,
                                                color: "#07120c",
                                                fontWeight: 1000,
                                                fontSize: 15,
                                                cursor: "pointer",
                                                boxShadow: `0 12px 26px ${primary}30`,
                                            }}
                                        >
                                            + Adicionar
                                        </button>
                                    ) : (
                                        <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                                            <div
                                                style={{
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: 8,
                                                    padding: 6,
                                                    borderRadius: 16,
                                                    border: "1px solid rgba(255,255,255,0.12)",
                                                    background: "rgba(0,0,0,0.20)",
                                                }}
                                            >
                                                <button
                                                    onClick={() => decreaseProduct(product.id)}
                                                    style={qtyBtn}
                                                >
                                                    −
                                                </button>

                                                <div
                                                    style={{
                                                        minWidth: 28,
                                                        textAlign: "center",
                                                        fontWeight: 1000,
                                                        color: titleColor,
                                                    }}
                                                >
                                                    {qty}
                                                </div>

                                                <button
                                                    onClick={() => addProduct(product)}
                                                    disabled={qty >= Number(product.stock || 0)}
                                                    style={{
                                                        ...qtyBtn,
                                                        opacity: qty >= Number(product.stock || 0) ? 0.45 : 1,
                                                        cursor:
                                                            qty >= Number(product.stock || 0)
                                                                ? "not-allowed"
                                                                : "pointer",
                                                    }}
                                                >
                                                    +
                                                </button>
                                            </div>

                                            <button
                                                onClick={() => removeProduct(product.id)}
                                                style={{
                                                    border: "none",
                                                    background: "transparent",
                                                    color: textColor,
                                                    opacity: 0.78,
                                                    cursor: "pointer",
                                                    fontWeight: 800,
                                                    fontSize: 12,
                                                }}
                                            >
                                                remover
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <style>{`
                @media (max-width: 860px) {
                    .tf-product-card {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

const qtyBtn: React.CSSProperties = {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    color: "white",
    fontWeight: 1000,
    fontSize: 18,
    cursor: "pointer",
};