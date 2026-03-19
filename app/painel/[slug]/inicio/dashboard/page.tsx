"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";

type TenantData = {
    id: string;
    name: string;
    slug: string;
    businessType: string | null;
};

export default function PainelInicioPage() {
    const params = useParams<{ slug: string }>();

    const [isTablet, setIsTablet] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [theme, setTheme] = useState<ThemeMode>("dark");

    const [tenant, setTenant] = useState<TenantData | null>(null);
    const [tenantLoading, setTenantLoading] = useState(true);
    const [tenantError, setTenantError] = useState("");

    const slug = String(params?.slug ?? "").trim();

    useEffect(() => {
        function handleResize() {
            setIsTablet(window.innerWidth <= 1180);
            setIsMobile(window.innerWidth <= 760);
        }

        function syncTheme() {
            const current = document.documentElement.getAttribute("data-theme");
            setTheme(current === "light" ? "light" : "dark");
        }

        handleResize();
        syncTheme();

        window.addEventListener("resize", handleResize);

        const observer = new MutationObserver(() => {
            syncTheme();
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        return () => {
            window.removeEventListener("resize", handleResize);
            observer.disconnect();
        };
    }, []);

    useEffect(() => {
        async function loadTenant() {
            if (!slug) {
                setTenantError("Slug do cliente não encontrado.");
                setTenantLoading(false);
                return;
            }

            try {
                setTenantLoading(true);
                setTenantError("");

                const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/tenant`, {
                    cache: "no-store",
                });

                const data = await res.json();

                if (!res.ok) {
                    setTenantError(data?.error || "Erro ao carregar cliente.");
                    setTenant(null);
                    return;
                }

                setTenant(data?.tenant ?? null);
            } catch {
                setTenantError("Erro ao carregar cliente.");
                setTenant(null);
            } finally {
                setTenantLoading(false);
            }
        }

        loadTenant();
    }, [slug]);

    return (
        <>
            <div
                style={{
                    display: "grid",
                    gap: 18,
                    gridTemplateColumns: isTablet ? "1fr" : "minmax(0, 1.65fr) minmax(320px, 0.75fr)",
                }}
            >
                <div style={{ display: "grid", gap: 18 }}>
                    <TenantHeaderCard
                        theme={theme}
                        tenant={tenant}
                        tenantLoading={tenantLoading}
                        tenantError={tenantError}
                        slug={slug}
                    />

                    <HeroCard isMobile={isMobile} theme={theme} tenant={tenant} />

                    <div style={{ display: "grid", gap: 18 }}>
                        <SectionCard
                            theme={theme}
                            title="Frequência de Clientes"
                            content={
                                <div
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: isMobile
                                            ? "1fr"
                                            : "repeat(3, minmax(0, 1fr)) auto",
                                        gap: 14,
                                        alignItems: "stretch",
                                    }}
                                >
                                    <MiniMetricCard
                                        theme={theme}
                                        title="VIP"
                                        value="2"
                                        subtitle="Frequentes neste mês"
                                        glow={theme === "dark" ? "rgba(69, 220, 255, 0.18)" : "rgba(69, 220, 255, 0.10)"}
                                    />
                                    <MiniMetricCard
                                        theme={theme}
                                        title="Frequentes"
                                        value="8"
                                        subtitle="1x por mês"
                                        glow={theme === "dark" ? "rgba(120, 142, 255, 0.15)" : "rgba(120, 142, 255, 0.10)"}
                                    />
                                    <MiniMetricCard
                                        theme={theme}
                                        title="Inativos"
                                        value="3"
                                        subtitle="Últimos 60 dias"
                                        glow={theme === "dark" ? "rgba(255, 143, 143, 0.15)" : "rgba(255, 143, 143, 0.09)"}
                                    />

                                    <div style={{ display: "flex", alignItems: "end" }}>
                                        <SecondaryButton label="Ver clientes" fullWidth={isMobile} theme={theme} />
                                    </div>
                                </div>
                            }
                        />
                    </div>
                </div>

                <div style={{ display: "grid", gap: 18 }}>
                    <RightProfileCard theme={theme} />
                    <ChartCard theme={theme} />
                    <SupportCard theme={theme} />
                </div>
            </div>

            <style>{`
        @keyframes tfCardFade {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes tfFloatGlow {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-2px); }
          100% { transform: translateY(0px); }
        }

        @keyframes tfLineDraw {
          from {
            stroke-dashoffset: 420;
          }
          to {
            stroke-dashoffset: 0;
          }
        }

        @keyframes tfPointPop {
          from {
            opacity: 0;
            transform: scale(0.6);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
        </>
    );
}

function formatBusinessTypeLabel(value: string | null | undefined) {
    const raw = String(value ?? "").toUpperCase().trim();

    if (raw === "BARBEARIA") return "Barbearia";
    if (raw === "SALAO") return "Salão de beleza";
    if (raw === "ODONTO") return "Clínica odontológica";
    if (raw === "ESPACO_FESTAS") return "Casa de festas";

    return "Cliente";
}

function getThemeTokens(theme: ThemeMode) {
    if (theme === "light") {
        return {
            cardBorder: "rgba(15,23,42,0.08)",
            cardBg:
                "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
            cardShadow: "0 18px 42px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.6)",
            title: "#0f172a",
            text: "#475569",
            textSoft: "#64748b",
            metricTitle: "#334155",
            miniBg:
                "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
            chartGrid: "rgba(15,23,42,0.08)",
            chartBox:
                "linear-gradient(180deg, rgba(255,255,255,0.75) 0%, rgba(241,245,249,0.95) 100%)",
            profileAvatar:
                "linear-gradient(180deg, rgba(226,232,240,1) 0%, rgba(203,213,225,1) 100%)",
            secondaryBtnBg: "rgba(255,255,255,0.62)",
            secondaryBtnBorder: "rgba(15,23,42,0.10)",
            secondaryBtnText: "#0f172a",
            primaryBtnText: "#07261c",
        };
    }

    return {
        cardBorder: "rgba(255,255,255,0.08)",
        cardBg:
            "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
        cardShadow: "0 20px 46px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.04)",
        title: "#ffffff",
        text: "#b7c3da",
        textSoft: "#93a3bf",
        metricTitle: "#d8e1f4",
        miniBg:
            "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
        chartGrid: "rgba(255,255,255,0.07)",
        chartBox:
            "linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.08) 100%)",
        profileAvatar:
            "linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(110,110,130,0.35) 100%)",
        secondaryBtnBg: "rgba(255,255,255,0.04)",
        secondaryBtnBorder: "rgba(255,255,255,0.10)",
        secondaryBtnText: "#ffffff",
        primaryBtnText: "#07261c",
    };
}

function shellCard(theme: ThemeMode): React.CSSProperties {
    const t = getThemeTokens(theme);

    return {
        borderRadius: 26,
        border: `1px solid ${t.cardBorder}`,
        background: t.cardBg,
        boxShadow: t.cardShadow,
        overflow: "hidden",
        transition:
            "transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease, background 260ms ease",
        animation: "tfCardFade 320ms ease",
    };
}

function TenantHeaderCard({
    theme,
    tenant,
    tenantLoading,
    tenantError,
    slug,
}: {
    theme: ThemeMode;
    tenant: TenantData | null;
    tenantLoading: boolean;
    tenantError: string;
    slug: string;
}) {
    const t = getThemeTokens(theme);

    return (
        <div style={{ ...shellCard(theme), padding: 22 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: t.textSoft, marginBottom: 8 }}>
                Painel do cliente
            </div>

            <div style={{ fontSize: 24, fontWeight: 900, color: t.title }}>
                {tenantLoading ? "Carregando cliente..." : tenant?.name || "Cliente não encontrado"}
            </div>

            <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6, marginTop: 8 }}>
                {tenantError
                    ? tenantError
                    : tenant
                        ? `Slug: ${tenant.slug} • Segmento: ${formatBusinessTypeLabel(tenant.businessType)}`
                        : `Slug: ${slug}`}
            </div>
        </div>
    );
}

function HeroCard({
    isMobile,
    theme,
    tenant,
}: {
    isMobile: boolean;
    theme: ThemeMode;
    tenant?: TenantData | null;
}) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{ ...shellCard(theme), padding: isMobile ? 16 : 22 }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div style={{ fontSize: 18, fontWeight: 900, color: t.title, marginBottom: 4 }}>
                Dashboard
            </div>
            <div style={{ fontSize: 15, color: t.text, marginBottom: 20, lineHeight: 1.55 }}>
                {tenant?.name
                    ? `Veja hoje o dia a dia de ${tenant.name} de forma leve e elegante.`
                    : "Veja hoje o dia a dia do seu salão de forma leve e elegante."}
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: isMobile ? "1fr" : "repeat(3, minmax(0, 1fr))",
                    gap: 14,
                    marginBottom: 18,
                }}
            >
                <MiniMetricCard
                    theme={theme}
                    title="Clientes atendidos"
                    value="5"
                    subtitle=""
                    glow={theme === "dark" ? "rgba(81, 214, 255, 0.12)" : "rgba(81, 214, 255, 0.08)"}
                    compact
                />
                <MiniMetricCard
                    theme={theme}
                    title="Agendamentos"
                    value="6"
                    subtitle=""
                    glow={theme === "dark" ? "rgba(121, 132, 255, 0.12)" : "rgba(121, 132, 255, 0.08)"}
                    compact
                />
                <MiniMetricCard
                    theme={theme}
                    title="Faturamento"
                    value="R$ 450,00"
                    subtitle=""
                    glow={theme === "dark" ? "rgba(255, 148, 148, 0.10)" : "rgba(255, 148, 148, 0.06)"}
                    compact
                />
            </div>

            <div
                style={{
                    display: "flex",
                    gap: 14,
                    flexWrap: "wrap",
                    flexDirection: isMobile ? "column" : "row",
                }}
            >
                <PrimaryButton label="Ver agenda completa" fullWidth={isMobile} />
                <SecondaryButton label="Registrar agendamento" fullWidth={isMobile} theme={theme} />
            </div>
        </div>
    );
}

