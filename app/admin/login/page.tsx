"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function AdminLoginPage() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const expired = searchParams.get("expired");
        const loggedOut = searchParams.get("logout");

        if (expired === "1") {
            setError("Sua sessão master expirou por inatividade.");
            return;
        }

        if (loggedOut === "1") {
            setError("Você saiu do painel master.");
        }
    }, [searchParams]);

    const buttonLabel = useMemo(() => {
        return loading ? "Entrando..." : "Entrar no painel";
    }, [loading]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        if (loading) return;

        setLoading(true);
        setError("");

        try {
            const res = await fetch("/api/painel/master-login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                    login: login.trim(),
                    password,
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setError(data?.error || "Erro ao realizar login master.");
                return;
            }

            router.push("/admin/");
            router.refresh();
        } catch {
            setError("Erro inesperado ao realizar login.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div
            style={{
                minHeight: "100vh",
                position: "relative",
                overflow: "hidden",
                display: "grid",
                placeItems: "center",
                background:
                    "radial-gradient(circle at 18% 18%, rgba(52,224,161,0.18), transparent 26%), radial-gradient(circle at 82% 12%, rgba(59,130,246,0.16), transparent 22%), linear-gradient(180deg, #030712 0%, #08111f 100%)",
                color: "#fff",
                padding: 24,
            }}
        >
            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    backgroundImage: "url('/admin-login-bg.jpg')",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    opacity: 0.16,
                    transform: "scale(1.04)",
                }}
            />

            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    background:
                        "linear-gradient(180deg, rgba(2, 6, 23, 0.24) 0%, rgba(2, 6, 23, 0.46) 100%)",
                    backdropFilter: "blur(6px)",
                }}
            />

            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    display: "grid",
                    placeItems: "center",
                }}
            >
                <div
                    style={{
                        position: "relative",
                        width: "min(760px, 82vw)",
                        aspectRatio: "1 / 1",
                        opacity: 0.11,
                        filter: "drop-shadow(0 0 50px rgba(52, 224, 161, 0))",
                    }}
                >
                    <Image
                        src="/admin-login-bg.jpg"
                        alt="TimeFlow"
                        fill
                        priority
                        style={{
                            objectFit: "contain",
                        }}
                    />
                </div>
            </div>

            <div
                style={{
                    position: "relative",
                    zIndex: 2,
                    width: "100%",
                    maxWidth: 1180,
                    display: "grid",
                    gridTemplateColumns: "1.05fr 0.95fr",
                    gap: 28,
                    alignItems: "stretch",
                }}
            >
                <section
                    style={{
                        borderRadius: 34,
                        border: "1px solid rgba(255,255,255,0.08)",
                        background:
                            "linear-gradient(180deg, rgba(10,15,25,0.50) 0%, rgba(8,13,22,0.68) 100%)",
                        boxShadow:
                            "0 30px 80px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.05)",
                        padding: 36,
                        minHeight: 660,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        backdropFilter: "blur(12px)",
                    }}
                >
                    <div>
                        <div
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "10px 14px",
                                borderRadius: 999,
                                border: "1px solid rgba(52,224,161,0.24)",
                                background: "rgba(52,224,161,0.10)",
                                color: "#d9fff0",
                                fontWeight: 900,
                                fontSize: 13,
                                letterSpacing: 0.3,
                            }}
                        >
                            <span
                                style={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: 999,
                                    background: "#34e0a1",
                                    boxShadow: "0 0 18px rgba(52,224,161,0.75)",
                                }}
                            />
                            Acesso master
                        </div>

                        <div
                            style={{
                                marginTop: 28,
                                display: "flex",
                                alignItems: "center",
                                gap: 18,
                            }}
                        >
                            <div
                                style={{
                                    width: 86,
                                    height: 86,
                                    borderRadius: 24,
                                    position: "relative",
                                    overflow: "hidden",
                                    border: "1px solid rgba(52,224,161,0.18)",
                                    background: "rgba(255,255,255,0.03)",
                                    boxShadow:
                                        "0 20px 40px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.05)",
                                    flexShrink: 0,
                                }}
                            >
                                <Image
                                    src="/Timeflow-logo.png"
                                    alt="Logo TimeFlow"
                                    fill
                                    priority
                                    style={{
                                        objectFit: "contain",
                                        padding: 10,
                                    }}
                                />
                            </div>

                            <div>
                                <h1
                                    style={{
                                        margin: 0,
                                        fontSize: 58,
                                        lineHeight: 0.94,
                                        fontWeight: 1000,
                                        letterSpacing: -1.5,
                                    }}
                                >
                                    TimeFlow
                                </h1>

                                <div
                                    style={{
                                        marginTop: 10,
                                        fontSize: 18,
                                        fontWeight: 900,
                                        color: "rgba(52,224,161,0.88)",
                                        letterSpacing: 0.4,
                                        textTransform: "uppercase",
                                    }}
                                >
                                    Onde o tempo vira dinheiro
                                </div>
                            </div>
                        </div>

                        <div
                            style={{
                                marginTop: 26,
                                fontSize: 19,
                                lineHeight: 1.6,
                                color: "rgba(255,255,255,0.78)",
                                maxWidth: 620,
                            }}
                        >
                            Seu portal de comando para acessar clientes, editar operações e entrar
                            em qualquer painel com visão total do sistema.
                        </div>
                    </div>

                    <div
                        style={{
                            display: "grid",
                            gap: 14,
                            marginTop: 42,
                        }}
                    >
                        <div style={featureCard}>
                            <div style={featureIcon}>⚡</div>
                            <div>
                                <div style={featureTitle}>Entrada rápida nos painéis</div>
                                <div style={featureText}>
                                    Faça o salto entre clientes sem precisar criar um login
                                    administrativo para cada tenant.
                                </div>
                            </div>
                        </div>

                        <div style={featureCard}>
                            <div style={featureIcon}>🛡️</div>
                            <div>
                                <div style={featureTitle}>Sessão protegida</div>
                                <div style={featureText}>
                                    Logout automático por inatividade e aviso prévio antes de
                                    expirar.
                                </div>
                            </div>
                        </div>

                        <div style={featureCard}>
                            <div style={featureIcon}>🎛️</div>
                            <div>
                                <div style={featureTitle}>Controle central</div>
                                <div style={featureText}>
                                    Clientes, financeiro e operação em uma base única, com acesso
                                    premium e rastreável.
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section
                    style={{
                        borderRadius: 34,
                        border: "1px solid rgba(255,255,255,0.09)",
                        background:
                            "linear-gradient(180deg, rgba(13, 66, 0, 0.11) 0%, rgba(0, 0, 0, 0.71) 100%)",
                        boxShadow:
                            "0 30px 80px rgba(0,0,0,0.44), inset 0 1px 0 rgba(255,255,255,0.05)",
                        padding: 32,
                        display: "flex",
                        alignItems: "center",
                        backdropFilter: "blur(12px)",
                    }}
                >
                    <form
                        onSubmit={handleSubmit}
                        style={{
                            width: "100%",
                            display: "grid",
                            gap: 18,
                        }}
                    >
                        <div>
                            <div
                                style={{
                                    fontSize: 14,
                                    fontWeight: 900,
                                    color: "rgba(52,224,161,0.88)",
                                    letterSpacing: 0.4,
                                    textTransform: "uppercase",
                                }}
                            >
                                Login Master TimeFlow
                            </div>

                            <h2
                                style={{
                                    margin: "10px 0 6px",
                                    fontSize: 36,
                                    fontWeight: 1000,
                                    letterSpacing: -1,
                                }}
                            >
                                Entrar no painel
                            </h2>

                            <p
                                style={{
                                    margin: 0,
                                    color: "rgba(255,255,255,0.68)",
                                    lineHeight: 1.55,
                                    fontSize: 15,
                                }}
                            >
                                Use seu login master para acessar o painel administrativo da
                                TimeFlow.
                            </p>
                        </div>

                        <label style={fieldWrap}>
                            <span style={fieldLabel}>Login master</span>
                            <input
                                placeholder="Seu login"
                                value={login}
                                onChange={(e) => setLogin(e.target.value)}
                                autoComplete="username"
                                style={inputStyle}
                            />
                        </label>

                        <label style={fieldWrap}>
                            <span style={fieldLabel}>Senha</span>
                            <input
                                type="password"
                                placeholder="Sua senha"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                style={inputStyle}
                            />
                        </label>

                        {error ? (
                            <div
                                style={{
                                    borderRadius: 18,
                                    border: "1px solid rgba(248,113,113,0.28)",
                                    background: "rgba(248,113,113,0.10)",
                                    color: "#fecaca",
                                    padding: "14px 16px",
                                    fontWeight: 800,
                                    fontSize: 14,
                                }}
                            >
                                {error}
                            </div>
                        ) : null}

                        <button
                            type="submit"
                            disabled={loading}
                            style={{
                                marginTop: 6,
                                height: 58,
                                borderRadius: 18,
                                border: "1px solid rgba(52,224,161,0.24)",
                                background:
                                    "linear-gradient(180deg, rgba(87,245,179,0.98) 0%, rgba(52,224,161,0.96) 100%)",
                                color: "#07261c",
                                fontWeight: 1000,
                                fontSize: 17,
                                cursor: loading ? "not-allowed" : "pointer",
                                boxShadow: "0 18px 34px rgba(52,224,161,0.18)",
                                opacity: loading ? 0.7 : 1,
                            }}
                        >
                            {buttonLabel}
                        </button>
                    </form>
                </section>
            </div>
        </div>
    );
}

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
    background: "rgba(52,224,161,0.10)",
    border: "1px solid rgba(52,224,161,0.18)",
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