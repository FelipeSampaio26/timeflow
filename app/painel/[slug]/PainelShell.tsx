"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import SidebarPainel from "./_components/SidebarPainel";
import TopbarPainel from "./_components/TopbarPainel";
import SupportBanner from "./_components/SupportBanner";

type ThemeMode = "dark" | "light";
type UserRole = "admin" | "barber";
type SessionType = "admin" | "normal" | "master" | "administrativo";

type SessionUser = {
    memberId: string;
    tenantId: string;
    slug: string;
    name: string;
    login: string;
    role?: string;
    type?: SessionType | string;
    photoUrl?: string;
};

type SubscriptionConfig = {
    limits?: {
        teamMembers?: number;
        services?: number;
    };
    modules?: Record<string, boolean>;
};

type RouteAccessMeta = {
    featureKey?: string;
    allowedRoles?: UserRole[];
    isKnown: boolean;
};

function startsWithPath(pathname: string, target: string) {
    return pathname === target || pathname.startsWith(`${target}/`);
}

function getRouteAccessMeta(pathname: string, basePath: string): RouteAccessMeta {
    if (pathname === basePath || pathname === `${basePath}/`) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    // STANDARD
    if (startsWithPath(pathname, `${basePath}/inicio/dashboard`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/agendamentos/agenda`)) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    if (startsWithPath(pathname, `${basePath}/agendamentos/historico`)) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    if (startsWithPath(pathname, `${basePath}/indicadores/ocupacao`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/indicadores/frequencia`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/financeiro/dashboard`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/financeiro/extrato`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/relatorios/comissoes`)) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    if (startsWithPath(pathname, `${basePath}/cadastros/equipe`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/cadastros/servicos`)) {
        return { isKnown: true, allowedRoles: ["admin"] };
    }

    if (startsWithPath(pathname, `${basePath}/suporte/novo`)) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    if (startsWithPath(pathname, `${basePath}/suporte/historico`)) {
        return { isKnown: true, allowedRoles: ["admin", "barber"] };
    }

    // OPTIONAL
    if (startsWithPath(pathname, `${basePath}/inicio/clientes`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "inicio.clientes",
        };
    }

    if (startsWithPath(pathname, `${basePath}/indicadores/metas`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin", "barber"],
            featureKey: "indicadores.metasEquipe",
        };
    }

    if (startsWithPath(pathname, `${basePath}/assinaturas/assinantes`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "assinaturas.assinantes",
        };
    }

    if (startsWithPath(pathname, `${basePath}/assinaturas/planos`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "assinaturas.cadastrarPlano",
        };
    }

    if (startsWithPath(pathname, `${basePath}/assinaturas/lancamentos`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "assinaturas.lancamentosPrevistos",
        };
    }

    if (startsWithPath(pathname, `${basePath}/assinaturas/chargeback`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "assinaturas.chargeback",
        };
    }

    if (startsWithPath(pathname, `${basePath}/produtos/vendas`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "produtos.vendas",
        };
    }

    if (startsWithPath(pathname, `${basePath}/produtos/meus-produtos`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "produtos.meusProdutos",
        };
    }

    if (startsWithPath(pathname, `${basePath}/produtos/cadastrar`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "produtos.cadastrarProdutos",
        };
    }

    if (startsWithPath(pathname, `${basePath}/produtos/vendas-arquivadas`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "produtos.vendasArquivadas",
        };
    }

    if (startsWithPath(pathname, `${basePath}/relatorios/estoque`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "relatorios.estoque",
        };
    }

    if (startsWithPath(pathname, `${basePath}/relatorios/produtos-mais-vendidos`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "relatorios.produtosMaisVendidos",
        };
    }

    if (startsWithPath(pathname, `${basePath}/CRM/whatsapp`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "crm.whatsapp",
        };
    }

    if (startsWithPath(pathname, `${basePath}/configuracoes/comissoes`)) {
        return {
            isKnown: true,
            allowedRoles: ["admin"],
            featureKey: "configuracoes.ajusteComissoes",
        };
    }

    return {
        isKnown: false,
        allowedRoles: ["admin", "barber"],
    };
}