function SectionCard({
    title,
    content,
    theme,
}: {
    title: string;
    content: React.ReactNode;
    theme: ThemeMode;
}) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{ ...shellCard(theme), padding: 22 }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div style={{ fontSize: 18, fontWeight: 900, color: t.title, marginBottom: 18 }}>
                {title}
            </div>
            {content}
        </div>
    );
}

function MiniMetricCard({
    title,
    value,
    subtitle,
    glow,
    compact = false,
    theme,
}: {
    title: string;
    value: string;
    subtitle: string;
    glow: string;
    compact?: boolean;
    theme: ThemeMode;
}) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{
                minHeight: compact ? 118 : 162,
                borderRadius: 20,
                border: `1px solid ${t.cardBorder}`,
                background: `radial-gradient(circle at 15% 15%, ${glow} 0%, rgba(255,255,255,0.00) 40%), ${t.miniBg}`,
                padding: compact ? 18 : 20,
                display: "grid",
                alignContent: "space-between",
                transition: "transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease",
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div style={{ fontSize: 14, color: t.metricTitle, fontWeight: 700 }}>{title}</div>
            <div style={{ fontSize: compact ? 27 : 29, color: t.title, fontWeight: 900 }}>
                {value}
            </div>
            {subtitle ? (
                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.45 }}>{subtitle}</div>
            ) : (
                <div />
            )}
        </div>
    );
}

