"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type CartItem = {
    id: string;
    name: string;
    quantity: number;
    price: number;
    imageUrl?: string | null;
};

type SuggestedItem = {
    id: string;
    name: string;
    price: number;
    imageUrl?: string | null;
    reason?: string;
};

type Props = {
    open: boolean;
    items: CartItem[];
    primaryColor: string;
    onClose: () => void;
    onGoBooking: () => void;
    onCheckoutOnlyProducts: () => void;
    onUpdateItem: (id: string, quantity: number) => void;
    onRemoveItem: (id: string) => void;

    selectedServiceName?: string | null;
    subscriptionActive?: boolean;
    subscriptionLabel?: string | null;

    suggestedProducts?: SuggestedItem[];
    onAddSuggestedProduct?: (productId: string) => void;
};

function toMoney(v: number) {
    return Number(v || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function clamp(n: number, min: number, max: number) {
    return Math.max(min, Math.min(max, n));
}

function getInitials(name: string) {
    const clean = String(name || "").trim();
    if (!clean) return "TF";

    const parts = clean.split(/\s+/).slice(0, 2);
    return parts.map((p) => p[0]?.toUpperCase() || "").join("");
}

function normalize(str: string) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function buildSuggestions(items: CartItem[], selectedServiceName?: string | null): SuggestedItem[] {
    const names = items.map((i) => normalize(i.name));
    const service = normalize(selectedServiceName || "");

    const alreadyHas = (term: string) => names.some((n) => n.includes(term));

    const pool: SuggestedItem[] = [];

    if (service.includes("corte") || service.includes("barba")) {
        if (!alreadyHas("pomada")) {
            pool.push({
                id: "upsell-pomada",
                name: "Pomada Premium",
                price: 39.9,
                imageUrl: null,
                reason: "Combina com corte e finalização",
            });
        }

        if (!alreadyHas("oleo")) {
            pool.push({
                id: "upsell-oleo",
                name: "Óleo para Barba",
                price: 34.9,
                imageUrl: null,
                reason: "Upsell ideal para barba",
            });
        }
    }

    if (service.includes("hidrata") || service.includes("escova")) {
        if (!alreadyHas("mascara")) {
            pool.push({
                id: "upsell-mascara",
                name: "Máscara Capilar",
                price: 49.9,
                imageUrl: null,
                reason: "Continuidade de tratamento",
            });
        }
    }

    if (pool.length === 0) {
        if (!alreadyHas("shampoo")) {
            pool.push({
                id: "upsell-shampoo",
                name: "Shampoo Profissional",
                price: 42.9,
                imageUrl: null,
                reason: "Produto mais escolhido",
            });
        }

        if (!alreadyHas("kit")) {
            pool.push({
                id: "upsell-kit",
                name: "Kit Home Care",
                price: 79.9,
                imageUrl: null,
                reason: "Leve mais resultado pra casa",
            });
        }
    }

    return pool.slice(0, 3);
}

export default function CartFloatingPremium({
    open,
    items,
    primaryColor,
    onClose,
    onGoBooking,
    onCheckoutOnlyProducts,
    onUpdateItem,
    onRemoveItem,
    selectedServiceName,
    subscriptionActive = false,
    subscriptionLabel,
    suggestedProducts = [],
    onAddSuggestedProduct,
}: Props) {
    const [coupon, setCoupon] = useState("");
    const [couponStatus, setCouponStatus] = useState<"idle" | "valid" | "invalid">("idle");
    const [discount, setDiscount] = useState(0);
    const [cashback] = useState(0);
    const [loading, setLoading] = useState(false);

    const [dragCloseY, setDragCloseY] = useState(0);
    const [isDraggingClose, setIsDraggingClose] = useState(false);
    const closeStartYRef = useRef<number | null>(null);



    const safeItems = useMemo(() => {
        return Array.isArray(items)
            ? items.filter((item) => Number(item?.quantity || 0) > 0)
            : [];
    }, [items]);

    const itemsCount = useMemo(() => {
        return safeItems.reduce((acc, item) => acc + Number(item.quantity || 0), 0);
    }, [safeItems]);

    const subtotal = useMemo(() => {
        return safeItems.reduce((acc, i) => acc + Number(i.price || 0) * Number(i.quantity || 0), 0);
    }, [safeItems]);

    const finalTotal = Math.max(0, subtotal - discount);

    const suggestions = useMemo(() => {
        const existingIds = new Set(safeItems.map((item) => String(item.id)));
        return (Array.isArray(suggestedProducts) ? suggestedProducts : []).filter(
            (item) => !existingIds.has(String(item.id))
        );
    }, [safeItems, suggestedProducts]);

    useEffect(() => {
        if (!open) return;

        setLoading(true);
        const t = window.setTimeout(() => setLoading(false), 380);
        return () => window.clearTimeout(t);
    }, [open]);

    useEffect(() => {
        try {
            localStorage.setItem("timeflow_cart_snapshot", JSON.stringify(safeItems));
        } catch {
            // silêncio
        }
    }, [safeItems]);



    function applyCoupon() {
        const code = normalize(coupon).replace(/\s+/g, "");

        if (!code) {
            setDiscount(0);
            setCouponStatus("idle");
            return;
        }

        if (code === "time10") {
            setDiscount(subtotal * 0.1);
            setCouponStatus("valid");
            return;
        }

        if (code === "flow20") {
            setDiscount(Math.min(20, subtotal));
            setCouponStatus("valid");
            return;
        }

        setDiscount(0);
        setCouponStatus("invalid");
    }

    function handleIncrease(item: CartItem) {
        onUpdateItem(item.id, item.quantity + 1);
    }

    function handleDecrease(item: CartItem) {
        onUpdateItem(item.id, item.quantity - 1);
    }

    function handleRemove(itemId: string) {
        onRemoveItem(itemId);
    }
    function addSuggestion(s: SuggestedItem) {
        if (typeof onAddSuggestedProduct === "function") {
            onAddSuggestedProduct(String(s.id));
            return;
        }

        onUpdateItem(String(s.id), 1);
    }
    function onDrawerTouchStart(e: React.TouchEvent<HTMLDivElement>) {
        const y = e.touches[0]?.clientY ?? 0;
        closeStartYRef.current = y;
        setIsDraggingClose(true);
    }

    function onDrawerTouchMove(e: React.TouchEvent<HTMLDivElement>) {
        if (closeStartYRef.current == null) return;

        const currentY = e.touches[0]?.clientY ?? 0;
        const delta = currentY - closeStartYRef.current;

        if (delta > 0) {
            setDragCloseY(clamp(delta, 0, 220));
        }
    }

    function onDrawerTouchEnd() {
        if (dragCloseY > 120) {
            onClose();
        }

        closeStartYRef.current = null;
        setIsDraggingClose(false);
        setDragCloseY(0);
    }


    if (!open) return null;

    return (
        <>
            <style>{`
    @keyframes tfDrawerFade {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @keyframes tfSkeleton {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
    }

    .tf-cart-overlay {
        animation: tfDrawerFade .18s ease-out both;
    }

    .tf-cart-item:hover {
        border-color: rgba(255,255,255,0.16);
        background: linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.04) 100%);
    }

    .tf-cart-action:hover {
        transform: none;
    }

    .tf-cart-action:active {
        transform: none;
    }

    .tf-cart-qty:hover {
        border-color: rgba(255,255,255,0.26);
        background: rgba(255,255,255,0.09);
    }

    .tf-skeleton {
        background: linear-gradient(
            90deg,
            rgba(255,255,255,0.04) 0%,
            rgba(255,255,255,0.10) 50%,
            rgba(255,255,255,0.04) 100%
        );
        background-size: 220% 100%;
        animation: tfSkeleton 1.15s linear infinite;
    }

    ::-webkit-scrollbar {
        width: 8px;
    }

    ::-webkit-scrollbar-thumb {
        background: rgba(255,255,255,0.10);
        border-radius: 999px;
    }

    @media (max-width: 900px) {
        .tf-cart-drawer {
            width: min(100vw, 100vw) !important;
        }
    }
`}</style>
            <div
                className="tf-cart-overlay"
                onClick={onClose}
                style={overlay}
            >
                <aside
                    className="tf-cart-drawer"
                    onClick={(e) => e.stopPropagation()}
                    onTouchStart={onDrawerTouchStart}
                    onTouchMove={onDrawerTouchMove}
                    onTouchEnd={onDrawerTouchEnd}
                    style={{
                        ...drawer,
                        transform: isDraggingClose
                            ? `translateY(${dragCloseY}px)`
                            : "translateY(0)",
                        transition: isDraggingClose ? "none" : "transform .28s ease",
                    }}
                >
                    <div style={topGlow(primaryColor)} />

                    <div style={headerWrap}>
                        <div style={{ display: "grid", gap: 6 }}>
                            <div style={eyebrow}>TIMEFLOW STORE</div>

                            <div style={headerRow}>
                                <div style={headerTitle}>Seu carrinho</div>

                                <div style={badgeBubble(primaryColor)}>
                                    {itemsCount}
                                </div>
                            </div>

                            <div style={headerSub}>
                                {itemsCount > 0
                                    ? `${itemsCount} item(ns) em tempo real`
                                    : "Carrinho inteligente pronto para venda"}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            style={closeBtn}
                        >
                            ✕
                        </button>
                    </div>

                    <div style={contentArea}>
                        {loading ? (
                            <div style={{ display: "grid", gap: 12 }}>
                                {Array.from({ length: 4 }).map((_, idx) => (
                                    <div key={idx} style={skeletonCard}>
                                        <div className="tf-skeleton" style={skeletonImg} />
                                        <div style={{ flex: 1, display: "grid", gap: 8 }}>
                                            <div className="tf-skeleton" style={{ height: 14, borderRadius: 8 }} />
                                            <div className="tf-skeleton" style={{ height: 12, width: "55%", borderRadius: 8 }} />
                                            <div className="tf-skeleton" style={{ height: 32, width: 120, borderRadius: 999 }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : safeItems.length === 0 ? (
                            <div style={emptyWrap}>
                                <div style={emptyOrb(primaryColor)}>🛍️</div>

                                <div style={emptyTitle}>Seu carrinho ainda está em branco</div>

                                <div style={emptyText}>
                                    Adicione produtos e transforme esse espacinho vazio numa pequena máquina de ticket médio.
                                </div>

                                <button
                                    type="button"
                                    className="tf-cart-action"
                                    onClick={onCheckoutOnlyProducts}
                                    style={ghostActionBtn}
                                >
                                    Explorar produtos
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: "grid", gap: 12 }}>
                                {safeItems.map((item) => {
                                    const lineTotal = Number(item.price || 0) * Number(item.quantity || 0);

                                    return (
                                        <div
                                            key={item.id}
                                            style={swipeItemShell}
                                        >
                                            <div
                                                className="tf-cart-item"
                                                style={itemCard}
                                            >
                                                <div style={thumbWrap}>
                                                    {item.imageUrl ? (
                                                        <img
                                                            src={item.imageUrl}
                                                            alt={item.name}
                                                            style={thumbImg}
                                                        />
                                                    ) : (
                                                        <div style={thumbFallback(primaryColor)}>
                                                            {getInitials(item.name)}
                                                        </div>
                                                    )}
                                                </div>

                                                <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 8 }}>
                                                    <div style={{ display: "grid", gap: 4 }}>
                                                        <div style={itemTitle}>{item.name}</div>
                                                        <div style={itemPriceUnit}>{toMoney(item.price)} cada</div>
                                                    </div>

                                                    <div style={itemBottomRow}>
                                                        <div style={qtyWrap}>
                                                            <button
                                                                type="button"
                                                                className="tf-cart-qty"
                                                                onClick={() => handleDecrease(item)}
                                                                style={qtyBtn}
                                                            >
                                                                −
                                                            </button>

                                                            <div style={qtyValue}>{item.quantity}</div>

                                                            <button
                                                                type="button"
                                                                className="tf-cart-qty"
                                                                onClick={() => handleIncrease(item)}
                                                                style={qtyBtn}
                                                            >
                                                                +
                                                            </button>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemove(item.id)}
                                                            style={removeBtn}
                                                        >
                                                            Remover
                                                        </button>
                                                    </div>
                                                </div>

                                                <div style={lineTotalWrap}>
                                                    {toMoney(lineTotal)}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {safeItems.length > 0 ? (
                            <>
                                <div style={sectionCard}>
                                    <div style={sectionTitle}>Cupom e benefícios</div>

                                    <div style={{ display: "grid", gap: 10 }}>
                                        <div style={couponRow}>
                                            <input
                                                placeholder="Cupom de desconto"
                                                value={coupon}
                                                onChange={(e) => setCoupon(e.target.value)}
                                                style={input}
                                            />

                                            <button
                                                type="button"
                                                className="tf-cart-action"
                                                onClick={applyCoupon}
                                                style={applyBtn(primaryColor)}
                                            >
                                                Aplicar
                                            </button>
                                        </div>

                                        <div style={miniInfoGrid}>
                                            <div style={miniInfoBox}>
                                                <span style={miniInfoLabel}>Desconto</span>
                                                <b style={miniInfoValue}>
                                                    {discount > 0 ? `- ${toMoney(discount)}` : "—"}
                                                </b>
                                            </div>

                                            <div style={miniInfoBox}>
                                                <span style={miniInfoLabel}>Cashback</span>
                                                <b style={miniInfoValue}>
                                                    {cashback > 0 ? toMoney(cashback) : "Em breve"}
                                                </b>
                                            </div>
                                        </div>

                                        {couponStatus === "valid" ? (
                                            <div style={couponOk}>Cupom aplicado com sucesso ✨</div>
                                        ) : null}

                                        {couponStatus === "invalid" ? (
                                            <div style={couponBad}>Cupom não encontrado</div>
                                        ) : null}
                                    </div>
                                </div>

                                {(subscriptionActive || subscriptionLabel) ? (
                                    <div style={sectionCard}>
                                        <div style={sectionTitle}>Assinatura</div>
                                        <div style={subscriptionCard}>
                                            <div>
                                                <div style={subscriptionTitle}>Cliente com assinatura</div>
                                                <div style={subscriptionText}>
                                                    {subscriptionLabel || "Benefícios ativos no carrinho"}
                                                </div>
                                            </div>

                                            <div style={subscriptionBadge}>ativa</div>
                                        </div>
                                    </div>
                                ) : null}

                                {suggestions.length > 0 ? (
                                    <div style={sectionCard}>
                                        <div style={sectionTitle}>Sugestões inteligentes</div>

                                        <div style={{ display: "grid", gap: 10 }}>
                                            {suggestions.map((s) => (
                                                <div key={s.id} style={suggestionCard}>
                                                    <div style={suggestionThumb(primaryColor)}>
                                                        {getInitials(s.name)}
                                                    </div>

                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={suggestionTitle}>{s.name}</div>
                                                        <div style={suggestionReason}>
                                                            {s.reason || "Recomendado para aumentar seu resultado"}
                                                        </div>
                                                    </div>

                                                    <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                                                        <div style={suggestionPrice}>{toMoney(s.price)}</div>

                                                        <button
                                                            type="button"
                                                            className="tf-cart-action"
                                                            onClick={() => addSuggestion(s)}
                                                            style={addSuggestionBtn(primaryColor)}
                                                        >
                                                            + adicionar
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : null}
                            </>
                        ) : null}
                    </div>

                    <div style={footer}>
                        <div style={totalsBlock}>
                            <div style={totalLine}>
                                <span style={totalLabel}>Subtotal</span>
                                <span style={totalValueMuted}>{toMoney(subtotal)}</span>
                            </div>

                            <div style={totalLine}>
                                <span style={totalLabel}>Desconto</span>
                                <span style={discount > 0 ? totalValueDiscount : totalValueMuted}>
                                    {discount > 0 ? `- ${toMoney(discount)}` : "—"}
                                </span>
                            </div>

                            <div style={totalLineStrong}>
                                <span style={totalStrongLabel}>Total final</span>
                                <span style={totalStrongValue}>{toMoney(finalTotal)}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="tf-cart-action"
                            onClick={onGoBooking}
                            disabled={safeItems.length === 0}
                            style={mainBtn(primaryColor, safeItems.length === 0)}
                        >
                            Continuar para agendamento
                        </button>

                        <button
                            type="button"
                            className="tf-cart-action"
                            onClick={onCheckoutOnlyProducts}
                            disabled={safeItems.length === 0}
                            style={secondaryBtn(safeItems.length === 0)}
                        >
                            Finalizar Compra
                        </button>

                        <div style={footerHint}>
                            Estrutura pronta para cashback, assinatura no carrinho e checkout one-click.
                        </div>
                    </div>
                </aside>
            </div>
        </>
    );
}

/* styles */

const overlay: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.72)",
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
    zIndex: 999,
    display: "flex",
    justifyContent: "flex-end",
};

const drawer: React.CSSProperties = {
    width: 460,
    maxWidth: "100%",
    height: "100vh",
    background: "linear-gradient(180deg, #090b0d 0%, #0d1014 100%)",
    borderLeft: "1px solid rgba(255,255,255,0.08)",
    boxShadow: "-24px 0 70px rgba(0,0,0,0.35)",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    overflow: "hidden",
};

function topGlow(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        background: `linear-gradient(90deg, ${primary}, rgba(255,255,255,0.92), ${primary})`,
        boxShadow: `0 0 24px ${primary}55`,
        zIndex: 2,
    };
}

const headerWrap: React.CSSProperties = {
    position: "relative",
    zIndex: 3,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
    padding: "22px 20px 16px",
    borderBottom: "1px solid rgba(255,255,255,0.06)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)",
};

const eyebrow: React.CSSProperties = {
    fontSize: 10,
    fontWeight: 900,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.54)",
};

const headerRow: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
};

const headerTitle: React.CSSProperties = {
    fontSize: 24,
    lineHeight: 1,
    fontWeight: 1000,
    color: "#FFFFFF",
};

const headerSub: React.CSSProperties = {
    fontSize: 12,
    lineHeight: 1.45,
    color: "rgba(255,255,255,0.68)",
};

function badgeBubble(primary: string): React.CSSProperties {
    return {
        minWidth: 28,
        height: 28,
        padding: "0 8px",
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.94) 100%)`,
        color: "#07120c",
        fontSize: 12,
        fontWeight: 1000,
        boxShadow: `0 10px 26px ${primary}30`,
    };
}

const closeBtn: React.CSSProperties = {
    width: 42,
    height: 42,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    color: "#FFFFFF",
    fontSize: 16,
    cursor: "pointer",
    flexShrink: 0,
};

const contentArea: React.CSSProperties = {
    flex: 1,
    overflowY: "auto",
    padding: "16px 16px 14px",
    display: "grid",
    gap: 14,
};

const emptyWrap: React.CSSProperties = {
    minHeight: 320,
    display: "grid",
    placeItems: "center",
    alignContent: "center",
    textAlign: "center",
    gap: 10,
    padding: "24px 10px",
};

function emptyOrb(primary: string): React.CSSProperties {
    return {
        width: 92,
        height: 92,
        borderRadius: 999,
        display: "grid",
        placeItems: "center",
        fontSize: 36,
        background: `radial-gradient(circle at 30% 30%, ${primary}35 0%, rgba(255,255,255,0.05) 65%, rgba(255,255,255,0.02) 100%)`,
        border: "1px solid rgba(255,255,255,0.10)",
        boxShadow: `0 18px 50px ${primary}18`,
    };
}

const emptyTitle: React.CSSProperties = {
    fontSize: 18,
    fontWeight: 950,
    color: "#FFFFFF",
};

const emptyText: React.CSSProperties = {
    fontSize: 13,
    lineHeight: 1.6,
    color: "rgba(255,255,255,0.68)",
    maxWidth: 320,
};

const ghostActionBtn: React.CSSProperties = {
    minHeight: 44,
    padding: "0 16px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.05)",
    color: "#FFFFFF",
    fontWeight: 900,
    cursor: "pointer",
};

const skeletonCard: React.CSSProperties = {
    display: "flex",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.03)",
};

const skeletonImg: React.CSSProperties = {
    width: 62,
    height: 62,
    borderRadius: 14,
    flexShrink: 0,
};

const swipeItemShell: React.CSSProperties = {
    position: "relative",
    borderRadius: 18,
};



const itemCard: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
    display: "flex",
    gap: 12,
    alignItems: "center",
    padding: 12,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.03) 100%)",
    backdropFilter: "blur(10px)",
};

const thumbWrap: React.CSSProperties = {
    width: 62,
    height: 62,
    borderRadius: 14,
    overflow: "hidden",
    flexShrink: 0,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.03)",
};

const thumbImg: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
};

function thumbFallback(primary: string): React.CSSProperties {
    return {
        width: "100%",
        height: "100%",
        display: "grid",
        placeItems: "center",
        fontSize: 14,
        fontWeight: 1000,
        color: "#fff",
        background: `linear-gradient(135deg, ${primary}55 0%, rgba(255,255,255,0.08) 100%)`,
    };
}

const itemTitle: React.CSSProperties = {
    fontSize: 14,
    lineHeight: 1.2,
    fontWeight: 950,
    color: "#FFFFFF",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
};

const itemPriceUnit: React.CSSProperties = {
    fontSize: 12,
    lineHeight: 1.4,
    color: "rgba(255,255,255,0.62)",
};

const itemBottomRow: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
};

const qtyWrap: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: 4,
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
};

const qtyBtn: React.CSSProperties = {
    width: 28,
    height: 28,
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.05)",
    color: "#FFFFFF",
    cursor: "pointer",
    fontSize: 16,
    lineHeight: 1,
};

const qtyValue: React.CSSProperties = {
    minWidth: 24,
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: 900,
};

const removeBtn: React.CSSProperties = {
    border: "none",
    background: "transparent",
    color: "rgba(255,255,255,0.58)",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
};

const lineTotalWrap: React.CSSProperties = {
    whiteSpace: "nowrap",
    fontSize: 13,
    fontWeight: 1000,
    color: "#FFFFFF",
};

const sectionCard: React.CSSProperties = {
    display: "grid",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)",
};

const sectionTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 950,
    color: "#FFFFFF",
};

const couponRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 100px",
    gap: 10,
};

const input: React.CSSProperties = {
    width: "100%",
    height: 42,
    borderRadius: 12,
    padding: "0 12px",
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
    color: "#FFFFFF",
    outline: "none",
    fontSize: 13,
};

const applyBtn = (primary: string): React.CSSProperties => ({
    width: "100%",
    height: 42,
    borderRadius: 12,
    border: "none",
    background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.94) 100%)`,
    color: "#07120c",
    fontWeight: 1000,
    cursor: "pointer",
    fontSize: 13,
});

const miniInfoGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
};

const miniInfoBox: React.CSSProperties = {
    display: "grid",
    gap: 4,
    padding: 12,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
};

const miniInfoLabel: React.CSSProperties = {
    fontSize: 11,
    color: "rgba(255,255,255,0.58)",
    textTransform: "uppercase",
    letterSpacing: 0.7,
    fontWeight: 900,
};

const miniInfoValue: React.CSSProperties = {
    fontSize: 13,
    color: "#FFFFFF",
};

const couponOk: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    color: "rgba(134,239,172,0.95)",
};

const couponBad: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    color: "rgba(252,165,165,0.95)",
};

const subscriptionCard: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    border: "1px solid rgba(34,197,94,0.24)",
    background: "rgba(34,197,94,0.10)",
};

const subscriptionTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 950,
    color: "#FFFFFF",
};

