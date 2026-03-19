"use client";

import React, { useEffect, useMemo, useState } from "react";
import { shellCard } from "@/components/ui/shellCard";

type ThemeMode = "dark" | "light";

type ProfessionalItem = {
    id: string;
    name: string;
    serviceCommissionPercent: number;
    productCommissionPercent: number;
};

type ServiceItem = {
    id: string;
    name: string;
    price: number;
    commissionPercent: number | null;
};

type SettingsResponse = {
    tenant: {
        id: string;
        name: string;
        productCommissionEnabled: boolean;
    };
    professionals: ProfessionalItem[];
    services: ServiceItem[];
};

const EMPTY_SETTINGS: SettingsResponse = {
    tenant: {
        id: "",
        name: "",
        productCommissionEnabled: false,
    },
    professionals: [],
    services: [],
};

export default function ConfiguracoesComissoesPage() {
    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [settings, setSettings] = useState<SettingsResponse>(EMPTY_SETTINGS);
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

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
        loadSettings();
    }, []);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    async function loadSettings() {
        try {
            setIsLoading(true);

            const res = await fetch("/api/painel/commissions/settings", {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(
                    data?.details ||
                    data?.error ||
                    "Erro ao carregar configurações de comissão."
                );
                return;
            }

            setSettings(data?.settings || EMPTY_SETTINGS);
            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar configurações de comissão.");
        } finally {
            setIsLoading(false);
        }
    }

    function updateProductCommissionEnabled(value: boolean) {
        setSettings((prev) => ({
            ...prev,
            tenant: {
                ...prev.tenant,
                productCommissionEnabled: value,
            },
        }));
    }

    function updateProfessional(
        professionalId: string,
        field: "serviceCommissionPercent" | "productCommissionPercent",
        value: string
    ) {
        setSettings((prev) => ({
            ...prev,
            professionals: prev.professionals.map((professional) =>
                professional.id === professionalId
                    ? {
                        ...professional,
                        [field]: value === "" ? 0 : Number(value),
                    }
                    : professional
            ),
        }));
    }

    function updateService(serviceId: string, value: string) {
        setSettings((prev) => ({
            ...prev,
            services: prev.services.map((service) =>
                service.id === serviceId
                    ? {
                        ...service,
                        commissionPercent:
                            value.trim() === "" ? null : Number(value),
                    }
                    : service
            ),
        }));
    }

    function validateForm() {
        for (const professional of settings.professionals) {
            if (
                !isValidPercent(professional.serviceCommissionPercent) ||
                !isValidPercent(professional.productCommissionPercent)
            ) {
                return `As comissões do profissional ${professional.name} devem ficar entre 0 e 100.`;
            }
        }

        for (const service of settings.services) {
            if (
                service.commissionPercent !== null &&
                !isValidPercent(service.commissionPercent)
            ) {
                return `A comissão do serviço ${service.name} deve ficar entre 0 e 100 ou ficar vazia.`;
            }
        }

        return "";
    }

    async function handleSave() {
        const error = validateForm();

        if (error) {
            setFeedback(error);
            return;
        }

        try {
            setIsSaving(true);
            setFeedback("");

            const payload = {
                productCommissionEnabled: settings.tenant.productCommissionEnabled,
                professionals: settings.professionals.map((item) => ({
                    id: item.id,
                    serviceCommissionPercent: Number(item.serviceCommissionPercent),
                    productCommissionPercent: Number(item.productCommissionPercent),
                })),
                services: settings.services.map((item) => ({
                    id: item.id,
                    commissionPercent:
                        item.commissionPercent === null
                            ? null
                            : Number(item.commissionPercent),
                })),
            };

            const res = await fetch("/api/painel/commissions/settings", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(
                    data?.details ||
                    data?.error ||
                    "Erro ao salvar configurações de comissão."
                );
                return;
            }

            setFeedback("Configurações de comissão salvas com sucesso.");
            await loadSettings();
        } catch {
            setFeedback("Erro ao salvar configurações de comissão.");
        } finally {
            setIsSaving(false);
        }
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
                            Configuração de Comissões
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Defina as regras de comissão por produto, por profissional e
                            por serviço.
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                        <button
                            type="button"
                            onClick={loadSettings}
                            style={{
                                ...secondaryButtonStyle(t),
                                opacity: isLoading ? 0.7 : 1,
                                cursor: isLoading ? "not-allowed" : "pointer",
                            }}
                            disabled={isLoading || isSaving}
                        >
                            {isLoading ? "Atualizando..." : "Recarregar"}
                        </button>

                        <button
                            type="button"
                            onClick={handleSave}
                            style={{
                                ...primaryButtonStyle(),
                                opacity: isSaving ? 0.7 : 1,
                                cursor: isSaving ? "not-allowed" : "pointer",
                            }}
                            disabled={isLoading || isSaving}
                        >
                            {isSaving ? "Salvando..." : "Salvar comissões"}
                        </button>
                    </div>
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

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Configuração global
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Cliente atual: {settings.tenant.name || "Tenant principal"}
                    </div>
                </div>

                <div
                    style={{
                        borderRadius: 18,
                        border: `1px solid ${t.cardBorder}`,
                        background: t.miniBg,
                        padding: 16,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 16,
                        flexWrap: "wrap",
                    }}
                >
                    <div>
                        <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                            Habilitar comissão sobre produto
                        </div>
                        <div
                            style={{
                                fontSize: 13,
                                color: t.text,
                                marginTop: 6,
                                maxWidth: 620,
                                lineHeight: 1.6,
                            }}
                        >
                            Quando ativado, as vendas de produto entram no cálculo de
                            comissão usando o percentual configurado em cada profissional.
                        </div>
                    </div>

                    <label
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 10,
                            cursor: "pointer",
                            color: t.title,
                            fontWeight: 800,
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={settings.tenant.productCommissionEnabled}
                            onChange={(e) =>
                                updateProductCommissionEnabled(e.target.checked)
                            }
                            style={{ width: 18, height: 18 }}
                        />
                        {settings.tenant.productCommissionEnabled
                            ? "Ativado"
                            : "Desativado"}
                    </label>
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Comissão por profissional
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Defina a comissão padrão de serviço e a comissão de produto para
                        cada profissional.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    {settings.professionals.map((professional) => (
                        <div
                            key={professional.id}
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 16,
                                display: "grid",
                                gap: 14,
                            }}
                        >
                            <div
                                style={{
                                    fontSize: 16,
                                    fontWeight: 900,
                                    color: t.title,
                                }}
                            >
                                {professional.name}
                            </div>

                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                        "repeat(2, minmax(220px, 1fr))",
                                    gap: 14,
                                }}
                            >
                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>
                                        Comissão padrão de serviço (%)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step="0.01"
                                        value={professional.serviceCommissionPercent}
                                        onChange={(e) =>
                                            updateProfessional(
                                                professional.id,
                                                "serviceCommissionPercent",
                                                e.target.value
                                            )
                                        }
                                        style={inputStyle(t)}
                                    />
                                </div>

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>
                                        Comissão de produto (%)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step="0.01"
                                        value={professional.productCommissionPercent}
                                        onChange={(e) =>
                                            updateProfessional(
                                                professional.id,
                                                "productCommissionPercent",
                                                e.target.value
                                            )
                                        }
                                        style={inputStyle(t)}
                                        disabled={!settings.tenant.productCommissionEnabled}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}

                    {!settings.professionals.length && !isLoading ? (
                        <EmptyState
                            t={t}
                            text="Nenhum profissional encontrado para configurar comissão."
                        />
                    ) : null}
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Comissão por serviço
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Se este campo ficar vazio, o sistema usa a comissão padrão do
                        profissional que executou o serviço.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    {settings.services.map((service) => (
                        <div
                            key={service.id}
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 16,
                                display: "grid",
                                gridTemplateColumns:
                                    "minmax(0, 1fr) minmax(180px, 220px)",
                                gap: 14,
                                alignItems: "center",
                            }}
                        >
                            <div>
                                <div
                                    style={{
                                        fontSize: 16,
                                        fontWeight: 900,
                                        color: t.title,
                                    }}
                                >
                                    {service.name}
                                </div>
                                <div
                                    style={{
                                        fontSize: 13,
                                        color: t.text,
                                        marginTop: 6,
                                    }}
                                >
                                    Preço: {moneyBR(service.price)}
                                </div>
                            </div>

                            <div style={{ display: "grid", gap: 8 }}>
                                <label style={labelStyle(t)}>
                                    Comissão do serviço (%)
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="0.01"
                                    value={
                                        service.commissionPercent === null
                                            ? ""
                                            : service.commissionPercent
                                    }
                                    onChange={(e) =>
                                        updateService(service.id, e.target.value)
                                    }
                                    placeholder="Vazio = usa a do profissional"
                                    style={inputStyle(t)}
                                />
                            </div>
                        </div>
                    ))}

                    {!settings.services.length && !isLoading ? (
                        <EmptyState
                            t={t}
                            text="Nenhum serviço encontrado para configurar comissão."
                        />
                    ) : null}
                </div>
            </section>
        </div>
    );
}

function isValidPercent(value: number) {
    return Number.isFinite(value) && value >= 0 && value <= 100;
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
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

function secondaryButtonStyle(
    t: ReturnType<typeof getThemeTokens>
): React.CSSProperties {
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