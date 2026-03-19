"use client";

import React from "react";

export default function SupportBanner({
    name,
}: {
    name: string;
}) {
    return (
        <div
            style={{
                width: "100%",
                background: "#f97316",
                color: "#ffffff",
                padding: "10px 16px",
                fontSize: 14,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
            }}
        >
            <span>
                🔧 Modo suporte ativo — {name} está acessando este painel como administrador da plataforma.
            </span>
        </div>
    );
}