const subscriptionText: React.CSSProperties = {
    marginTop: 4,
    fontSize: 12,
    color: "rgba(255,255,255,0.70)",
};

const subscriptionBadge: React.CSSProperties = {
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(255,255,255,0.10)",
    color: "#fff",
    fontSize: 11,
    fontWeight: 1000,
    textTransform: "uppercase",
};

const suggestionCard: React.CSSProperties = {
    display: "flex",
    gap: 10,
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
};

const suggestionThumb = (primary: string): React.CSSProperties => ({
    width: 44,
    height: 44,
    borderRadius: 12,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    fontSize: 11,
    fontWeight: 1000,
    color: "#fff",
    background: `linear-gradient(135deg, ${primary}50 0%, rgba(255,255,255,0.08) 100%)`,
});

const suggestionTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 900,
    color: "#FFFFFF",
};

const suggestionReason: React.CSSProperties = {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 1.45,
    color: "rgba(255,255,255,0.62)",
};

const suggestionPrice: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 1000,
    color: "#FFFFFF",
    whiteSpace: "nowrap",
};

const addSuggestionBtn = (primary: string): React.CSSProperties => ({
    minHeight: 32,
    padding: "0 10px",
    borderRadius: 999,
    border: "none",
    background: primary,
    color: "#07120c",
    fontSize: 12,
    fontWeight: 1000,
    cursor: "pointer",
    whiteSpace: "nowrap",
});

