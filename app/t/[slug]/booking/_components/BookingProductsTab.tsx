"use client";

import React from "react";
import BookingProductsWidget, {
    type SelectedBookingProduct,
} from "./BookingProductsWidget";

export default function BookingProductsTab({
    slug,
    primary,
    titleColor,
    textColor,
    selectedProducts,
    setSelectedProducts,
    onGoToAgendamento,
    onBuyOnlyProducts,
}: {
    slug: string;
    primary: string;
    titleColor: string;
    textColor: string;
    selectedProducts: SelectedBookingProduct[];
    setSelectedProducts: React.Dispatch<React.SetStateAction<SelectedBookingProduct[]>>;
    onGoToAgendamento?: () => void;
    onBuyOnlyProducts?: () => void;
}) {
    const total = selectedProducts.reduce(
        (acc, item) => acc + Number(item.price || 0) * Number(item.quantity || 0),
        0
    );

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={heroCard}>
                <div style={{ display: "grid", gap: 8 }}>
                    <div style={{ fontSize: 32, fontWeight: 1000, color: titleColor }}>
                        Loja da barbearia
                    </div>
                    <div style={{ fontSize: 14, color: textColor, opacity: 0.88 }}>
                        Produtos premium selecionados para complementar sua experiência.
                    </div>
                </div>
            </div>

            <BookingProductsWidget
                tenantSlug={slug}
                primary={primary}
                titleColor={titleColor}
                textColor={textColor}
                selectedProducts={selectedProducts}
                setSelectedProducts={setSelectedProducts}
            />


            <div style={footerCard}>
                <div>
                    <div style={{ fontSize: 12, opacity: 0.7, color: textColor }}>
                        TOTAL DA LOJA
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 1000, color: titleColor }}>
                        R$ {Number(total || 0).toFixed(0)}
                    </div>
                </div>
            </div>

            {selectedProducts.length > 0 && (
                <button
                    onClick={onGoToAgendamento}
                    style={{
                        marginTop: 16,
                        width: "100%",
                        padding: 14,
                        borderRadius: 12,
                        background: primary,
                        border: "none",
                        fontWeight: 900,
                    }}
                >
                    Continuar para agendamento
                </button>
            )}

            {selectedProducts.length > 0 && (
                <button
                    onClick={onBuyOnlyProducts}
                    style={{
                        marginTop: 10,
                        width: "100%",
                        padding: 14,
                        borderRadius: 12,
                        background: "#222",
                        border: "1px solid rgba(255,255,255,0.1)",
                        color: "#fff",
                        fontWeight: 900,
                    }}
                >
                    Comprar somente produtos
                </button>
            )}
        </div>
    );
}

const heroCard: React.CSSProperties = {
    borderRadius: 26,
    border: "1px solid rgba(255,255,255,0.10)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.03) 100%)",
    padding: 22,
};

const footerCard: React.CSSProperties = {
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.18)",
    padding: 18,
};