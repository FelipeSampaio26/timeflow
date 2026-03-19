"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

type TenantPreview = {
    name?: string | null;
    brand?: {
        logoUrl?: string | null;
        primaryColor?: string | null;
        bgUrl?: string | null;
    } | null;
    themeJson?: {
        primary?: string | null;
        secondary?: string | null;
        text?: string | null;
        title?: string | null;
    } | null;
    siteConfigJson?: {
        themeColors?: {
            primary?: string | null;
            secondary?: string | null;
            text?: string | null;
            title?: string | null;
        } | null;
    } | null;
};

type TenantPublicResp = {
    tenant?: TenantPreview | null;
};

function safeStr(value: unknown) {
    return String(value ?? "").trim();
}

function clampHex(value: unknown, fallback: string) {
    const v = safeStr(value);
    if (!v) return fallback;
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) ? v : fallback;
}

export default function PainelLoginPage() {
    const router = useRouter();

    const [slug, setSlug] = useState("");
    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");

    const [isLoading, setIsLoading] = useState(false);
    const [feedback, setFeedback] = useState("");

    const [tenantPreview, setTenantPreview] = useState<TenantPreview | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewFound, setPreviewFound] = useState<boolean | null>(null);

    const buttonLabel = useMemo(() => {
        return isLoading ? "Entrando..." : "Entrar no painel";
    }, [isLoading]);

    useEffect(() => {
        const safeSlugValue = slug.trim();

        if (!safeSlugValue) {
            setTenantPreview(null);
            setPreviewFound(null);
            setPreviewLoading(false);
            return;
        }

        let active = true;
        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                setPreviewLoading(true);
                setPreviewFound(null);

                const res = await fetch(`/api/public/tenant/${encodeURIComponent(safeSlugValue)}`, {
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = (await res.json().catch(() => null)) as TenantPublicResp | null;

                if (!active) return;

                if (!res.ok || !data?.tenant) {
                    setTenantPreview(null);
                    setPreviewFound(false);
                    return;
                }

                setTenantPreview(data.tenant);
                setPreviewFound(true);
            } catch {
                if (!active) return;
                setTenantPreview(null);
                setPreviewFound(false);
            } finally {
                if (active) {
                    setPreviewLoading(false);
                }
            }
        }, 350);

        return () => {
            active = false;
            controller.abort();
            clearTimeout(timer);
        };
    }, [slug]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        setFeedback("");

        if (!slug.trim()) {
            setFeedback("Informe o identificador do cliente.");
            return;
        }

        if (!login.trim()) {
            setFeedback("Informe o login.");
            return;
        }

        if (!password.trim()) {
            setFeedback("Informe a senha.");
            return;
        }

        try {
            setIsLoading(true);

            const safeSlugValue = slug.trim();

            const res = await fetch("/api/painel/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    slug: safeSlugValue,
                    login: login.trim(),
                    password: password.trim(),
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setFeedback(data?.error || "Erro ao fazer login.");
                return;
            }

            router.push(`/painel/${safeSlugValue}/inicio/dashboard`);
            router.refresh();
        } catch {
            setFeedback("Erro ao conectar com o servidor.");
        } finally {
            setIsLoading(false);
        }
    }

    const tenantName = useMemo(() => {
        const raw =
            safeStr(tenantPreview?.name) ||
            safeStr(slug).replace(/^cliente[-_\s]*/i, "").replace(/-/g, " ");

        if (!raw) return "TimeFlow";

        return raw
            .split(" ")
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(" ");
    }, [tenantPreview, slug]);

    const primaryColor = useMemo(() => {
        return clampHex(
            tenantPreview?.brand?.primaryColor ||
            tenantPreview?.siteConfigJson?.themeColors?.primary ||
            tenantPreview?.themeJson?.primary,
            "#34e0a1"
        );
    }, [tenantPreview]);

    const logoUrl = useMemo(() => {
        return safeStr(tenantPreview?.brand?.logoUrl) || null;
    }, [tenantPreview]);

    const heroText = useMemo(() => {
        if (previewLoading) {
            return "Carregando identidade visual do estabelecimento...";
        }

        if (previewFound && tenantPreview) {
            return "Acesso personalizado com a identidade visual configurada no Builder, reforçando confiança e percepção premium para o cliente.";
        }

        if (previewFound === false && slug.trim()) {
            return "Não encontramos esse identificador agora. Você ainda pode corrigir o slug e continuar o acesso normalmente.";
        }

        return "Um acesso elegante, rápido e profissional para o cliente entrar no painel do seu estabelecimento com segurança.";
    }, [previewLoading, previewFound, tenantPreview, slug]);

    const dynamicBadgeText = useMemo(() => {
        if (previewLoading) return "Identificando estabelecimento...";
        if (previewFound) return "Estabelecimento identificado";
        if (previewFound === false && slug.trim()) return "Identificador não encontrado";
        return "Acesso do estabelecimento";
    }, [previewLoading, previewFound, slug]);

    const dynamicBadgeStyle: React.CSSProperties = useMemo(() => {
        if (previewFound) {
            return {
                border: `1px solid ${primaryColor}44`,
                background: `${primaryColor}18`,
                color: "#eafff7",
            };
        }

        if (previewFound === false && slug.trim()) {
            return {
                border: "1px solid rgba(248,113,113,0.28)",
                background: "rgba(248,113,113,0.10)",
                color: "#fecaca",
            };
        }

        return {
            border: "1px solid rgba(52,224,161,0.24)",
            background: "rgba(52,224,161,0.10)",
            color: "#d9fff0",
        };
    }, [previewFound, slug, primaryColor]);

    const brandGlow = useMemo<React.CSSProperties>(() => {
        return {
            boxShadow: `0 0 18px ${primaryColor}aa`,
            background: primaryColor,
        };
    }, [primaryColor]);

    const submitButtonDynamic = useMemo<React.CSSProperties>(() => {
        return {
            ...submitButton,
            border: `1px solid ${primaryColor}40`,
            background: `linear-gradient(180deg, ${primaryColor} 0%, ${primaryColor}dd 100%)`,
            boxShadow: `0 18px 34px ${primaryColor}33`,
        };
    }, [primaryColor]);

    const featureIconDynamic = useMemo<React.CSSProperties>(() => {
        return {
            ...featureIcon,
            background: `${primaryColor}14`,
            border: `1px solid ${primaryColor}2f`,
        };
    }, [primaryColor]);

    const logoWrapDynamic = useMemo<React.CSSProperties>(() => {
        return {
            ...logoWrap,
            border: `1px solid ${primaryColor}33`,
            boxShadow: `0 18px 40px ${primaryColor}20`,
        };
    }, [primaryColor]);

    return (
        <div style={page}>
            <div style={bgImage} />
            <div style={bgOverlay} />
            <div style={glowLeft} />
            <div style={glowRight} />

            <div style={shell} className="painel-login-shell">
                <div style={leftCard}>
                    <div style={leftTop}>
                        <div style={{ ...badge, ...dynamicBadgeStyle }}>
                            <span style={{ ...badgeDot, ...brandGlow }} />
                            {dynamicBadgeText}
                        </div>

                        <div style={brandRow}>
                            <div style={logoWrapDynamic}>
                                {logoUrl ? (
                                    <img
                                        src={logoUrl}
                                        alt={tenantName}
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            objectFit: "cover",
                                        }}
                                    />
                                ) : (
                                    <Image
                                        src="/Timeflow-logo.png"
                                        alt="TimeFlow"
                                        fill
                                        priority
                                        style={{
                                            objectFit: "contain",
                                            padding: 10,
                                        }}
                                    />
                                )}
                            </div>

                            <div>
                                <h1 style={brandTitle}>{tenantName}</h1>
                                <div style={brandText}>{heroText}</div>

                                {slug.trim() ? (
                                    <div
                                        style={{
                                            marginTop: 14,
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 8,
                                            padding: "8px 12px",
                                            borderRadius: 999,
                                            border:
                                                previewFound
                                                    ? `1px solid ${primaryColor}33`
                                                    : previewFound === false
                                                        ? "1px solid rgba(248,113,113,0.25)"
                                                        : "1px solid rgba(255,255,255,0.10)",
                                            background:
                                                previewFound
                                                    ? `${primaryColor}14`
                                                    : previewFound === false
                                                        ? "rgba(248,113,113,0.08)"
                                                        : "rgba(255,255,255,0.05)",
                                            color:
                                                previewFound === false
                                                    ? "#fecaca"
                                                    : "rgba(255,255,255,0.88)",
                                            fontSize: 12,
                                            fontWeight: 900,
                                        }}
                                    >
                                        Slug: {slug.trim()}
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    <div style={featureList}>
                        <div style={featureCard}>
                            <div style={featureIconDynamic}>✨</div>
                            <div>
                                <div style={featureTitle}>Experiência premium</div>
                                <div style={featureText}>
                                    A tela assume a identidade do estabelecimento para transmitir
                                    mais valor, confiança e sofisticação no primeiro contato.
                                </div>
                            </div>
                        </div>

                        <div style={featureCard}>
                            <div style={featureIconDynamic}>🪪</div>
                            <div>
                                <div style={featureTitle}>Identidade dinâmica</div>
                                <div style={featureText}>
                                    Logo, nome e cor principal podem vir direto do Builder,
                                    deixando o acesso com a cara exata da marca do cliente.
                                </div>
                            </div>
                        </div>

                        <div style={featureCard}>
                            <div style={featureIconDynamic}>🔐</div>
                            <div>
                                <div style={featureTitle}>Acesso protegido</div>
                                <div style={featureText}>
                                    Login individual por estabelecimento, com entrada rápida e
                                    profissional para o ambiente de gestão.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div style={rightCard}>
                    <form onSubmit={handleSubmit} style={formStyle}>
                        <div>
                            <div style={{ ...eyebrow, color: primaryColor }}>Painel do cliente</div>
                            <h2 style={formTitle}>Entrar no painel</h2>
                            <p style={formText}>
                                Informe o identificador do cliente, seu login e sua senha para
                                acessar o painel do estabelecimento.
                            </p>
                        </div>

                        <Field
                            label="Identificador do cliente"
                            value={slug}
                            onChange={setSlug}
                            placeholder="ex: cliente-teste"
                        />

                        <Field
                            label="Login"
                            value={login}
                            onChange={setLogin}
                            placeholder="seu login"
                        />

                        <Field
                            label="Senha"
                            value={password}
                            onChange={setPassword}
                            placeholder="sua senha"
                            type="password"
                        />

                        {feedback ? <div style={errorBox}>{feedback}</div> : null}

                        <button type="submit" disabled={isLoading} style={submitButtonDynamic}>
                            {buttonLabel}
                        </button>
                    </form>
                </div>
            </div>

            <style jsx>{`
                @media (max-width: 980px) {
                    .painel-login-shell {
                        grid-template-columns: 1fr !important;
                        max-width: 760px !important;
                    }
                }

                @media (max-width: 640px) {
                    .painel-login-shell {
                        gap: 18px !important;
                    }
                }
            `}</style>
        </div>
    );
}