function isFeatureEnabled(
    subscriptionConfig: SubscriptionConfig | undefined,
    featureKey?: string
) {
    if (!featureKey) return true;
    return Boolean(subscriptionConfig?.modules?.[featureKey]);
}

function canAccessRoute(
    role: UserRole,
    pathname: string,
    basePath: string,
    subscriptionConfig: SubscriptionConfig | undefined
) {
    const meta = getRouteAccessMeta(pathname, basePath);

    if (meta.allowedRoles && !meta.allowedRoles.includes(role)) {
        return false;
    }

    if (meta.featureKey) {
        return isFeatureEnabled(subscriptionConfig, meta.featureKey);
    }

    return true;
}

function getFallbackPath(role: UserRole, basePath: string) {
    if (role === "admin") return `${basePath}/inicio/dashboard`;
    return `${basePath}/agendamentos/agenda`;
}

export default function PainelShell({
    children,
    slug,
    session,
}: {
    children: React.ReactNode;
    slug: string;
    session: SessionUser;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [tenantLogoUrl, setTenantLogoUrl] = useState("");
    const [tenantName, setTenantName] = useState("");
    const [subscriptionConfig, setSubscriptionConfig] = useState<SubscriptionConfig | undefined>(undefined);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const [tenantConfigLoaded, setTenantConfigLoaded] = useState(false);

    const role = useMemo<UserRole>(() => {
        if (
            session.type === "administrativo" ||
            session.type === "admin" ||
            session.type === "master"
        ) {
            return "admin";
        }

        return "barber";
    }, [session.type]);

    const basePath = useMemo(() => `/painel/${slug}`, [slug]);

    const tenantDisplayName = useMemo(() => {
        return (
            String(tenantName ?? "").trim() ||
            String(slug ?? "").trim() ||
            String(session.slug ?? "").trim() ||
            "cliente"
        );
    }, [tenantName, slug, session.slug]);

    const userDisplayName = useMemo(() => {
        return String(session.name ?? "").trim() || String(session.login ?? "").trim() || "Usuário";
    }, [session.name, session.login]);

    const userPhotoUrl = useMemo(() => {
        return String(session.photoUrl ?? "").trim();
    }, [session.photoUrl]);

    useEffect(() => {
        const saved = localStorage.getItem("timeflow:painel:theme");
        if (saved === "dark" || saved === "light") {
            setTheme(saved);
        }
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);
        localStorage.setItem("timeflow:painel:theme", theme);
    }, [theme]);

    useEffect(() => {
        let alive = true;

        async function loadTenantBrand() {
            try {
                setTenantConfigLoaded(false);

                const res = await fetch(`/api/public/tenant/${slug}`, {
                    cache: "no-store",
                });

                const data = await res.json().catch(() => null);

                if (!alive) return;

                const tenant = data?.tenant ?? {};
                const siteConfigJson = tenant?.siteConfigJson ?? {};

                const logo =
                    tenant?.brand?.logoUrl ||
                    siteConfigJson?.brand?.logoUrl ||
                    "";

                const name =
                    tenant?.name ||
                    siteConfigJson?.brand?.name ||
                    "";

                const nextSubscriptionConfig = siteConfigJson?.adminSubscriptionConfig;

                setTenantLogoUrl(String(logo ?? "").trim());
                setTenantName(String(name ?? "").trim());
                setSubscriptionConfig(
                    nextSubscriptionConfig && typeof nextSubscriptionConfig === "object"
                        ? nextSubscriptionConfig
                        : undefined
                );
                setTenantConfigLoaded(true);
            } catch {
                if (!alive) return;
                setTenantLogoUrl("");
                setTenantName("");
                setSubscriptionConfig(undefined);
                setTenantConfigLoaded(true);
            }
        }

        if (slug) {
            loadTenantBrand();
        } else {
            setTenantLogoUrl("");
            setTenantName("");
            setSubscriptionConfig(undefined);
            setTenantConfigLoaded(true);
        }

        return () => {
            alive = false;
        };
    }, [slug]);

    const pageTitle = useMemo(() => {
        const base = `/painel/${slug}`;

        if (pathname.startsWith(`${base}/inicio/clientes`)) return "Clientes";
        if (pathname.startsWith(`${base}/minha-assinatura`)) return "Minha assinatura";
        if (pathname === `${base}` || pathname === `${base}/`) return "Painel";
        if (pathname.startsWith(`${base}/inicio/dashboard`)) return "Início";
        if (pathname.startsWith(`${base}/agendamentos/agenda`)) return "Agenda";
        if (pathname.startsWith(`${base}/agendamentos/historico`)) return "Histórico";
        if (pathname.startsWith(`${base}/indicadores/ocupacao`)) return "Taxa de Ocupação";
        if (pathname.startsWith(`${base}/indicadores/metas`)) return "Metas da Equipe";
        if (pathname.startsWith(`${base}/indicadores/frequencia`)) return "Frequência de Clientes";
        if (pathname.startsWith(`${base}/assinaturas/assinantes`)) return "Assinantes";
        if (pathname.startsWith(`${base}/assinaturas/planos`)) return "Cadastrar Plano";
        if (pathname.startsWith(`${base}/assinaturas/lancamentos`)) return "Lançamentos Previstos";
        if (pathname.startsWith(`${base}/assinaturas/chargeback`)) return "Chargeback";
        if (pathname.startsWith(`${base}/produtos/vendas`)) return "Vendas";
        if (pathname.startsWith(`${base}/produtos/meus-produtos`)) return "Meus Produtos";
        if (pathname.startsWith(`${base}/produtos/cadastrar`)) return "Cadastrar Produtos";
        if (pathname.startsWith(`${base}/produtos/vendas-arquivadas`)) return "Vendas Arquivadas";
        if (pathname.startsWith(`${base}/financeiro/dashboard`)) return "Dashboard Financeiro";
        if (pathname.startsWith(`${base}/financeiro/extrato`)) return "Extrato Financeiro";
        if (pathname.startsWith(`${base}/relatorios/comissoes`)) return "Comissões";
        if (pathname.startsWith(`${base}/relatorios/estoque`)) return "Estoque";
        if (pathname.startsWith(`${base}/relatorios/produtos-mais-vendidos`)) return "Produtos mais vendidos";
        if (pathname.startsWith(`${base}/cadastros/equipe`)) return "Equipe";
        if (pathname.startsWith(`${base}/cadastros/servicos`)) return "Serviços";
        if (pathname.startsWith(`${base}/suporte/novo`)) return "Novo Chamado";
        if (pathname.startsWith(`${base}/suporte/historico`)) return "Histórico de Chamados";
        if (pathname.startsWith(`${base}/configuracoes/comissoes`)) return "Ajuste de Comissões";

        return "Painel";
    }, [pathname, slug]);

    const currentRouteMeta = useMemo(() => {
        return getRouteAccessMeta(pathname, basePath);
    }, [pathname, basePath]);

    const currentRouteAllowed = useMemo(() => {
        if (!tenantConfigLoaded && currentRouteMeta.featureKey) {
            return true;
        }

        return canAccessRoute(role, pathname, basePath, subscriptionConfig);
    }, [role, pathname, basePath, subscriptionConfig, tenantConfigLoaded, currentRouteMeta.featureKey]);

    useEffect(() => {
        if (slug && (pathname === `/painel/${slug}` || pathname === `/painel/${slug}/`)) {
            router.replace(getFallbackPath(role, `/painel/${slug}`));
        }
    }, [pathname, router, slug, role]);

    useEffect(() => {
        if (!tenantConfigLoaded && currentRouteMeta.featureKey) return;

        if (!currentRouteAllowed) {
            router.replace(getFallbackPath(role, basePath));
        }
    }, [
        tenantConfigLoaded,
        currentRouteMeta.featureKey,
        currentRouteAllowed,
        router,
        role,
        basePath,
    ]);

    useEffect(() => {
        setIsMobileSidebarOpen(false);
    }, [pathname]);

    const shellBg =
        theme === "dark"
            ? `
        radial-gradient(circle at 22% 14%, rgba(54, 211, 153, 0.10) 0%, rgba(54, 211, 153, 0.00) 26%),
        radial-gradient(circle at 78% 18%, rgba(59, 130, 246, 0.14) 0%, rgba(59, 130, 246, 0.00) 32%),
        linear-gradient(180deg, #07111f 0%, #091426 42%, #08111f 100%)
      `
            : `
        radial-gradient(circle at 18% 14%, rgba(34, 197, 94, 0.06) 0%, rgba(34, 197, 94, 0.00) 24%),
        radial-gradient(circle at 82% 14%, rgba(59, 130, 246, 0.08) 0%, rgba(59, 130, 246, 0.00) 28%),
        linear-gradient(180deg, #f5f8fc 0%, #eef3f9 100%)
      `;

    const themeVars =
        theme === "dark"
            ? {
                "--panel-card-bg":
                    "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
                "--panel-card-border": "rgba(255,255,255,0.08)",
                "--panel-card-shadow":
                    "0 20px 46px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.04)",
                "--panel-title": "#ffffff",
                "--panel-text": "#b7c3da",
                "--panel-muted": "#93a3bf",
                "--panel-metric-title": "#d8e1f4",
                "--panel-mini-bg":
                    "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
                "--panel-chart-box":
                    "linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.08) 100%)",
                "--panel-profile-avatar":
                    "linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(110,110,130,0.35) 100%)",
                "--panel-primary-btn-bg":
                    "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
                "--panel-primary-btn-text": "#07261c",
                "--panel-primary-btn-border": "rgba(74, 255, 186, 0.28)",
                "--panel-primary-btn-shadow": "0 18px 34px rgba(57,232,169,0.16)",
                "--panel-secondary-btn-bg": "rgba(255,255,255,0.04)",
                "--panel-secondary-btn-border": "rgba(255,255,255,0.10)",
                "--panel-secondary-btn-text": "#ffffff",
                "--panel-chart-grid": "rgba(255,255,255,0.07)",
                "--panel-chart-line": "rgba(62,226,168,0.95)",
                "--panel-chart-point": "#3ee2a8",
            }
            : {
                "--panel-card-bg":
                    "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
                "--panel-card-border": "rgba(15,23,42,0.08)",
                "--panel-card-shadow":
                    "0 18px 42px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.60)",
                "--panel-title": "#0f172a",
                "--panel-text": "#475569",
                "--panel-muted": "#64748b",
                "--panel-metric-title": "#334155",
                "--panel-mini-bg":
                    "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
                "--panel-chart-box":
                    "linear-gradient(180deg, rgba(255,255,255,0.75) 0%, rgba(241,245,249,0.95) 100%)",
                "--panel-profile-avatar":
                    "linear-gradient(180deg, rgba(226,232,240,1) 0%, rgba(203,213,225,1) 100%)",
                "--panel-primary-btn-bg":
                    "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
                "--panel-primary-btn-text": "#ffffff",
                "--panel-primary-btn-border": "rgba(34,197,94,0.24)",
                "--panel-primary-btn-shadow": "0 18px 30px rgba(34,197,94,0.12)",
                "--panel-secondary-btn-bg": "rgba(255,255,255,0.72)",
                "--panel-secondary-btn-border": "rgba(15,23,42,0.10)",
                "--panel-secondary-btn-text": "#0f172a",
                "--panel-chart-grid": "rgba(15,23,42,0.08)",
                "--panel-chart-line": "#22c55e",
                "--panel-chart-point": "#22c55e",
            };

    if (!tenantConfigLoaded && currentRouteMeta.featureKey) {
        return null;
    }

    if (tenantConfigLoaded && !currentRouteAllowed) {
        return null;
    }

    return (
        <>
            {session.type === "master" ? <SupportBanner name={session.name} /> : null}

            <div
                style={{
                    minHeight: "100vh",
                    background: shellBg,
                    color: theme === "dark" ? "#ffffff" : "#0f172a",
                    transition: "background 0.3s ease, color 0.3s ease",
                    ...(themeVars as React.CSSProperties),
                }}
            >
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "304px 1fr",
                        gap: 18,
                        padding: 18,
                    }}
                    className="painel-shell-grid"
                >
                    <div className="painel-sidebar-desktop">
                        <SidebarPainel
                            theme={theme}
                            role={role}
                            slug={slug}
                            tenantName={tenantDisplayName}
                            tenantLogoUrl={tenantLogoUrl}
                            userType={session.type}
                            subscriptionConfig={subscriptionConfig}
                            onToggleTheme={() =>
                                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
                            }
                        />
                    </div>

                    {isMobileSidebarOpen ? (
                        <div
                            className="painel-mobile-overlay"
                            onClick={() => setIsMobileSidebarOpen(false)}
                            style={{
                                position: "fixed",
                                inset: 0,
                                background: "rgba(2,6,23,0.58)",
                                backdropFilter: "blur(8px)",
                                zIndex: 70,
                            }}
                        />
                    ) : null}

                    <div
                        className={`painel-sidebar-mobile ${isMobileSidebarOpen ? "open" : ""}`}
                        style={{
                            position: "fixed",
                            top: 0,
                            left: 0,
                            bottom: 0,
                            width: "min(88vw, 340px)",
                            padding: 14,
                            zIndex: 80,
                            transform: isMobileSidebarOpen ? "translateX(0)" : "translateX(-110%)",
                            transition: "transform 260ms ease",
                        }}
                    >
                        <SidebarPainel
                            theme={theme}
                            role={role}
                            slug={slug}
                            tenantName={tenantDisplayName}
                            tenantLogoUrl={tenantLogoUrl}
                            userType={session.type}
                            subscriptionConfig={subscriptionConfig}
                            isMobile
                            onToggleTheme={() =>
                                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
                            }
                        />
                    </div>

                    <div
                        style={{
                            minWidth: 0,
                            display: "grid",
                            gridTemplateRows: "88px 1fr",
                            gap: 14,
                        }}
                    >
                        <TopbarPainel
                            title={pageTitle}
                            theme={theme}
                            tenantName={tenantDisplayName}
                            userName={userDisplayName}
                            userPhotoUrl={userPhotoUrl}
                            userType={session.type}
                            basePath={basePath}
                            onOpenMenu={() => setIsMobileSidebarOpen(true)}
                        />

                        <main
                            style={{
                                padding: "0 4px 24px",
                                overflowX: "auto",
                            }}
                        >
                            <div
                                style={{
                                    maxWidth: 1280,
                                    margin: "0 auto",
                                }}
                            >
                                {children}
                            </div>
                        </main>
                    </div>
                </div>

                <style jsx>{`
                    .painel-sidebar-mobile {
                        display: none;
                    }

                    @media (max-width: 1100px) {
                        .painel-shell-grid {
                            grid-template-columns: 1fr !important;
                        }

                        .painel-sidebar-desktop {
                            display: none;
                        }

                        .painel-sidebar-mobile {
                            display: block;
                        }
                    }
                `}</style>
            </div>
        </>
    );
}