"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { MasterSessionData } from "@/lib/auth-master";

type NavItem = {
    label: string;
    href?: string;
    icon: string;
    disabled?: boolean;
    badge?: string;
};

const NAV_ITEMS: NavItem[] = [
    { label: "Início", href: "/admin", icon: "⌂" },
    { label: "Indicadores", icon: "◔", disabled: true, badge: "Em breve" },
    { label: "Clientes", href: "/admin/clientes", icon: "◫" },
    { label: "Assinatura", href: "/admin/assinatura", icon: "◌" },
    { label: "Financeiro", href: "/admin/financeiro", icon: "◈" },
    { label: "Equipe", href: "/admin/equipe", icon: "◎" },
    { label: "Mercado Pago", href: "/admin/mercadopago", icon: "◉" },
];

export default function AdminChrome({
    children,
    session,
}: {
    children: React.ReactNode;
    session: MasterSessionData | null;
}) {
    const pathname = usePathname();
    const [search, setSearch] = useState("");

    const isLoginPage = pathname === "/admin/login";
    const pageMeta = useMemo(() => getPageMeta(pathname), [pathname]);

    if (isLoginPage) {
        return <>{children}</>;
    }

    return (
        <>
            <div style={shell} className="admin-shell">
                <aside style={sidebar} className="admin-sidebar">
                    <div style={sidebarInner}>
                        <div style={brandBox}>
                            <div style={brandTop}>
                                <div style={logoWrap}>
                                    <Image
                                        src="/Timeflow-logo.png"
                                        alt="TimeFlow"
                                        width={38}
                                        height={38}
                                        style={logoImg}
                                        priority
                                    />
                                </div>

                                <div style={{ minWidth: 0 }}>
                                    <div style={brandTitle}>TimeFlow</div>
                                    <div style={brandSub}>Painel Administrativo</div>
                                </div>
                            </div>
                        </div>

                        <nav style={nav}>
                            {NAV_ITEMS.map((item) => {
                                const active = item.href ? isRouteActive(pathname, item.href) : false;

                                if (item.disabled || !item.href) {
                                    return (
                                        <div key={item.label} style={navItemDisabled}>
                                            <div style={navItemLeft}>
                                                <span style={navIcon}>{item.icon}</span>
                                                <span>{item.label}</span>
                                            </div>
                                            {item.badge ? <span style={soonBadge}>{item.badge}</span> : null}
                                        </div>
                                    );
                                }

                                return (
                                    <Link
                                        key={item.label}
                                        href={item.href}
                                        style={navItem(active)}
                                        className="tf-btn tf-press"
                                    >
                                        <div style={navItemLeft}>
                                            <span style={navIcon}>{item.icon}</span>
                                            <span>{item.label}</span>
                                        </div>

                                        {active ? <span style={activeDot} /> : null}
                                    </Link>
                                );
                            })}
                        </nav>

                        <div style={sidebarFooter}>
                            {session ? (
                                <div style={profileCard}>
                                    <div style={avatar}>{getInitial(session.name || session.login || "M")}</div>

                                    <div style={{ minWidth: 0 }}>
                                        <div style={profileName}>
                                            {session.name || session.login || "Usuário master"}
                                        </div>
                                        <div style={profileSub}>Acesso total ao painel</div>
                                    </div>
                                </div>
                            ) : (
                                <Link href="/admin/login" style={loginButton} className="tf-btn tf-press">
                                    Entrar no painel
                                </Link>
                            )}

                            {session ? (
                                <Link href="/admin/logout" style={logoutButton} className="tf-btn tf-press">
                                    Sair
                                </Link>
                            ) : null}
                        </div>
                    </div>
                </aside>

                <div style={contentWrap} className="admin-content">
                    <header style={topbar} className="admin-topbar">
                        <div style={topbarHeader} className="admin-topbar-grid">
                            <div style={topbarLeft}>
                                <div style={pageBadge}>{pageMeta.kicker}</div>
                                <h1 style={pageTitle}>{pageMeta.title}</h1>
                                <p style={pageDesc}>{pageMeta.description}</p>
                            </div>

                            <div style={topbarRight} className="admin-topbar-right">
                                <div style={searchWrap} className="admin-search">
                                    <span style={searchIcon}>⌕</span>
                                    <input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={pageMeta.searchPlaceholder}
                                        style={searchInput}
                                    />
                                </div>

                                {session ? (
                                    <div style={sessionPill}>
                                        <div style={sessionAvatar}>
                                            {getInitial(session.name || session.login || "M")}
                                        </div>

                                        <div style={{ minWidth: 0 }}>
                                            <div style={sessionLabel}>Master</div>
                                            <div style={sessionName}>
                                                {session.name || session.login || "Usuário master"}
                                            </div>
                                        </div>
                                    </div>
                                ) : null}

                                {pageMeta.actionHref ? (
                                    <Link href={pageMeta.actionHref} style={ctaButton} className="tf-btn tf-press">
                                        {pageMeta.actionLabel}
                                    </Link>
                                ) : null}
                            </div>
                        </div>
                    </header>

                    <main style={mainContent}>{children}</main>
                </div>
            </div>

            <style jsx>{`
                @media (max-width: 1080px) {
                    .admin-shell {
                        grid-template-columns: 1fr !important;
                    }

                    .admin-sidebar {
                        position: static !important;
                        height: auto !important;
                        min-height: auto !important;
                        width: 100% !important;
                        border-right: none !important;
                        border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
                    }

                    .admin-content {
                        min-width: 0 !important;
                    }

                    .admin-topbar {
                        position: static !important;
                    }
                }

                @media (max-width: 780px) {
                    .admin-topbar-grid {
                        flex-direction: column !important;
                        align-items: stretch !important;
                    }

                    .admin-topbar-right {
                        width: 100% !important;
                        justify-content: stretch !important;
                    }

                    .admin-search {
                        width: 100% !important;
                        min-width: 100% !important;
                    }
                }
            `}</style>
        </>
    );
}

