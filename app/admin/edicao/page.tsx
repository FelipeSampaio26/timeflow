"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Page() {
    const router = useRouter();
    const [slug, setSlug] = useState("");

    function go(segmento: string) {
        const s = slug.trim();
        if (!s) {
            alert("Digite o slug do cliente");
            return;
        }

        router.push(`/admin/edicao/${segmento}/${s}`);
    }

    return (
        <div
            style={{
                minHeight: "100vh",
                background: "#0f172a",
                color: "white",
                padding: "40px",
                fontFamily: "sans-serif",
            }}
        >
            <h1 style={{ fontSize: 28, marginBottom: 10 }}>TimeFlow</h1>
            <p style={{ opacity: 0.7, marginBottom: 30 }}>
                Escolha o segmento do cliente e abra o editor.
            </p>

            <div style={{ marginBottom: 30 }}>
                <input
                    placeholder="slug do cliente (ex: teste-felipe)"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    style={{
                        padding: "12px 16px",
                        borderRadius: 8,
                        border: "none",
                        width: 260,
                        marginRight: 10,
                    }}
                />
            </div>

            <div
                style={{
                    display: "flex",
                    gap: 20,
                    flexWrap: "wrap",
                }}
            >
                <button
                    onClick={() => go("barbearia-odonto")}
                    style={card}
                >
                    💈 Barbearia / Odonto
                </button>

                <button
                    onClick={() => go("salao")}
                    style={card}
                >
                    ✂️ Salão de Beleza
                </button>

                <button
                    onClick={() => go("casa-festas")}
                    style={card}
                >
                    🎉 Casa de Festas
                </button>
            </div>
        </div>
    );
}

const card = {
    padding: "30px 40px",
    borderRadius: 14,
    border: "1px solid #334155",
    background: "#1e293b",
    cursor: "pointer",
    fontSize: 18,
};