function Field({
    label,
    value,
    onChange,
    placeholder,
    type = "text",
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    type?: string;
}) {
    return (
        <label style={fieldWrap}>
            <span style={fieldLabel}>{label}</span>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                style={inputStyle}
            />
        </label>
    );
}

const page: React.CSSProperties = {
    minHeight: "100vh",
    position: "relative",
    overflow: "hidden",
    display: "grid",
    placeItems: "center",
    background:
        "radial-gradient(circle at 18% 18%, rgba(34,197,94,0.16), transparent 24%), radial-gradient(circle at 82% 10%, rgba(59,130,246,0.14), transparent 24%), linear-gradient(180deg, #040814 0%, #091426 100%)",
    color: "#ffffff",
    padding: 24,
};

const bgImage: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    backgroundImage: "url('/admin-login-bg.jpg')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    opacity: 0.14,
    transform: "scale(1.04)",
};

const bgOverlay: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background:
        "linear-gradient(180deg, rgba(3,8,20,0.72) 0%, rgba(4,8,20,0.92) 100%)",
    backdropFilter: "blur(5px)",
};

const glowLeft: React.CSSProperties = {
    position: "absolute",
    width: 420,
    height: 420,
    borderRadius: "50%",
    background: "rgba(52,224,161,0.12)",
    filter: "blur(100px)",
    top: -100,
    left: -100,
    pointerEvents: "none",
};