function getPageMeta(pathname: string) {
    if (pathname === "/admin/clientes") {
        return {
            kicker: "GESTÃO",
            title: "Clientes",
            description: "Crie, acompanhe, filtre e direcione para a edição por segmento.",
            actionLabel: "Criar cliente",
            actionHref: "/admin/clientes",
            searchPlaceholder: "Buscar cliente, nome ou slug…",
        };
    }

    if (pathname === "/admin/mercadopago") {
        return {
            kicker: "PAGAMENTOS",
            title: "Mercado Pago",
            description: "Monitoramento de webhooks, pagamentos e assinaturas recorrentes.",
            actionLabel: "Abrir logs",
            actionHref: "/admin/mercadopago",
            searchPlaceholder: "Buscar eventos, actions ou ids…",
        };
    }

    if (pathname === "/admin/assinatura") {
        return {
            kicker: "ASSINATURA",
            title: "Assinatura",
            description: "Controle benefícios, limites e acessos liberados para cada cliente ativo.",
            actionLabel: "Ver clientes",
            actionHref: "/admin/clientes",
            searchPlaceholder: "Buscar cliente ativo, slug ou recurso liberado…",
        };
    }

    if (pathname === "/admin/financeiro") {
        return {
            kicker: "FINANCEIRO",
            title: "Financeiro",
            description: "Recorrências, atrasos, visão mensal e controle operacional.",
            actionLabel: "Abrir financeiro",
            actionHref: "/admin/financeiro",
            searchPlaceholder: "Buscar cliente, status ou cobrança…",
        };
    }

    if (pathname === "/admin/equipe") {
        return {
            kicker: "EQUIPE",
            title: "Equipe",
            description: "Cadastre membros, cargos, permissões e regras de comissão.",
            actionLabel: "Novo membro",
            actionHref: "/admin/equipe",
            searchPlaceholder: "Buscar membro, login ou e-mail…",
        };
    }

    return {
        kicker: "DASHBOARD",
        title: "Início",
        description: "Visão executiva da operação TimeFlow com foco em clientes, métricas e saúde da plataforma.",
        actionLabel: "Ver clientes",
        actionHref: "/admin/clientes",
        searchPlaceholder: "Buscar atalhos, clientes ou páginas…",
    };
}

function isRouteActive(pathname: string, href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
}

function getInitial(name: string) {
    return String(name || "M").trim().charAt(0).toUpperCase();
}

const shell: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "260px minmax(0, 1fr)",
    minHeight: "100vh",
};

const sidebar: React.CSSProperties = {
    position: "sticky",
    top: 0,
    height: "100vh",
    minHeight: "100vh",
    padding: "18px 14px",
    borderRight: "1px solid rgba(255,255,255,0.05)",
    background: "#050b14",
};

const sidebarInner: React.CSSProperties = {
    height: "100%",
    display: "flex",
    flexDirection: "column",
    gap: 18,
};

const brandBox: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 8px 14px 8px",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
};

const brandTop: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
};

const logoWrap: React.CSSProperties = {
    width: 44,
    height: 44,
    borderRadius: 12,
    position: "relative",
    overflow: "hidden",
    border: "1px solid rgba(34,197,94,0.14)",
    background: "rgba(255,255,255,0.02)",
    flex: "0 0 auto",
};

const logoImg: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "contain",
};

const brandTitle: React.CSSProperties = {
    fontWeight: 900,
    fontSize: 21,
    letterSpacing: -0.5,
    lineHeight: 1,
};

const brandSub: React.CSSProperties = {
    marginTop: 4,
    opacity: 0.6,
    fontSize: 11.5,
    lineHeight: 1.2,
};

const nav: React.CSSProperties = {
    display: "grid",
    gap: 8,
    marginTop: 4,
};

function navItem(active: boolean): React.CSSProperties {
    return {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        minHeight: 48,
        padding: "0 12px",
        borderRadius: 12,
        textDecoration: "none",
        color: active ? "#ffffff" : "rgba(255,255,255,0.72)",
        background: active ? "rgba(34,197,94,0.08)" : "transparent",
        border: active ? "1px solid rgba(34,197,94,0.14)" : "1px solid transparent",
        borderLeft: active ? "3px solid #22c55e" : "3px solid transparent",
        fontWeight: 700,
        fontSize: 14,
        boxShadow: "none",
    };
}