const footer: React.CSSProperties = {
    padding: "16px 16px 18px",
    borderTop: "1px solid rgba(255,255,255,0.08)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.14) 100%)",
    display: "grid",
    gap: 10,
};

const totalsBlock: React.CSSProperties = {
    display: "grid",
    gap: 8,
    padding: 12,
    borderRadius: 16,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.08)",
};

const totalLine: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
};

const totalLineStrong: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
    paddingTop: 8,
    borderTop: "1px solid rgba(255,255,255,0.08)",
};

const totalLabel: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(255,255,255,0.62)",
};

const totalStrongLabel: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 950,
    color: "#FFFFFF",
};

const totalValueMuted: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(255,255,255,0.70)",
    fontWeight: 900,
};

const totalValueDiscount: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(134,239,172,0.95)",
    fontWeight: 1000,
};

const totalStrongValue: React.CSSProperties = {
    fontSize: 24,
    color: "#FFFFFF",
    fontWeight: 1000,
    lineHeight: 1,
};

const mainBtn = (primary: string, disabled: boolean): React.CSSProperties => ({
    width: "100%",
    minHeight: 52,
    borderRadius: 14,
    background: disabled
        ? "rgba(255,255,255,0.08)"
        : `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.95) 100%)`,
    border: "none",
    color: disabled ? "rgba(255,255,255,0.38)" : "#07120c",
    fontWeight: 1000,
    fontSize: 14,
    cursor: disabled ? "not-allowed" : "pointer",
    boxShadow: disabled ? "none" : `0 16px 40px ${primary}28`,
});

const secondaryBtn = (disabled: boolean): React.CSSProperties => ({
    width: "100%",
    minHeight: 48,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.04)",
    color: disabled ? "rgba(255,255,255,0.38)" : "#FFFFFF",
    fontWeight: 1000,
    fontSize: 13,
    cursor: disabled ? "not-allowed" : "pointer",
});

const footerHint: React.CSSProperties = {
    fontSize: 11,
    lineHeight: 1.5,
    textAlign: "center",
    color: "rgba(255,255,255,0.50)",
};