const glowRight: React.CSSProperties = {
    position: "absolute",
    width: 360,
    height: 360,
    borderRadius: "50%",
    background: "rgba(59,130,246,0.10)",
    filter: "blur(100px)",
    bottom: -80,
    right: -80,
    pointerEvents: "none",
};

const shell: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
    width: "100%",
    maxWidth: 1180,
    display: "grid",
    gridTemplateColumns: "1.08fr 0.92fr",
    gap: 28,
    alignItems: "stretch",
};

const leftCard: React.CSSProperties = {
    borderRadius: 32,
    border: "1px solid rgba(255,255,255,0.08)",
    background:
        "linear-gradient(180deg, rgba(9,15,29,0.52) 0%, rgba(7,12,24,0.76) 100%)",
    boxShadow:
        "0 30px 80px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.05)",
    padding: 36,
    minHeight: 660,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
};

const leftTop: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
};

const badge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    borderRadius: 999,
    fontWeight: 900,
    fontSize: 13,
    letterSpacing: 0.3,
};

const badgeDot: React.CSSProperties = {
    width: 10,
    height: 10,
    borderRadius: 999,
};

const brandRow: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 18,
    marginTop: 26,
};

const logoWrap: React.CSSProperties = {
    width: 88,
    height: 88,
    borderRadius: 24,
    position: "relative",
    overflow: "hidden",
    background: "rgba(255,255,255,0.04)",
    flexShrink: 0,
};

