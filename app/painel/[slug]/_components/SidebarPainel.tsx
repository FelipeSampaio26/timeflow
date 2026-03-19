"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";

type ThemeMode = "dark" | "light";
type UserRole = "admin" | "barber";
type UserType = "administrativo" | "normal" | "admin" | "master";

type SubscriptionConfig = {
    limits?: {
        teamMembers?: number;
        services?: number;
    };
    modules?: Record<string, boolean>;
};

type MenuChild = {
    label: string;
    href: string;
    roles?: UserRole[];
    featureKey?: string;
};

type MenuItem = {
    label: string;
    children?: MenuChild[];
};

function isFeatureEnabled(
    subscriptionConfig: SubscriptionConfig | undefined,
    featureKey?: string
) {
    if (!featureKey) return true;
    return Boolean(subscriptionConfig?.modules?.[featureKey]);
}

export default function SidebarPainel({
    theme,
    role,
    slug,
    tenantName,
    tenantLogoUrl,
    userType,
    productCommissionEnabled = false,
    isMobile = false,
    onToggleTheme,
    subscriptionConfig,
}: {
    theme: ThemeMode;
    role: UserRole;
    slug: string;
    tenantName?: string;
    tenantLogoUrl?: string;
    userType?: UserType | string;
    productCommissionEnabled?: boolean;
    isMobile?: boolean;
    onToggleTheme?: () => void;
    subscriptionConfig?: SubscriptionConfig;
}) {
    const pathname = usePathname();
    const router = useRouter();

    const isDark = theme === "dark";

    const [openKeys, setOpenKeys] = useState<string[]>([
        "INÍCIO",
        "AGENDAMENTOS",
        "INDICADORES",
        "ASSINATURAS",
        "PRODUTOS",
        "FINANCEIRO",
        "RELATÓRIOS",
        "CADASTROS",
        "CRM",
        "SUPORTE",
        "CONFIGURAÇÕES",
    ]);

    const basePath = `/painel/${slug}`;

    const menu = useMemo<MenuItem[]>(() => {
        if (role === "barber") {
            return [
                {
                    label: "AGENDAMENTOS",
                    children: [
                        { label: "Agenda", href: `${basePath}/agendamentos/agenda` },
                        { label: "Histórico", href: `${basePath}/agendamentos/historico` },
                    ],
                },
                {
                    label: "INDICADORES",
                    children: [
                        {
                            label: "Metas da Equipe",
                            href: `${basePath}/indicadores/metas`,
                            featureKey: "indicadores.metasEquipe",
                        },
                    ],
                },
                {
                    label: "PRODUTOS",
                    children: productCommissionEnabled
                        ? [
                            {
                                label: "Vendas",
                                href: `${basePath}/produtos/vendas`,
                                featureKey: "produtos.vendas",
                            },
                        ]
                        : [],
                },
                {
                    label: "RELATÓRIOS",
                    children: [
                        {
                            label: "Comissões",
                            href: `${basePath}/relatorios/comissoes`,
                        },
                    ],
                },
            ];
        }

        return [
            {
                label: "INÍCIO",
                children: [
                    { label: "Dashboard", href: `${basePath}/inicio/dashboard` },
                    {
                        label: "Clientes",
                        href: `${basePath}/inicio/clientes`,
                        featureKey: "inicio.clientes",
                    },
                ],
            },
            {
                label: "AGENDAMENTOS",
                children: [
                    { label: "Agenda", href: `${basePath}/agendamentos/agenda` },
                    { label: "Histórico", href: `${basePath}/agendamentos/historico` },
                ],
            },
            {
                label: "INDICADORES",
                children: [
                    { label: "Taxa de Ocupação", href: `${basePath}/indicadores/ocupacao` },
                    {
                        label: "Metas da Equipe",
                        href: `${basePath}/indicadores/metas`,
                        featureKey: "indicadores.metasEquipe",
                    },
                    { label: "Frequência de Clientes", href: `${basePath}/indicadores/frequencia` },
                ],
            },
            {
                label: "ASSINATURAS",
                children: [
                    {
                        label: "Assinantes",
                        href: `${basePath}/assinaturas/assinantes`,
                        roles: ["admin"],
                        featureKey: "assinaturas.assinantes",
                    },
                    {
                        label: "Cadastrar Plano",
                        href: `${basePath}/assinaturas/planos`,
                        roles: ["admin"],
                        featureKey: "assinaturas.cadastrarPlano",
                    },
                    {
                        label: "Lançamentos Previstos",
                        href: `${basePath}/assinaturas/lancamentos`,
                        roles: ["admin"],
                        featureKey: "assinaturas.lancamentosPrevistos",
                    },
                    {
                        label: "Chargeback",
                        href: `${basePath}/assinaturas/chargeback`,
                        roles: ["admin"],
                        featureKey: "assinaturas.chargeback",
                    },
                ],
            },
            {
                label: "PRODUTOS",
                children: [
                    {
                        label: "Vendas",
                        href: `${basePath}/produtos/vendas`,
                        roles: ["admin"],
                        featureKey: "produtos.vendas",
                    },
                    {
                        label: "Meus Produtos",
                        href: `${basePath}/produtos/meus-produtos`,
                        roles: ["admin"],
                        featureKey: "produtos.meusProdutos",
                    },
                    {
                        label: "Cadastrar Produtos",
                        href: `${basePath}/produtos/cadastrar`,
                        roles: ["admin"],
                        featureKey: "produtos.cadastrarProdutos",
                    },
                    {
                        label: "Vendas Arquivadas",
                        href: `${basePath}/produtos/vendas-arquivadas`,
                        roles: ["admin"],
                        featureKey: "produtos.vendasArquivadas",
                    },
                ],
            },
            {
                label: "FINANCEIRO",
                children: [
                    { label: "Dashboard", href: `${basePath}/financeiro/dashboard`, roles: ["admin"] },
                    {
                        label: "Extrato Financeiro",
                        href: `${basePath}/financeiro/extrato`,
                        roles: ["admin"],
                    },
                ],
            },
            {
                label: "RELATÓRIOS",
                children: [
                    {
                        label: "Comissões",
                        href: `${basePath}/relatorios/comissoes`,
                        roles: ["admin", "barber"],
                    },
                    {
                        label: "Estoque",
                        href: `${basePath}/relatorios/estoque`,
                        roles: ["admin"],
                        featureKey: "relatorios.estoque",
                    },
                    {
                        label: "Produtos mais vendidos",
                        href: `${basePath}/relatorios/produtos-mais-vendidos`,
                        roles: ["admin"],
                        featureKey: "relatorios.produtosMaisVendidos",
                    },
                ],
            },
            {
                label: "CADASTROS",
                children: [
                    { label: "Equipe", href: `${basePath}/cadastros/equipe`, roles: ["admin"] },
                    { label: "Serviços", href: `${basePath}/cadastros/servicos`, roles: ["admin"] },
                ],
            },
            {
                label: "CRM",
                children: [
                    {
                        label: "Whatsapp",
                        href: `${basePath}/CRM/whatsapp`,
                        roles: ["admin"],
                        featureKey: "crm.whatsapp",
                    },
                ],
            },
            {
                label: "SUPORTE",
                children: [
                    { label: "Novo Chamado", href: `${basePath}/suporte/novo` },
                    { label: "Histórico de Chamados", href: `${basePath}/suporte/historico` },
                ],
            },
            {
                label: "CONFIGURAÇÕES",
                children: [
                    {
                        label: "Ajuste de Comissões",
                        href: `${basePath}/configuracoes/comissoes`,
                        roles: ["admin"],
                        featureKey: "configuracoes.ajusteComissoes",
                    },
                ],
            },
        ];
    }, [basePath, productCommissionEnabled, role]);

    const shellBg = isDark
        ? "linear-gradient(180deg, rgba(11,16,31,0.96) 0%, rgba(9,14,27,0.98) 100%)"
        : "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.98) 100%)";

    const shellBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)";
    const titleColor = isDark ? "#ffffff" : "#111827";
    const mutedColor = isDark ? "#8e9ab2" : "#6b7280";
    const groupTitle = isDark ? "#d6def0" : "#374151";
    const itemText = isDark ? "#edf3ff" : "#111827";
    const cardBg = isDark ? "rgba(255,255,255,0.028)" : "rgba(15,23,42,0.03)";
    const hoverBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.045)";
    const activeBg = isDark
        ? "linear-gradient(180deg, rgba(53,224,161,0.16) 0%, rgba(53,224,161,0.10) 100%)"
        : "linear-gradient(180deg, rgba(34,197,94,0.16) 0%, rgba(34,197,94,0.10) 100%)";
    const activeBorder = isDark ? "rgba(53,224,161,0.38)" : "rgba(34,197,94,0.30)";
    const accent = "#34e0a1";

    const displayTenantName = String(tenantName ?? "Seu Estabelecimento")
        .replace(/^cliente[-\s_]*/i, "")
        .replace(/^cliente\s+/i, "")
        .trim();
    const safeTenantLogoUrl = String(tenantLogoUrl ?? "").trim();

    function toggleGroup(label: string) {
        setOpenKeys((prev) =>
            prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
        );
    }

    return (
        <aside
            style={{
                minHeight: isMobile ? "auto" : "calc(100vh - 36px)",
                position: isMobile ? "relative" : "sticky",
                top: isMobile ? undefined : 18,
                borderRadius: 30,
                background: shellBg,
                border: `1px solid ${shellBorder}`,
                boxShadow: isDark
                    ? "0 24px 60px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.04)"
                    : "0 18px 46px rgba(15,23,42,0.08)",
                padding: isMobile ? 14 : 20,
                display: "grid",
                gridTemplateRows: isMobile ? "auto auto auto" : "auto 1fr auto",
                gap: 18,
                backdropFilter: "blur(18px)",
                transition: "background 320ms ease, border-color 320ms ease, box-shadow 320ms ease",
                overflow: "hidden",
            }}
        >
            <div
                style={{
                    position: "relative",
                    borderRadius: 24,
                    padding: isMobile ? 16 : 18,
                    background: isDark
                        ? "linear-gradient(180deg, rgba(19,29,56,0.94) 0%, rgba(13,21,40,0.96) 100%)"
                        : "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
                    border: `1px solid ${shellBorder}`,
                    boxShadow: isDark
                        ? "inset 0 1px 0 rgba(255,255,255,0.04)"
                        : "0 8px 20px rgba(15,23,42,0.05)",
                }}
            >
                <div
                    style={{
                        position: "absolute",
                        top: -24,
                        right: -24,
                        width: 90,
                        height: 90,
                        borderRadius: "50%",
                        background: "rgba(52,224,161,0.10)",
                        filter: "blur(28px)",
                        pointerEvents: "none",
                    }}
                />

                <div style={{ display: "flex", alignItems: "center", gap: 12, position: "relative", zIndex: 2 }}>
                    <div
                        style={{
                            width: 56,
                            height: 56,
                            borderRadius: 18,
                            overflow: "hidden",
                            border: `1px solid ${shellBorder}`,
                            background: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.04)",
                            display: "grid",
                            placeItems: "center",
                            flexShrink: 0,
                            boxShadow: isDark ? "0 10px 28px rgba(0,0,0,0.18)" : "0 8px 20px rgba(15,23,42,0.08)",
                        }}
                    >
                        {safeTenantLogoUrl ? (
                            <img
                                src={safeTenantLogoUrl}
                                alt={displayTenantName}
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    display: "block",
                                }}
                            />
                        ) : (
                            <Image
                                src="/Timeflow-logo.png"
                                alt="TimeFlow"
                                width={36}
                                height={36}
                                style={{ objectFit: "contain" }}
                            />
                        )}
                    </div>

                    <div style={{ minWidth: 0 }}>
                        <div
                            style={{
                                fontSize: 17,
                                fontWeight: 900,
                                color: titleColor,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                            }}
                            title={displayTenantName}
                        >
                            {displayTenantName}
                        </div>

                        <div
                            style={{
                                fontSize: 12.5,
                                color: mutedColor,
                                marginTop: 4,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                            }}
                        >
                            Painel do estabelecimento
                        </div>
                    </div>
                </div>
            </div>

            <div
                style={{
                    overflowY: isMobile ? "visible" : "auto",
                    paddingRight: isMobile ? 0 : 4,
                }}
            >
                {menu.map((group) => {
                    const visibleChildren = (group.children || []).filter((item) => {
                        if (item.roles && !item.roles.includes(role)) return false;
                        if (!isFeatureEnabled(subscriptionConfig, item.featureKey)) return false;
                        return true;
                    });

                    if (!visibleChildren.length) return null;

                    const open = openKeys.includes(group.label);

                    return (
                        <div key={group.label} style={{ marginBottom: 20 }}>
                            <button
                                type="button"
                                onClick={() => toggleGroup(group.label)}
                                style={{
                                    width: "100%",
                                    minHeight: 34,
                                    border: "none",
                                    background: "transparent",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: 0,
                                    cursor: "pointer",
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: 12,
                                        fontWeight: 900,
                                        letterSpacing: 1.1,
                                        color: groupTitle,
                                    }}
                                >
                                    {group.label}
                                </span>
                                <span
                                    style={{
                                        color: mutedColor,
                                        fontSize: 16,
                                        lineHeight: 1,
                                        transform: open ? "rotate(0deg)" : "rotate(-90deg)",
                                        transition: "transform 220ms ease",
                                    }}
                                >
                                    −
                                </span>
                            </button>

                            {open ? (
                                <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                                    {visibleChildren.map((item) => {
                                        const active = pathname === item.href;

                                        return (
                                            <button
                                                key={item.href}
                                                type="button"
                                                onClick={() => router.push(item.href)}
                                                style={{
                                                    minHeight: 46,
                                                    width: "100%",
                                                    borderRadius: 16,
                                                    border: active
                                                        ? `1px solid ${activeBorder}`
                                                        : `1px solid ${shellBorder}`,
                                                    background: active ? activeBg : cardBg,
                                                    color: active ? accent : itemText,
                                                    textAlign: "left",
                                                    padding: "0 14px",
                                                    cursor: "pointer",
                                                    fontWeight: active ? 900 : 700,
                                                    fontSize: 14,
                                                    boxShadow: active ? `0 0 0 3px ${accent}10` : "none",
                                                    transition:
                                                        "transform 180ms ease, background 180ms ease, border-color 180ms ease, box-shadow 180ms ease, color 180ms ease",
                                                }}
                                                onMouseEnter={(e) => {
                                                    if (active) {
                                                        e.currentTarget.style.transform = "translateX(2px)";
                                                        return;
                                                    }
                                                    e.currentTarget.style.background = hoverBg;
                                                    e.currentTarget.style.transform = "translateX(4px)";
                                                }}
                                                onMouseLeave={(e) => {
                                                    if (active) {
                                                        e.currentTarget.style.transform = "translateX(0)";
                                                        return;
                                                    }
                                                    e.currentTarget.style.background = cardBg;
                                                    e.currentTarget.style.transform = "translateX(0)";
                                                }}
                                            >
                                                {item.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>

            <div
                style={{
                    position: "relative",
                    borderRadius: 24,
                    padding: 14,
                    border: `1px solid ${shellBorder}`,
                    background: isDark
                        ? "linear-gradient(180deg, rgba(17,24,43,0.92) 0%, rgba(12,18,34,0.95) 100%)"
                        : "#ffffff",
                    display: "grid",
                    gap: 10,
                    overflow: "hidden",
                }}
            >
                <button
                    type="button"
                    onClick={onToggleTheme}
                    style={{
                        minHeight: 48,
                        borderRadius: 16,
                        border: `1px solid ${shellBorder}`,
                        background: cardBg,
                        color: titleColor,
                        fontSize: 14,
                        fontWeight: 900,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 10,
                        transition: "all 180ms ease",
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-1px)";
                        e.currentTarget.style.background = hoverBg;
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "translateY(0)";
                        e.currentTarget.style.background = cardBg;
                    }}
                >
                    <span>{isDark ? "🌙" : "☀️"}</span>
                    <span>{isDark ? "Modo escuro" : "Modo claro"}</span>
                </button>

                <div
                    style={{
                        marginTop: 4,
                        textAlign: "center",
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: 1.1,
                        color: isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.10)",
                        userSelect: "none",
                        pointerEvents: "none",
                    }}
                >
                    powered by TIMEFLOW
                </div>
            </div>
        </aside>
    );
}