const navItemDisabled: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 48,
    padding: "0 12px",
    borderRadius: 12,
    color: "rgba(255,255,255,0.38)",
    background: "transparent",
    border: "1px solid transparent",
    fontWeight: 700,
    fontSize: 14,
};

const navItemLeft: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
};

const navIcon: React.CSSProperties = {
    width: 20,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    opacity: 0.9,
    flex: "0 0 auto",
};

const activeDot: React.CSSProperties = {
    width: 8,
    height: 8,
    borderRadius: 999,
    background: "#22c55e",
    boxShadow: "0 0 14px rgba(34,197,94,0.35)",
    flex: "0 0 auto",
};

const soonBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 22,
    padding: "0 9px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    fontSize: 10.5,
    fontWeight: 800,
    whiteSpace: "nowrap",
};

const sidebarFooter: React.CSSProperties = {
    marginTop: "auto",
    display: "grid",
    gap: 10,
    paddingTop: 14,
    borderTop: "1px solid rgba(255,255,255,0.05)",
};

const profileCard: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 10px",
    borderRadius: 12,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.05)",
};

const avatar: React.CSSProperties = {
    width: 38,
    height: 38,
    borderRadius: 10,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(180deg, rgba(34,197,94,0.95), rgba(22,163,74,0.88))",
    color: "#062312",
    fontWeight: 1000,
    fontSize: 18,
    flex: "0 0 auto",
};

const profileName: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 900,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
};

const profileSub: React.CSSProperties = {
    marginTop: 4,
    fontSize: 11.5,
    color: "rgba(255,255,255,0.58)",
};

const logoutButton: React.CSSProperties = {
    minHeight: 44,
    borderRadius: 12,
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(239,68,68,0.14)",
    background: "rgba(239,68,68,0.06)",
    color: "#fca5a5",
    fontWeight: 800,
};

const loginButton: React.CSSProperties = {
    minHeight: 44,
    borderRadius: 12,
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(34,197,94,0.16)",
    background: "rgba(34,197,94,0.06)",
    color: "white",
    fontWeight: 800,
};

const contentWrap: React.CSSProperties = {
    minWidth: 0,
    display: "grid",
    gridTemplateRows: "auto 1fr",
};

const topbar: React.CSSProperties = {
    position: "sticky",
    top: 0,
    zIndex: 40,
    padding: "18px 22px 0 22px",
    background: "linear-gradient(180deg, rgba(5,11,20,0.82), rgba(5,11,20,0.28) 78%, transparent)",
    backdropFilter: "blur(8px)",
};

const topbarHeader: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
};

const topbarLeft: React.CSSProperties = {
    minWidth: 0,
    flex: "1 1 420px",
};

const pageBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 26,
    padding: "0 10px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "rgba(255,255,255,0.03)",
    color: "rgba(255,255,255,0.62)",
    fontSize: 10.5,
    fontWeight: 800,
    letterSpacing: 1,
};

const pageTitle: React.CSSProperties = {
    margin: "10px 0 0",
    fontSize: 32,
    fontWeight: 1000,
    letterSpacing: -0.9,
    lineHeight: 1.02,
};

const pageDesc: React.CSSProperties = {
    margin: "8px 0 0",
    maxWidth: 720,
    color: "rgba(226,232,240,0.68)",
    fontSize: 13.5,
    lineHeight: 1.5,
};

const topbarRight: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    justifyContent: "flex-end",
    flex: "1 1 420px",
};

const searchWrap: React.CSSProperties = {
    minWidth: 240,
    flex: "1 1 280px",
    display: "flex",
    alignItems: "center",
    gap: 10,
    height: 44,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.03)",
    boxShadow: "none",
};

const searchIcon: React.CSSProperties = {
    fontSize: 13,
    opacity: 0.62,
    flex: "0 0 auto",
};

const searchInput: React.CSSProperties = {
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    color: "white",
    fontSize: 13,
};

const sessionPill: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    padding: "0 10px",
    borderRadius: 12,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.06)",
};

const sessionAvatar: React.CSSProperties = {
    width: 30,
    height: 30,
    borderRadius: 9,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(34,197,94,0.14)",
    border: "1px solid rgba(34,197,94,0.16)",
    color: "#bbf7d0",
    fontWeight: 1000,
    flex: "0 0 auto",
};

const sessionLabel: React.CSSProperties = {
    fontSize: 10.5,
    color: "rgba(255,255,255,0.54)",
    fontWeight: 700,
    lineHeight: 1,
};

const sessionName: React.CSSProperties = {
    marginTop: 4,
    fontSize: 12.5,
    fontWeight: 900,
    maxWidth: 150,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
};

const ctaButton: React.CSSProperties = {
    minHeight: 44,
    padding: "0 14px",
    borderRadius: 12,
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid rgba(34,197,94,0.18)",
    background: "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))",
    color: "#05210f",
    fontWeight: 900,
    boxShadow: "none",
    whiteSpace: "nowrap",
};

const mainContent: React.CSSProperties = {
    padding: "18px 22px 22px 22px",
};