const brandTitle: React.CSSProperties = {
    margin: 0,
    fontSize: 54,
    lineHeight: 0.96,
    fontWeight: 1000,
    letterSpacing: -1.4,
};

const brandText: React.CSSProperties = {
    marginTop: 12,
    fontSize: 18,
    lineHeight: 1.55,
    color: "rgba(255,255,255,0.78)",
    maxWidth: 560,
};

const featureList: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
    display: "grid",
    gap: 14,
    marginTop: 42,
};

const featureCard: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "54px 1fr",
    gap: 14,
    alignItems: "start",
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.035)",
    padding: 16,
};

const featureIcon: React.CSSProperties = {
    width: 54,
    height: 54,
    borderRadius: 18,
    display: "grid",
    placeItems: "center",
    fontSize: 24,
};

const featureTitle: React.CSSProperties = {
    fontSize: 16,
    fontWeight: 900,
    color: "#ffffff",
};

const featureText: React.CSSProperties = {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 1.55,
    color: "rgba(255,255,255,0.70)",
};

const rightCard: React.CSSProperties = {
    borderRadius: 32,
    border: "1px solid rgba(255,255,255,0.09)",
    background:
        "linear-gradient(180deg, rgba(18,26,46,0.92) 0%, rgba(11,18,33,0.96) 100%)",
    boxShadow:
        "0 30px 80px rgba(0,0,0,0.44), inset 0 1px 0 rgba(255,255,255,0.05)",
    padding: 30,
    display: "flex",
    alignItems: "center",
};

const formStyle: React.CSSProperties = {
    width: "100%",
    display: "grid",
    gap: 18,
};

const eyebrow: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 900,
    letterSpacing: 0.4,
    textTransform: "uppercase",
};

const formTitle: React.CSSProperties = {
    margin: "10px 0 6px",
    fontSize: 34,
    fontWeight: 1000,
    letterSpacing: -0.9,
};

const formText: React.CSSProperties = {
    margin: 0,
    color: "rgba(255,255,255,0.68)",
    lineHeight: 1.55,
    fontSize: 15,
};

const fieldWrap: React.CSSProperties = {
    display: "grid",
    gap: 8,
};

const fieldLabel: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 900,
    color: "rgba(255,255,255,0.80)",
};

const inputStyle: React.CSSProperties = {
    width: "100%",
    minHeight: 56,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.06)",
    color: "#ffffff",
    padding: "0 16px",
    outline: "none",
    fontSize: 16,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
};

const errorBox: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(248,113,113,0.28)",
    background: "rgba(248,113,113,0.10)",
    color: "#fecaca",
    padding: "14px 16px",
    fontWeight: 800,
    fontSize: 14,
};

const submitButton: React.CSSProperties = {
    marginTop: 4,
    height: 56,
    borderRadius: 18,
    color: "#07261c",
    fontWeight: 1000,
    fontSize: 17,
    cursor: "pointer",
};