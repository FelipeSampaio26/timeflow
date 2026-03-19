"use client";

import React, { useEffect, useMemo, useState } from "react";

export type CheckoutProductLine = {
    id: string;
    name: string;
    quantity: number;
    lineTotal: number;
};

export type CheckoutPaymentMode = "MP" | "SUBSCRIPTION";

export default function BookingCheckoutPremium({
    primary,
    titleColor,
    textColor,

    selectedStaffName,
    selectedServiceName,
    selectedServicePriceLabel,
    selectedDateTime,
    selectedUnitName,
    products,
    productsTotal,

    totalLabel,
    amountNumber,

    subscriptionActive,
    subscriptionRemaining,

    customerName,

    onChoosePayment,
    onFinalize,
    canFinalize,
    isLoading = false,
}: {
    primary: string;
    titleColor: string;
    textColor: string;

    selectedStaffName?: string | null;
    selectedServiceName?: string | null;
    selectedServicePriceLabel?: string | null;
    selectedDateTime?: string | null;
    selectedUnitName?: string | null;

    products?: CheckoutProductLine[];
    productsTotal?: number;

    totalLabel?: string | null;
    amountNumber?: number;

    subscriptionActive?: boolean;
    subscriptionRemaining?: number | null;

    customerName?: string | null;

    onChoosePayment?: (mode: CheckoutPaymentMode) => void;
    onFinalize?: () => void;
    canFinalize?: boolean;
    isLoading?: boolean;
}) {
    const [selectedPayment, setSelectedPayment] = useState<CheckoutPaymentMode>(
        subscriptionActive ? "SUBSCRIPTION" : "MP"
    );
    const [pulseTotal, setPulseTotal] = useState(false);

    useEffect(() => {
        setSelectedPayment(subscriptionActive ? "SUBSCRIPTION" : "MP");
    }, [subscriptionActive]);

    useEffect(() => {
        setPulseTotal(true);
        const t = window.setTimeout(() => setPulseTotal(false), 260);
        return () => window.clearTimeout(t);
    }, [amountNumber, totalLabel]);

    const hasProducts = (products?.length ?? 0) > 0;
    const remainingText =
        typeof subscriptionRemaining === "number"
            ? `${subscriptionRemaining} restante(s) no mês`
            : "Assinatura ativa";

    const sections = useMemo(
        () => [
            {
                key: "staff",
                label: "Profissional",
                value: selectedStaffName || "Não selecionado",
                show: !!selectedStaffName,
                delay: "0ms",
            },
            {
                key: "service",
                label: "Serviço",
                value: selectedServiceName || "Não selecionado",
                extra: selectedServicePriceLabel || null,
                show: !!selectedServiceName,
                delay: "50ms",
            },
            {
                key: "date",
                label: "Data e horário",
                value: selectedDateTime || "Não selecionado",
                show: !!selectedDateTime,
                delay: "100ms",
            },
            {
                key: "unit",
                label: "Unidade",
                value: selectedUnitName || "Não selecionado",
                show: !!selectedUnitName,
                delay: "150ms",
            },
        ],
        [
            selectedStaffName,
            selectedServiceName,
            selectedServicePriceLabel,
            selectedDateTime,
            selectedUnitName,
        ]
    );

    function handleChoosePayment(mode: CheckoutPaymentMode) {
        setSelectedPayment(mode);
        onChoosePayment?.(mode);
    }

    return (
        <div style={wrap}>
            <style>{`
                @keyframes tfCheckoutEnter {
                    from {
                        opacity: 0;
                        transform: translateY(12px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes tfSectionEnter {
                    from {
                        opacity: 0;
                        transform: translateY(10px) scale(0.985);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                @keyframes tfShine {
                    0% {
                        transform: translateX(-140%);
                        opacity: 0;
                    }
                    18% {
                        opacity: .45;
                    }
                    55% {
                        opacity: .18;
                    }
                    100% {
                        transform: translateX(220%);
                        opacity: 0;
                    }
                }

                @keyframes tfGlowBar {
                    0% {
                        background-position: 0% 50%;
                    }
                    100% {
                        background-position: 200% 50%;
                    }
                }

                @keyframes tfPulseTotal {
                    0% {
                        transform: scale(1);
                    }
                    45% {
                        transform: scale(1.03);
                    }
                    100% {
                        transform: scale(1);
                    }
                }

                .tf-checkout-card {
                    animation: tfCheckoutEnter .28s ease-out both;
                }

                .tf-checkout-section {
                    animation: tfSectionEnter .28s ease-out both;
                }

                .tf-total-pulse {
                    animation: tfPulseTotal .26s ease-out both;
                }

                .tf-pay-card:hover,
                .tf-summary-mini:hover,
                .tf-product-line:hover {
                    transform: translateY(-1px);
                    border-color: rgba(255,255,255,0.18);
                    box-shadow: 0 16px 32px rgba(0,0,0,0.22);
                }

                .tf-final-btn:hover {
                    transform: translateY(-1px);
                }

                .tf-final-btn:active {
                    transform: scale(0.985);
                }

                @media (max-width: 980px) {
                    .tf-checkout-grid {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>

            <div className="tf-checkout-card" style={card}>
                <div style={topGlowBar(primary)} />

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr) 300px",
                        gap: 16,
                    }}
                    className="tf-checkout-grid"
                >
                    <div style={{ minWidth: 0, display: "grid", gap: 14 }}>
                        <div style={heroHead}>
                            <div>
                                <div style={{ ...eyebrow, color: textColor }}>
                                    ETAPA FINAL
                                </div>
                                <h2 style={{ ...mainTitle, color: titleColor }}>
                                    Confirmar agendamento
                                </h2>
                                <div style={{ ...subTitle, color: textColor }}>
                                    Revise os detalhes e finalize sua experiência premium.
                                </div>
                            </div>

                            {customerName ? (
                                <div style={customerPill}>
                                    Cliente: <b>{customerName}</b>
                                </div>
                            ) : null}
                        </div>

                        <div style={{ display: "grid", gap: 12 }}>
                            {sections
                                .filter((item) => item.show)
                                .map((item) => (
                                    <div
                                        key={item.key}
                                        className="tf-checkout-section tf-summary-mini"
                                        style={{
                                            ...summaryBox,
                                            animationDelay: item.delay,
                                        }}
                                    >
                                        <div style={{ ...summaryLabel, color: textColor }}>
                                            {item.label}
                                        </div>

                                        <div style={{ ...summaryValue, color: titleColor }}>
                                            {item.value}
                                        </div>

                                        {item.key === "service" && "extra" in item && item.extra ? (
                                            <>
                                                <div style={divider} />

                                                <div style={subTotalRow}>
                                                    <span style={{ ...summaryLabel, color: textColor }}>
                                                        Valor do serviço
                                                    </span>
                                                    <span style={{ ...summaryValue, color: titleColor, marginTop: 0, fontSize: 15 }}>
                                                        {item.extra}
                                                    </span>
                                                </div>
                                            </>
                                        ) : null}
                                    </div>
                                ))}

                            {hasProducts ? (
                                <div
                                    className="tf-checkout-section"
                                    style={{
                                        ...blockCard,
                                        animationDelay: "200ms",
                                    }}
                                >
                                    <div style={{ ...blockTitle, color: titleColor }}>
                                        Adicionais da loja
                                    </div>

                                    <div style={{ display: "grid", gap: 10 }}>
                                        {products?.map((item) => (
                                            <div
                                                key={item.id}
                                                className="tf-product-line"
                                                style={productLine}
                                            >
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ ...productName, color: titleColor }}>
                                                        {item.name}
                                                    </div>
                                                    <div style={{ ...productMeta, color: textColor }}>
                                                        {item.quantity}x item(ns)
                                                    </div>
                                                </div>

                                                <div style={{ ...productPrice, color: titleColor }}>
                                                    {toMoney(item.lineTotal)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div style={divider} />

                                    <div style={subTotalRow}>
                                        <span style={{ ...summaryLabel, color: textColor }}>
                                            Subtotal produtos
                                        </span>
                                        <span style={{ ...summaryValue, color: titleColor }}>
                                            {toMoney(productsTotal || 0)}
                                        </span>
                                    </div>
                                </div>
                            ) : null}

                            <div
                                className="tf-checkout-section"
                                style={{
                                    ...blockCard,
                                    animationDelay: "250ms",
                                }}
                            >
                                <div style={{ ...blockTitle, color: titleColor }}>
                                    Forma de pagamento
                                </div>

                                <div style={paymentGrid}>
                                    {subscriptionActive ? (
                                        <button
                                            type="button"
                                            className="tf-pay-card"
                                            onClick={() =>
                                                handleChoosePayment("SUBSCRIPTION")
                                            }
                                            style={paymentCard(
                                                selectedPayment === "SUBSCRIPTION",
                                                primary
                                            )}
                                        >
                                            <div style={{ ...paymentTitle, color: titleColor }}>
                                                Assinatura
                                            </div>
                                            <div style={{ ...paymentDesc, color: textColor }}>
                                                {remainingText}
                                            </div>
                                        </button>
                                    ) : null}

                                    <button
                                        type="button"
                                        className="tf-pay-card"
                                        onClick={() => handleChoosePayment("MP")}
                                        style={paymentCard(selectedPayment === "MP", primary)}
                                    >
                                        <div style={{ ...paymentTitle, color: titleColor }}>
                                            Mercado Pago
                                        </div>
                                        <div style={{ ...paymentDesc, color: textColor }}>
                                            PIX ou cartão
                                        </div>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "grid", gap: 14, alignSelf: "start" }}>
                        <div
                            className="tf-checkout-section"
                            style={{
                                ...sideCard,
                                animationDelay: "220ms",
                            }}
                        >
                            <div style={{ ...sideTitle, color: titleColor }}>
                                RESUMO FINAL
                            </div>

                            <div style={{ display: "grid", gap: 12 }}>
                                {selectedStaffName ? (
                                    <div style={sideLineCard}>
                                        <div>
                                            <div style={{ ...sideMainText, color: titleColor }}>
                                                {selectedStaffName}
                                            </div>
                                            <div style={{ ...sideSubText, color: textColor }}>
                                                {selectedServiceName || "Serviço"}
                                            </div>

                                            {selectedServicePriceLabel ? (
                                                <div
                                                    style={{
                                                        marginTop: 6,
                                                        fontSize: 12,
                                                        fontWeight: 900,
                                                        opacity: 0.86,
                                                        color: textColor,
                                                    }}
                                                >
                                                    Serviço: {selectedServicePriceLabel}
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>
                                ) : null}

                                {selectedDateTime ? (
                                    <div style={sideLineCard}>
                                        <div style={{ ...sideSubText, color: textColor }}>
                                            Horário
                                        </div>
                                        <div style={{ ...sideMainText, color: titleColor }}>
                                            {selectedDateTime}
                                        </div>
                                    </div>
                                ) : null}

                                {hasProducts ? (
                                    <div style={sideLineCard}>
                                        <div style={{ ...sideSubText, color: textColor }}>
                                            Loja
                                        </div>
                                        <div style={{ ...sideMainText, color: titleColor }}>
                                            {products?.length} item(ns)
                                        </div>
                                    </div>
                                ) : null}

                                <div style={sideTotalCard}>
                                    <div style={{ ...sideSubText, color: textColor }}>
                                        TOTAL
                                    </div>

                                    <div
                                        className={pulseTotal ? "tf-total-pulse" : ""}
                                        style={{
                                            ...sideTotalValue,
                                            color: titleColor,
                                        }}
                                    >
                                        {totalLabel ?? "—"}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="tf-final-btn"
                            onClick={onFinalize}
                            disabled={!canFinalize || isLoading}
                            style={finalButton(primary, !canFinalize || isLoading)}
                        >
                            <span style={{ position: "relative", zIndex: 2 }}>
                                {isLoading ? "Confirmando..." : "Finalizar "}
                            </span>

                            {!isLoading && canFinalize ? (
                                <span style={shineLayer} />
                            ) : null}
                        </button>

                        <div style={{ ...footerHint, color: textColor }}>
                            Revise tudo com calma. Ao finalizar, o sistema registra o agendamento
                            e segue para a confirmação de pagamento quando necessário.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function toMoney(v: number) {
    const n = Number(v || 0);
    return n.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

const wrap: React.CSSProperties = {
    display: "grid",
};

const card: React.CSSProperties = {
    position: "relative",
    overflow: "hidden",
    borderRadius: 28,
    border: "1px solid rgba(255,255,255,0.12)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.065) 0%, rgba(255,255,255,0.03) 100%)",
    boxShadow: "0 28px 90px rgba(0,0,0,0.32)",
    padding: 18,
    backdropFilter: "blur(12px)",
};

function topGlowBar(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        left: 0,
        top: 0,
        right: 0,
        height: 3,
        background: `linear-gradient(90deg, ${primary}, rgba(255,255,255,0.92), ${primary})`,
        backgroundSize: "200% 100%",
        animation: "tfGlowBar 3.2s linear infinite",
        opacity: 0.95,
    };
}

const heroHead: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    flexWrap: "wrap",
};

const eyebrow: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1,
    opacity: 0.68,
    marginBottom: 8,
};

const mainTitle: React.CSSProperties = {
    margin: 0,
    fontSize: 28,
    lineHeight: 1.05,
    fontWeight: 1000,
};

const subTitle: React.CSSProperties = {
    marginTop: 8,
    fontSize: 14,
    opacity: 0.82,
    lineHeight: 1.45,
};

const customerPill: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
    fontSize: 12,
    fontWeight: 850,
    whiteSpace: "nowrap",
};

const summaryBox: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.035)",
    padding: 14,
    display: "grid",
    gap: 8,
    transition: "all .16s ease",
};

const summaryLabel: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 0.8,
    opacity: 0.68,
    textTransform: "uppercase",
};

const summaryValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 16,
    fontWeight: 1000,
    lineHeight: 1.2,
};

const blockCard: React.CSSProperties = {
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.035)",
    padding: 16,
};

const blockTitle: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 1000,
    marginBottom: 12,
};

const productLine: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(0,0,0,0.12)",
    padding: 12,
    transition: "all .16s ease",
};

const productName: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 950,
};

const productMeta: React.CSSProperties = {
    marginTop: 4,
    fontSize: 12,
    opacity: 0.78,
};

const productPrice: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 1000,
    whiteSpace: "nowrap",
};

const divider: React.CSSProperties = {
    height: 1,
    background: "rgba(255,255,255,0.08)",
    margin: "2px 0",
};

const subTotalRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
};

const paymentGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 10,
};

function paymentCard(active: boolean, primary: string): React.CSSProperties {
    return {
        textAlign: "left",
        borderRadius: 18,
        border: active
            ? `1px solid ${primary}`
            : "1px solid rgba(255,255,255,0.10)",
        background: active
            ? `linear-gradient(180deg, ${primary}14 0%, rgba(255,255,255,0.05) 100%)`
            : "rgba(255,255,255,0.035)",
        padding: 14,
        cursor: "pointer",
        transition: "all .16s ease",
        boxShadow: active ? `0 0 0 3px ${primary}18` : "none",
    };
}

const paymentTitle: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 1000,
};

const paymentDesc: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12,
    opacity: 0.82,
    lineHeight: 1.4,
};

const sideCard: React.CSSProperties = {
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.12)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.16) 100%)",
    padding: 16,
};

const sideTitle: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 1000,
    letterSpacing: 0.5,
    marginBottom: 12,
};

const sideLineCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.03)",
    padding: 12,
};

const sideMainText: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 1000,
    lineHeight: 1.2,
};

const sideSubText: React.CSSProperties = {
    fontSize: 12,
    opacity: 0.78,
};

const sideTotalCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.18)",
    padding: 14,
};

const sideTotalValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 30,
    fontWeight: 1000,
    lineHeight: 1,
};

function finalButton(primary: string, disabled: boolean): React.CSSProperties {
    return {
        position: "relative",
        overflow: "hidden",
        minHeight: 58,
        borderRadius: 18,
        border: disabled
            ? "1px solid rgba(255,255,255,0.08)"
            : "1px solid rgba(255,255,255,0.18)",
        background: disabled
            ? "rgba(255,255,255,0.08)"
            : `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.95) 100%)`,
        color: disabled ? "rgba(255,255,255,0.45)" : "#07120c",
        fontWeight: 1000,
        fontSize: 16,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: disabled ? "none" : `0 20px 36px ${primary}28`,
        transition: "all .16s ease",
    };
}

const shineLayer: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background:
        "linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.0) 25%, rgba(255,255,255,0.45) 48%, rgba(255,255,255,0.0) 72%, transparent 100%)",
    animation: "tfShine 2.8s ease-in-out infinite",
    pointerEvents: "none",
};

const footerHint: React.CSSProperties = {
    fontSize: 12,
    opacity: 0.72,
    lineHeight: 1.45,
    textAlign: "center",
};