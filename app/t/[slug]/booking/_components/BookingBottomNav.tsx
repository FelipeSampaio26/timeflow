"use client";

import React from "react";

export type BookingBottomTab =
    | "home"
    | "agendamento"
    | "produtos"
    | "assinatura"
    | "perfil";

export default function BookingBottomNav({
    activeTab,
    onChangeTab,
    primary,
    textColor,
    titleColor,
    showProducts = true,
    showSubscription = true,
}: {
    activeTab: BookingBottomTab;
    onChangeTab: (tab: BookingBottomTab) => void;
    primary: string;
    textColor: string;
    titleColor: string;
    showProducts?: boolean;
    showSubscription?: boolean;
}) {
    const items: Array<{
        key: BookingBottomTab;
        label: string;
        icon: string;
    }> = [
            { key: "home", label: "Início", icon: "⌂" },
            { key: "agendamento", label: "Agendar", icon: "◷" },
            ...(showProducts ? [{ key: "produtos" as BookingBottomTab, label: "Produtos", icon: "◫" }] : []),
            ...(showSubscription
                ? [{ key: "assinatura" as BookingBottomTab, label: "Assinatura", icon: "✦" }]
                : []),
            { key: "perfil", label: "Perfil", icon: "◉" },
        ];

    const columns = `repeat(${items.length}, minmax(0,1fr))`;

    return (
        <div style={wrap}>
            <div
                style={{
                    ...shell,
                    gridTemplateColumns: columns,
                }}
            >
                {items.map((item) => {
                    const active = activeTab === item.key;

                    return (
                        <button
                            key={item.key}
                            onClick={() => onChangeTab(item.key)}
                            style={{
                                ...btn,
                                color: active ? "#08110c" : textColor,
                                background: active
                                    ? `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.95) 100%)`
                                    : "transparent",
                                border: active
                                    ? "1px solid rgba(255,255,255,0.22)"
                                    : "1px solid transparent",
                                boxShadow: active
                                    ? `0 10px 24px ${primary}30`
                                    : "none",
                                transform: active ? "translateY(-1px)" : "translateY(0px)",
                            }}
                            aria-pressed={active}
                            aria-label={item.label}
                            title={item.label}
                        >
                            <span
                                style={{
                                    fontSize: 16,
                                    lineHeight: 1,
                                    opacity: active ? 1 : 0.9,
                                }}
                            >
                                {item.icon}
                            </span>

                            <span
                                style={{
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    maxWidth: "100%",
                                }}
                            >
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

const wrap: React.CSSProperties = {
    position: "fixed",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 120,
    padding: "10px 12px calc(10px + env(safe-area-inset-bottom))",
    background: "linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0.0))",
};

const shell: React.CSSProperties = {
    maxWidth: 1100,
    margin: "0 auto",
    display: "grid",
    gap: 8,
    padding: 8,
    borderRadius: 24,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(9,10,11,0.82)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    boxShadow: "0 16px 40px rgba(0,0,0,0.30)",
};

const btn: React.CSSProperties = {
    minHeight: 58,
    borderRadius: 18,
    cursor: "pointer",
    fontWeight: 950,
    fontSize: 13,
    display: "grid",
    justifyItems: "center",
    alignContent: "center",
    gap: 4,
    background: "transparent",
    transition: "all .18s ease",
    padding: "6px 8px",
};