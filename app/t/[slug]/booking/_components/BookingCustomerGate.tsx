"use client";

import { useEffect, useMemo, useState } from "react";

type TenantPublicResp = {
    tenant?: {
        name?: string;
        slug?: string;
        themeJson?: any;
        siteConfigJson?: any;
        brand?: {
            primaryColor?: string | null;
            logoUrl?: string | null;
            bgUrl?: string | null;
        } | null;
    };
};

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}

function onlyDigits(v: string) {
    return String(v ?? "").replace(/\D+/g, "");
}

function clampHex(v: any, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function formatCpf(v: string) {
    const d = onlyDigits(v).slice(0, 11);
    return d
        .replace(/^(\d{3})(\d)/, "$1.$2")
        .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

function formatPhone(v: string) {
    const d = onlyDigits(v).slice(0, 11);

    if (d.length <= 10) {
        return d
            .replace(/^(\d{2})(\d)/, "($1) $2")
            .replace(/(\d{4})(\d)/, "$1-$2");
    }

    return d
        .replace(/^(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{5})(\d)/, "$1-$2");
}

function cleanTenantName(name: string | null | undefined) {
    return String(name ?? "")
        .replace(/^cliente[-\s_]*/i, "")
        .replace(/^cliente\s+/i, "")
        .trim();
}

function getFieldStyle(focused: boolean, primary: string): React.CSSProperties {
    return {
        padding: "15px 16px",
        borderRadius: 18,
        border: focused
            ? `1px solid ${primary}`
            : "1px solid rgba(255,255,255,0.12)",
        background: focused
            ? "rgba(255,255,255,0.09)"
            : "rgba(0,0,0,0.22)",
        color: "white",
        outline: "none",
        width: "100%",
        boxSizing: "border-box",
        fontSize: 15,
        fontWeight: 700,
        backdropFilter: "blur(10px)",
        boxShadow: focused ? `0 0 0 4px ${primary}22` : "none",
        transition: "all .18s ease",
    };
}

export default function BookingCustomerGate({
    slug,
    onSuccess,
}: {
    slug: string;
    onSuccess: (customer: any) => void;
}) {
    const [tenant, setTenant] = useState<any>(null);
    const [loadingTenant, setLoadingTenant] = useState(true);

    const [cpf, setCpf] = useState("");
    const [loading, setLoading] = useState(false);
    const [mode, setMode] = useState<"login" | "register">("login");
    const [error, setError] = useState("");

    const [focusedField, setFocusedField] = useState<string | null>(null);

    const [form, setForm] = useState({
        fullName: "",
        email: "",
        phone: "",
        birthDate: "",
        address: "",
    });

    const cpfDigits = onlyDigits(cpf);

    useEffect(() => {
        let alive = true;

        async function loadTenant() {
            setLoadingTenant(true);
            try {
                const res = await fetch(`/api/public/tenant/${slug}`, {
                    cache: "no-store",
                });

                const data = (await res.json().catch(() => null)) as TenantPublicResp | null;

                if (!alive) return;
                setTenant(data?.tenant ?? null);
            } catch {
                if (!alive) return;
                setTenant(null);
            } finally {
                if (alive) setLoadingTenant(false);
            }
        }

        loadTenant();

        return () => {
            alive = false;
        };
    }, [slug]);

    const primary = useMemo(() => {
        const fromBrand = tenant?.brand?.primaryColor;
        const fromTheme = tenant?.themeJson?.primary;
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.primary;
        return clampHex(fromBrand || fromThemeColors || fromTheme, "#22c55e");
    }, [tenant]);

    const secondary = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.secondary;
        const fromTheme = tenant?.themeJson?.secondary;
        return clampHex(fromThemeColors || fromTheme, "#0f1115");
    }, [tenant]);

    const textColor = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.text;
        return safeStr(fromThemeColors) || "#F3F4F6";
    }, [tenant]);

    const titleColor = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.title;
        return safeStr(fromThemeColors) || "#FFFFFF";
    }, [tenant]);

    const logoUrl = tenant?.brand?.logoUrl ?? null;
    const bgUrl = tenant?.brand?.bgUrl ?? null;
    const tenantName = cleanTenantName(tenant?.name ?? "Agendamento");

    async function handleLogin() {
        if (!cpfDigits || cpfDigits.length < 11) {
            setError("Digite um CPF válido.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            const res = await fetch(
                `/api/public/customers?tenant=${encodeURIComponent(slug)}&cpf=${encodeURIComponent(cpfDigits)}`,
                { cache: "no-store" }
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok || !data?.ok || !data?.customer) {
                setError("Cliente não encontrado. Faça o cadastro.");
                setMode("register");
                return;
            }

            localStorage.setItem(
                `timeflow:customer:${slug}`,
                JSON.stringify(data.customer)
            );

            onSuccess(data.customer);
        } catch {
            setError("Não foi possível localizar o cliente agora.");
        } finally {
            setLoading(false);
        }
    }

    async function handleRegister() {
        if (!cpfDigits || cpfDigits.length < 11) {
            setError("Digite um CPF válido.");
            return;
        }

        if (!form.fullName.trim()) {
            setError("Preencha o nome completo.");
            return;
        }

        if (!form.phone.trim()) {
            setError("Preencha o telefone.");
            return;
        }

        setLoading(true);
        setError("");

        try {
            const res = await fetch("/api/public/customers", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    tenantSlug: slug,
                    cpf: cpfDigits,
                    fullName: form.fullName,
                    email: form.email,
                    phone: onlyDigits(form.phone),
                    birthDate: form.birthDate,
                    address: form.address,
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok || !data?.ok || !data?.customer) {
                if (data?.error === "CLIENT_ALREADY_EXISTS") {
                    setError("Esse CPF já está cadastrado. Faça o login.");
                    setMode("login");
                    return;
                }

                setError(data?.error || "Erro ao cadastrar cliente.");
                return;
            }

            localStorage.setItem(
                `timeflow:customer:${slug}`,
                JSON.stringify(data.customer)
            );

            onSuccess(data.customer);
        } catch {
            setError("Não foi possível concluir o cadastro agora.");
        } finally {
            setLoading(false);
        }
    }

    const shellStyle: React.CSSProperties = {
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        backgroundColor: secondary,
        backgroundImage: bgUrl
            ? `
                linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.76) 100%),
                radial-gradient(1000px 600px at 10% 0%, ${primary}22 0%, transparent 60%),
                radial-gradient(700px 420px at 100% 0%, rgba(255,255,255,0.06) 0%, transparent 60%),
                url(${bgUrl})
              `
            : `
                radial-gradient(1000px 600px at 10% 0%, ${primary}20 0%, transparent 60%),
                radial-gradient(700px 420px at 100% 0%, rgba(255,255,255,0.06) 0%, transparent 60%),
                linear-gradient(180deg, ${secondary} 0%, #091016 100%)
              `,
        backgroundSize: bgUrl ? "cover, auto, auto, cover" : undefined,
        backgroundPosition: bgUrl ? "center, center, center, center" : undefined,
        color: textColor,
        overflow: "hidden",
    };

    const outerGlow: React.CSSProperties = {
        position: "absolute",
        width: 340,
        height: 340,
        borderRadius: "50%",
        background: `${primary}18`,
        filter: "blur(80px)",
        top: -120,
        right: -80,
        pointerEvents: "none",
    };

    const cardStyle: React.CSSProperties = {
        position: "relative",
        width: "100%",
        maxWidth: mode === "register" ? 760 : 660,
        borderRadius: 34,
        border: "1px solid rgba(255,255,255,0.10)",
        background:
            "linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.045) 100%)",
        boxShadow:
            "0 34px 110px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,255,255,0.05)",
        padding: 28,
        display: "grid",
        gap: 20,
        backdropFilter: "blur(20px)",
        overflow: "hidden",
    };

    const topAccent: React.CSSProperties = {
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        background: `radial-gradient(520px 180px at 0% 0%, ${primary}18 0%, transparent 70%)`,
    };

    const logoWrap: React.CSSProperties = {
        width: 86,
        height: 86,
        borderRadius: 26,
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.24)",
        boxShadow: `0 18px 38px rgba(0,0,0,0.30), 0 0 0 8px ${primary}10`,
        flexShrink: 0,
    };

    const primaryBtn: React.CSSProperties = {
        padding: "15px 20px",
        borderRadius: 18,
        border: "none",
        background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.96) 100%)`,
        color: "#07120c",
        fontWeight: 1000,
        cursor: loading ? "not-allowed" : "pointer",
        fontSize: 15,
        boxShadow: `0 16px 34px ${primary}35`,
        minWidth: 190,
        transition: "transform .12s ease, box-shadow .18s ease, opacity .18s ease",
    };

    const ghostBtn: React.CSSProperties = {
        padding: "15px 20px",
        borderRadius: 18,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.26)",
        color: "white",
        fontWeight: 950,
        cursor: "pointer",
        fontSize: 15,
        transition: "transform .12s ease, border-color .18s ease",
    };

    return (
        <div style={shellStyle}>
            <div style={outerGlow} />

            <div style={cardStyle}>
                <div style={topAccent} />

                <div
                    style={{
                        position: "relative",
                        zIndex: 2,
                        display: "flex",
                        alignItems: "center",
                        gap: 18,
                        flexWrap: "wrap",
                    }}
                >
                    {logoUrl ? (
                        <div style={logoWrap}>
                            <img
                                src={logoUrl}
                                alt={tenantName || "Logo"}
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    display: "block",
                                }}
                            />
                        </div>
                    ) : (
                        <div
                            style={{
                                ...logoWrap,
                                display: "grid",
                                placeItems: "center",
                                color: "rgba(255,255,255,0.72)",
                                fontWeight: 1000,
                                fontSize: 28,
                            }}
                        >
                            {String(tenantName || "T").slice(0, 1).toUpperCase()}
                        </div>
                    )}

                    <div style={{ minWidth: 0, flex: 1, display: "grid", gap: 10 }}>
                        <div
                            style={{
                                display: "inline-flex",
                                width: "fit-content",
                                alignItems: "center",
                                gap: 8,
                                padding: "8px 12px",
                                borderRadius: 999,
                                border: "1px solid rgba(255,255,255,0.12)",
                                background: "rgba(255,255,255,0.05)",
                                fontSize: 12,
                                fontWeight: 950,
                                color: textColor,
                                backdropFilter: "blur(8px)",
                            }}
                        >
                            <span
                                style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 999,
                                    background: primary,
                                    boxShadow: `0 0 0 6px ${primary}22`,
                                }}
                            />
                            IDENTIFICAÇÃO
                        </div>

                        <div
                            style={{
                                fontWeight: 1000,
                                fontSize: 32,
                                lineHeight: 1.02,
                                color: titleColor,
                                letterSpacing: -0.6,
                            }}
                        >
                            {mode === "login" ? "Entrar com CPF" : "Cadastro rápido"}
                        </div>

                        <div
                            style={{
                                fontSize: 14,
                                opacity: 0.88,
                                color: textColor,
                                maxWidth: 560,
                                lineHeight: 1.55,
                            }}
                        >
                            {mode === "login"
                                ? `Acesse seu agendamento em ${tenantName || "seu estabelecimento"} digitando seu CPF.`
                                : "Preencha seus dados uma única vez e deixe os próximos agendamentos muito mais rápidos."}
                        </div>
                    </div>
                </div>

                <div
                    key={mode}
                    style={{
                        position: "relative",
                        zIndex: 2,
                        display: "grid",
                        gap: 12,
                        animation: "tfGateFade .18s ease-out",
                    }}
                >
                    <input
                        placeholder="CPF"
                        value={cpf}
                        onChange={(e) => {
                            setCpf(formatCpf(e.target.value));
                            if (error) setError("");
                        }}
                        onFocus={() => setFocusedField("cpf")}
                        onBlur={() => setFocusedField(null)}
                        style={getFieldStyle(focusedField === "cpf", primary)}
                    />

                    {mode === "register" ? (
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                gap: 12,
                            }}
                        >
                            <input
                                placeholder="Nome completo"
                                value={form.fullName}
                                onChange={(e) => {
                                    setForm({ ...form, fullName: e.target.value });
                                    if (error) setError("");
                                }}
                                onFocus={() => setFocusedField("fullName")}
                                onBlur={() => setFocusedField(null)}
                                style={{
                                    ...getFieldStyle(focusedField === "fullName", primary),
                                    gridColumn: "1 / -1",
                                }}
                            />

                            <input
                                placeholder="Telefone"
                                value={form.phone}
                                onChange={(e) => {
                                    setForm({
                                        ...form,
                                        phone: formatPhone(e.target.value),
                                    });
                                    if (error) setError("");
                                }}
                                onFocus={() => setFocusedField("phone")}
                                onBlur={() => setFocusedField(null)}
                                style={getFieldStyle(focusedField === "phone", primary)}
                            />

                            <input
                                placeholder="E-mail"
                                value={form.email}
                                onChange={(e) => {
                                    setForm({ ...form, email: e.target.value });
                                    if (error) setError("");
                                }}
                                onFocus={() => setFocusedField("email")}
                                onBlur={() => setFocusedField(null)}
                                style={getFieldStyle(focusedField === "email", primary)}
                            />

                            <input
                                type="date"
                                value={form.birthDate}
                                onChange={(e) => {
                                    setForm({ ...form, birthDate: e.target.value });
                                    if (error) setError("");
                                }}
                                onFocus={() => setFocusedField("birthDate")}
                                onBlur={() => setFocusedField(null)}
                                style={getFieldStyle(focusedField === "birthDate", primary)}
                            />

                            <input
                                placeholder="Endereço"
                                value={form.address}
                                onChange={(e) => {
                                    setForm({ ...form, address: e.target.value });
                                    if (error) setError("");
                                }}
                                onFocus={() => setFocusedField("address")}
                                onBlur={() => setFocusedField(null)}
                                style={getFieldStyle(focusedField === "address", primary)}
                            />
                        </div>
                    ) : null}
                </div>

                {error ? (
                    <div
                        style={{
                            position: "relative",
                            zIndex: 2,
                            borderRadius: 18,
                            border: "1px solid rgba(248,113,113,0.35)",
                            background: "rgba(248,113,113,0.10)",
                            padding: "13px 14px",
                            fontSize: 13,
                            fontWeight: 900,
                            color: "#fecaca",
                            animation: "tfGateFade .18s ease-out",
                        }}
                    >
                        {error}
                    </div>
                ) : null}

                <div
                    style={{
                        position: "relative",
                        zIndex: 2,
                        display: "flex",
                        gap: 12,
                        flexWrap: "wrap",
                    }}
                >
                    {mode === "login" ? (
                        <>
                            <button
                                onClick={handleLogin}
                                disabled={loading}
                                style={primaryBtn}
                                onMouseEnter={(e) => {
                                    if (loading) return;
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0px)";
                                }}
                            >
                                {loading ? "Entrando..." : "Entrar"}
                            </button>

                            <button
                                onClick={() => {
                                    setMode("register");
                                    setError("");
                                }}
                                type="button"
                                style={ghostBtn}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0px)";
                                }}
                            >
                                Fazer cadastro
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={handleRegister}
                                disabled={loading}
                                style={primaryBtn}
                                onMouseEnter={(e) => {
                                    if (loading) return;
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0px)";
                                }}
                            >
                                {loading ? "Salvando..." : "Finalizar cadastro"}
                            </button>

                            <button
                                onClick={() => {
                                    setMode("login");
                                    setError("");
                                }}
                                type="button"
                                style={ghostBtn}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0px)";
                                }}
                            >
                                Voltar para entrar
                            </button>
                        </>
                    )}
                </div>

                <div
                    style={{
                        position: "relative",
                        zIndex: 2,
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        flexWrap: "wrap",
                        alignItems: "center",
                        paddingTop: 2,
                    }}
                >
                    <div
                        style={{
                            fontSize: 12,
                            opacity: 0.72,
                            color: textColor,
                            lineHeight: 1.5,
                        }}
                    >
                        {loadingTenant
                            ? "Carregando identidade do estabelecimento..."
                            : "Seus dados serão usados para agilizar futuros agendamentos."}
                    </div>

                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "9px 11px",
                            borderRadius: 999,
                            border: "1px solid rgba(255,255,255,0.10)",
                            background: "rgba(255,255,255,0.04)",
                            fontSize: 12,
                            fontWeight: 900,
                            color: textColor,
                            backdropFilter: "blur(8px)",
                        }}
                    >
                        <span
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: 999,
                                background: primary,
                            }}
                        />
                        TimeFlow Secure Entry
                    </div>
                </div>

                <style>{`
                    @keyframes tfGateFade {
                        from {
                            opacity: 0;
                            transform: translateY(8px);
                        }
                        to {
                            opacity: 1;
                            transform: translateY(0);
                        }
                    }

                    @media (max-width: 720px) {
                        input[type="date"] {
                            min-height: 52px;
                        }
                    }
                `}</style>
            </div>
        </div>
    );
}