"use client";

import React from "react";

export type BookingUnitItem = {
    id: string;
    name: string;
    address?: string;
    imageUrl?: string | null;
    active?: boolean;
};

export default function BookingHomeTab({
    tenantName,
    primary,
    titleColor,
    textColor,
    unitsEnabled,
    units,
    selectedUnitId,
    setSelectedUnitId,
    onGoToAgendamento,
}: {
    tenantName: string;
    primary: string;
    titleColor: string;
    textColor: string;
    unitsEnabled: boolean;
    units: BookingUnitItem[];
    selectedUnitId: string | null;
    setSelectedUnitId: (id: string) => void;
    onGoToAgendamento: () => void;
}) {
    const activeUnits = (units ?? []).filter((unit) => unit.active !== false);
    const selectedUnit = activeUnits.find((u) => u.id === selectedUnitId) ?? null;
    const canGoToBooking = !unitsEnabled || !!selectedUnit;

    return (
        <div style={{ display: "grid", gap: 16 }}>
            <div style={heroCard}>
                <div style={heroGlow(primary)} />
                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: 12 }}>
                    <div
                        style={{
                            display: "inline-flex",
                            width: "fit-content",
                            padding: "8px 12px",
                            borderRadius: 999,
                            border: "1px solid rgba(255,255,255,0.12)",
                            background: "rgba(255,255,255,0.05)",
                            color: textColor,
                            fontWeight: 900,
                            fontSize: 12,
                        }}
                    >
                        Experiência premium
                    </div>

                    <div
                        style={{
                            fontSize: 34,
                            lineHeight: 1,
                            fontWeight: 1000,
                            color: titleColor,
                            letterSpacing: -0.6,
                        }}
                    >
                        {tenantName}
                    </div>

                    <div
                        style={{
                            fontSize: 15,
                            lineHeight: 1.6,
                            color: textColor,
                            opacity: 0.9,
                            maxWidth: 760,
                        }}
                    >
                        Escolha sua unidade, conheça os produtos da barbearia, acompanhe sua
                        assinatura e agende tudo em um fluxo mais elegante e organizado.
                    </div>

                    {unitsEnabled ? (
                        <div
                            style={{
                                display: "inline-flex",
                                width: "fit-content",
                                padding: "8px 12px",
                                borderRadius: 999,
                                border: "1px solid rgba(255,255,255,0.10)",
                                background: selectedUnit
                                    ? `${primary}22`
                                    : "rgba(255,255,255,0.05)",
                                color: titleColor,
                                fontWeight: 900,
                                fontSize: 12,
                            }}
                        >
                            {selectedUnit
                                ? `Unidade escolhida: ${selectedUnit.name}`
                                : "Escolha uma unidade para liberar o agendamento"}
                        </div>
                    ) : null}
                </div>
            </div>

            {unitsEnabled ? (
                <div style={sectionCard}>
                    <div style={sectionTitle}>Escolha a unidade</div>

                    {activeUnits.length === 0 ? (
                        <div style={{ color: textColor, opacity: 0.8 }}>
                            Nenhuma unidade disponível no momento.
                        </div>
                    ) : (
                        <div style={unitsGrid}>
                            {activeUnits.map((unit) => {
                                const active = selectedUnitId === unit.id;

                                return (
                                    <button
                                        key={unit.id}
                                        onClick={() => setSelectedUnitId(unit.id)}
                                        style={{
                                            ...unitCard,
                                            border: active
                                                ? `1px solid ${primary}`
                                                : "1px solid rgba(255,255,255,0.10)",
                                            boxShadow: active
                                                ? `0 0 0 3px ${primary}22, 0 18px 40px rgba(0,0,0,0.18)`
                                                : "0 10px 24px rgba(0,0,0,0.12)",
                                            background: active
                                                ? "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.24) 100%)"
                                                : "rgba(0,0,0,0.18)",
                                            transform: active ? "translateY(-1px)" : "translateY(0px)",
                                        }}
                                    >
                                        {unit.imageUrl ? (
                                            <div style={unitImageWrap}>
                                                <img
                                                    src={unit.imageUrl}
                                                    alt={unit.name}
                                                    style={unitImage}
                                                />
                                            </div>
                                        ) : null}

                                        <div style={{ display: "grid", gap: 8 }}>
                                            <div
                                                style={{
                                                    fontSize: 17,
                                                    fontWeight: 1000,
                                                    color: titleColor,
                                                    lineHeight: 1.1,
                                                }}
                                            >
                                                {unit.name}
                                            </div>

                                            <div
                                                style={{
                                                    fontSize: 13,
                                                    color: textColor,
                                                    opacity: 0.82,
                                                    lineHeight: 1.5,
                                                }}
                                            >
                                                {unit.address || "Endereço não informado"}
                                            </div>

                                            <div
                                                style={{
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    gap: 10,
                                                    marginTop: 4,
                                                    flexWrap: "wrap",
                                                }}
                                            >
                                                <span
                                                    style={{
                                                        fontSize: 12,
                                                        color: textColor,
                                                        opacity: 0.75,
                                                        fontWeight: 800,
                                                    }}
                                                >
                                                    {active ? "Selecionada" : "Toque para escolher"}
                                                </span>

                                                {active ? (
                                                    <div
                                                        style={{
                                                            display: "inline-flex",
                                                            width: "fit-content",
                                                            padding: "7px 10px",
                                                            borderRadius: 999,
                                                            background: `${primary}22`,
                                                            border: `1px solid ${primary}55`,
                                                            color: titleColor,
                                                            fontWeight: 900,
                                                            fontSize: 12,
                                                        }}
                                                    >
                                                        Unidade selecionada
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : null}

            <div style={sectionCard}>
                <div style={sectionTitle}>Acesso rápido</div>

                <div style={quickGrid}>
                    <div style={quickCard}>
                        <div style={quickIcon}>◷</div>
                        <div style={quickTitle}>Agendamento</div>
                        <div style={quickText}>
                            Escolha profissional, serviço e horário com fluxo premium.
                        </div>
                    </div>

                    <div style={quickCard}>
                        <div style={quickIcon}>◫</div>
                        <div style={quickTitle}>Produtos</div>
                        <div style={quickText}>
                            Loja separada com os produtos da barbearia.
                        </div>
                    </div>

                    <div style={quickCard}>
                        <div style={quickIcon}>✦</div>
                        <div style={quickTitle}>Assinatura</div>
                        <div style={quickText}>
                            Consulte seu plano e assine quando quiser.
                        </div>
                    </div>
                </div>
            </div>

            <div style={ctaWrap}>
                <button
                    onClick={() => {
                        if (!canGoToBooking) return;
                        onGoToAgendamento();
                    }}
                    disabled={!canGoToBooking}
                    style={{
                        ...goBtn,
                        background: canGoToBooking
                            ? `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.96) 100%)`
                            : "rgba(255,255,255,0.12)",
                        color: canGoToBooking ? "#08110c" : "rgba(255,255,255,0.45)",
                        cursor: canGoToBooking ? "pointer" : "not-allowed",
                        boxShadow: canGoToBooking
                            ? `0 18px 36px ${primary}33`
                            : "none",
                    }}
                >
                    {unitsEnabled && !selectedUnitId
                        ? "Escolha uma unidade para continuar"
                        : "Ir para agendamento"}
                </button>
            </div>
        </div>
    );
}

const heroCard: React.CSSProperties = {
    position: "relative",
    overflow: "hidden",
    borderRadius: 28,
    border: "1px solid rgba(255,255,255,0.10)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.03) 100%)",
    padding: 24,
    boxShadow: "0 18px 60px rgba(0,0,0,0.24)",
};

function heroGlow(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        top: -40,
        right: -40,
        width: 180,
        height: 180,
        borderRadius: "50%",
        background: `${primary}22`,
        filter: "blur(50px)",
        pointerEvents: "none",
    };
}

const sectionCard: React.CSSProperties = {
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 18,
};

const sectionTitle: React.CSSProperties = {
    fontSize: 18,
    fontWeight: 1000,
    color: "#fff",
    marginBottom: 12,
};

const unitsGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: 12,
};

const unitCard: React.CSSProperties = {
    textAlign: "left",
    borderRadius: 18,
    padding: 16,
    cursor: "pointer",
    transition: "all .18s ease",
};

const unitImageWrap: React.CSSProperties = {
    width: "100%",
    height: 130,
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.18)",
};

const unitImage: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
};

const quickGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
};

const quickCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.16)",
    padding: 16,
};

const quickIcon: React.CSSProperties = {
    fontSize: 18,
    lineHeight: 1,
    opacity: 0.9,
};

const quickTitle: React.CSSProperties = {
    marginTop: 10,
    fontSize: 16,
    fontWeight: 1000,
    color: "#fff",
};

const quickText: React.CSSProperties = {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 1.5,
    color: "rgba(255,255,255,0.82)",
};

const ctaWrap: React.CSSProperties = {
    display: "flex",
    justifyContent: "flex-end",
};

const goBtn: React.CSSProperties = {
    minWidth: 240,
    padding: "14px 18px",
    borderRadius: 18,
    border: "none",
    fontWeight: 1000,
    fontSize: 15,
    transition: "all .18s ease",
};