function RightProfileCard({ theme }: { theme: ThemeMode }) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{ ...shellCard(theme), padding: 22 }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "78px 1fr",
                    gap: 16,
                    alignItems: "center",
                }}
            >
                <div
                    style={{
                        width: 78,
                        height: 78,
                        borderRadius: 999,
                        background: t.profileAvatar,
                        border: `1px solid ${t.cardBorder}`,
                        animation: "tfFloatGlow 3.5s ease-in-out infinite",
                    }}
                />
                <div>
                    <div style={{ fontSize: 16, color: t.metricTitle, fontWeight: 700, marginBottom: 6 }}>
                        Barbeiro mais ocupado
                    </div>
                    <div style={{ fontSize: 17, color: t.title, fontWeight: 900 }}>
                        João Souza
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 4 }}>
                        5 agendamentos
                    </div>
                </div>
            </div>
        </div>
    );
}

function ChartCard({ theme }: { theme: ThemeMode }) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{ ...shellCard(theme), padding: 22 }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div style={{ fontSize: 16, fontWeight: 900, color: t.title, marginBottom: 16 }}>
                Agendamentos da semana
            </div>

            <div
                style={{
                    height: 190,
                    position: "relative",
                    borderRadius: 18,
                    overflow: "hidden",
                    background: t.chartBox,
                    border: `1px solid ${t.cardBorder}`,
                    padding: 18,
                }}
            >
                <div
                    style={{
                        position: "absolute",
                        left: 18,
                        right: 18,
                        top: 24,
                        bottom: 34,
                        display: "grid",
                        gridTemplateRows: "repeat(4, 1fr)",
                    }}
                >
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            style={{
                                borderTop: `1px solid ${t.chartGrid}`,
                            }}
                        />
                    ))}
                </div>

                <svg
                    viewBox="0 0 320 150"
                    preserveAspectRatio="none"
                    style={{
                        position: "absolute",
                        left: 18,
                        right: 18,
                        top: 24,
                        bottom: 34,
                        width: "calc(100% - 36px)",
                        height: "calc(100% - 58px)",
                    }}
                >
                    <polyline
                        fill="none"
                        stroke="rgba(62,226,168,0.95)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="10,92 60,70 110,84 160,110 210,82 260,108 310,86"
                        style={{
                            strokeDasharray: 420,
                            strokeDashoffset: 420,
                            animation: "tfLineDraw 1.5s ease forwards",
                        }}
                    />
                    {[
                        [10, 92],
                        [60, 70],
                        [110, 84],
                        [160, 110],
                        [210, 82],
                        [260, 108],
                        [310, 86],
                    ].map((p, i) => (
                        <circle
                            key={i}
                            cx={p[0]}
                            cy={p[1]}
                            r="5"
                            fill="#3ee2a8"
                            style={{
                                transformOrigin: `${p[0]}px ${p[1]}px`,
                                animation: "tfPointPop 260ms ease forwards",
                                animationDelay: `${0.18 * i}s`,
                                opacity: 0,
                            }}
                        />
                    ))}
                </svg>

                <div
                    style={{
                        position: "absolute",
                        left: 18,
                        right: 18,
                        bottom: 10,
                        display: "grid",
                        gridTemplateColumns: "repeat(7, 1fr)",
                        fontSize: 13,
                        fontWeight: 700,
                        color: t.text,
                        textAlign: "center",
                    }}
                >
                    {["S", "T", "Q", "Q", "S", "S", "D"].map((x) => (
                        <div key={x}>{x}</div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function SupportCard({ theme }: { theme: ThemeMode }) {
    const t = getThemeTokens(theme);

    return (
        <div
            style={{ ...shellCard(theme), padding: 22 }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            <div style={{ fontSize: 18, fontWeight: 900, color: t.title, marginBottom: 8 }}>
                Suporte TimeFlow
            </div>

            <div style={{ fontSize: 14, color: t.text, lineHeight: 1.55, marginBottom: 18 }}>
                Precisa de ajuda? Abra um ticket rapidinho.
            </div>

            <PrimaryButton label="Abrir suporte" fullWidth />

            <div style={{ fontSize: 12, color: t.textSoft, lineHeight: 1.55, marginTop: 16 }}>
                Na descrição do problema, se possível, informe o horário em que aconteceu.
            </div>
        </div>
    );
}

function PrimaryButton({
    label,
    fullWidth = false,
}: {
    label: string;
    fullWidth?: boolean;
}) {
    return (
        <button
            type="button"
            style={{
                minHeight: 56,
                width: fullWidth ? "100%" : "auto",
                padding: "0 26px",
                borderRadius: 18,
                border: "1px solid rgba(74, 255, 186, 0.28)",
                background:
                    "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
                color: "#07261c",
                fontWeight: 900,
                fontSize: 16,
                cursor: "pointer",
                boxShadow: "0 18px 34px rgba(57,232,169,0.16)",
                transition: "transform 180ms ease, box-shadow 180ms ease, filter 180ms ease",
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 22px 40px rgba(57,232,169,0.22)";
                e.currentTarget.style.filter = "brightness(1.03)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 18px 34px rgba(57,232,169,0.16)";
                e.currentTarget.style.filter = "brightness(1)";
            }}
        >
            {label}
        </button>
    );
}

function SecondaryButton({
    label,
    fullWidth = false,
    theme,
}: {
    label: string;
    fullWidth?: boolean;
    theme: ThemeMode;
}) {
    const t = getThemeTokens(theme);

    return (
        <button
            type="button"
            style={{
                minHeight: 56,
                width: fullWidth ? "100%" : "auto",
                padding: "0 24px",
                borderRadius: 18,
                border: `1px solid ${t.secondaryBtnBorder}`,
                background: t.secondaryBtnBg,
                color: t.secondaryBtnText,
                fontWeight: 800,
                fontSize: 16,
                cursor: "pointer",
                backdropFilter: "blur(10px)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
                transition: "transform 180ms ease, background 180ms ease, border-color 180ms ease",
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
            }}
        >
            {label} →
        </button>
    );
}