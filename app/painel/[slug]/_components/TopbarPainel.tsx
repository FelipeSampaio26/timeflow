"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ThemeMode = "dark" | "light";

export default function TopbarPainel({
    title,
    theme,
    tenantName,
    userName,
    userPhotoUrl,
    userType,
    basePath,
    onOpenMenu,
}: {
    title: string;
    theme: ThemeMode;
    tenantName?: string;
    userName?: string;
    userPhotoUrl?: string;
    userType?: string;
    basePath: string;
    onOpenMenu?: () => void;
}) {
    const router = useRouter();
    const isDark = theme === "dark";

    const [menuOpen, setMenuOpen] = useState(false);
    const [isAvatarLoaded, setIsAvatarLoaded] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);

    const displayUserName = useMemo(() => {
        return String(userName ?? "").trim() || "Usuário";
    }, [userName]);

    const displayTenantName = useMemo(() => {
        return String(tenantName ?? "").trim() || "Painel";
    }, [tenantName]);

    const safePhotoUrl = useMemo(() => {
        return String(userPhotoUrl ?? "").trim();
    }, [userPhotoUrl]);

    const isAdminAccess = useMemo(() => {
        return userType === "admin" || userType === "administrativo" || userType === "master";
    }, [userType]);

    const userInitials = useMemo(() => {
        const parts = displayUserName.split(" ").filter(Boolean);
        if (!parts.length) return "TF";
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
    }, [displayUserName]);

    const colors = useMemo(() => {
        if (isDark) {
            return {
                shellBg:
                    "linear-gradient(180deg, rgba(13,20,38,0.92) 0%, rgba(10,16,31,0.96) 100%)",
                border: "rgba(255,255,255,0.08)",
                titleColor: "#ffffff",
                subColor: "#97a3bc",
                pillBg: "rgba(255,255,255,0.04)",
                pillBgStrong: "rgba(255,255,255,0.05)",
                accent: "#34e0a1",
                danger: "#fca5a5",
            };
        }

        return {
            shellBg:
                "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(248,250,252,0.98) 100%)",
            border: "rgba(15,23,42,0.08)",
            titleColor: "#111827",
            subColor: "#6b7280",
            pillBg: "rgba(15,23,42,0.04)",
            pillBgStrong: "rgba(15,23,42,0.05)",
            accent: "#22c55e",
            danger: "#dc2626",
        };
    }, [isDark]);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (!menuRef.current) return;
            if (!menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        }

        function handleEsc(e: KeyboardEvent) {
            if (e.key === "Escape") setMenuOpen(false);
        }

        window.addEventListener("mousedown", handleClickOutside);
        window.addEventListener("keydown", handleEsc);

        return () => {
            window.removeEventListener("mousedown", handleClickOutside);
            window.removeEventListener("keydown", handleEsc);
        };
    }, []);

    async function handleLogout() {
        try {
            await fetch("/api/painel/logout", {
                method: "POST",
                credentials: "include",
            });
        } catch {
            // segue mesmo assim
        } finally {
            window.location.href = "/painel/login";
        }
    }

    function goToMinhaAssinatura() {
        router.push(`${basePath}/minha-assinatura`);
    }

    function goToMeuPerfil() {
        router.push(`${basePath}/cadastros/equipe`);
    }

    return (
        <>
            <header
                style={{
                    position: "sticky",
                    top: 18,
                    zIndex: 20,
                    minHeight: 78,
                    borderRadius: 24,
                    background: colors.shellBg,
                    border: `1px solid ${colors.border}`,
                    boxShadow: isDark
                        ? "0 18px 40px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.04)"
                        : "0 14px 30px rgba(15,23,42,0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "0 18px",
                    backdropFilter: "blur(16px)",
                    transition:
                        "background 220ms ease, border-color 220ms ease, box-shadow 220ms ease",
                    flexWrap: "wrap",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 14,
                        minWidth: 0,
                        flex: "1 1 280px",
                    }}
                >
                    <button
                        type="button"
                        onClick={onOpenMenu}
                        style={{
                            width: 42,
                            height: 42,
                            borderRadius: 14,
                            border: `1px solid ${colors.border}`,
                            background: colors.pillBg,
                            color: colors.titleColor,
                            cursor: "pointer",
                            fontSize: 20,
                            fontWeight: 900,
                            transition: "all 180ms ease",
                            flexShrink: 0,
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-1px)";
                            e.currentTarget.style.background = colors.pillBgStrong;
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0)";
                            e.currentTarget.style.background = colors.pillBg;
                        }}
                    >
                        ☰
                    </button>

                    <div style={{ minWidth: 0 }}>
                        <div
                            style={{
                                fontSize: 14,
                                color: colors.subColor,
                                fontWeight: 700,
                                transition: "color 220ms ease",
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
                                fontSize: 18,
                                color: colors.titleColor,
                                fontWeight: 900,
                                marginTop: 2,
                                transition: "color 220ms ease",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                            }}
                            title={title}
                        >
                            {title}
                        </div>
                    </div>
                </div>

                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        justifyContent: "flex-end",
                        flex: "1 1 420px",
                    }}
                >
                    <button
                        type="button"
                        onClick={goToMinhaAssinatura}
                        style={{
                            position: "relative",
                            minHeight: 48,
                            padding: "0 18px",
                            borderRadius: 18,
                            border: "1px solid rgba(52,224,161,0.35)",
                            background:
                                "linear-gradient(180deg, rgba(52,224,161,0.16) 0%, rgba(52,224,161,0.08) 100%)",
                            color: "#34e0a1",
                            fontWeight: 900,
                            fontSize: 14,
                            cursor: "pointer",
                            transition: "all 220ms ease",
                            whiteSpace: "nowrap",
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            boxShadow:
                                "0 0 0 1px rgba(52,224,161,0.12), 0 0 18px rgba(52,224,161,0.18)",
                            overflow: "hidden",
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-2px) scale(1.02)";
                            e.currentTarget.style.boxShadow =
                                "0 0 0 1px rgba(52,224,161,0.18), 0 0 26px rgba(52,224,161,0.32)";
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0) scale(1)";
                            e.currentTarget.style.boxShadow =
                                "0 0 0 1px rgba(52,224,161,0.12), 0 0 18px rgba(52,224,161,0.18)";
                        }}
                    >
                        {/* Glow animado */}
                        <div
                            style={{
                                position: "absolute",
                                inset: 0,
                                background:
                                    "linear-gradient(120deg, transparent 0%, rgba(52,224,161,0.25) 50%, transparent 100%)",
                                opacity: 0.4,
                                animation: "tf-shine 3.5s linear infinite",
                            }}
                        />




                        {/* Texto */}
                        <span style={{ position: "relative", zIndex: 2 }}>
                            Assinatura TimeFlow
                        </span>
                    </button>

                    <div style={{ position: "relative" }} ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setMenuOpen((prev) => !prev)}
                            style={{
                                minHeight: 48,
                                padding: "6px 10px 6px 8px",
                                borderRadius: 18,
                                border: isAdminAccess
                                    ? `1px solid ${colors.accent}55`
                                    : `1px solid ${colors.border}`,
                                background: colors.pillBg,
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                transition: "all 220ms ease",
                                cursor: "pointer",
                                boxShadow: isAdminAccess
                                    ? `0 0 0 3px ${colors.accent}12, 0 0 18px ${colors.accent}18`
                                    : "none",
                                maxWidth: 240,
                            }}
                        >
                            <div
                                style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 999,
                                    overflow: "hidden",
                                    flexShrink: 0,
                                    position: "relative",
                                    border: isAdminAccess
                                        ? `1px solid ${colors.accent}66`
                                        : `1px solid ${colors.border}`,
                                    boxShadow: isAdminAccess
                                        ? `0 0 0 4px ${colors.accent}14, 0 0 18px ${colors.accent}24`
                                        : "none",
                                    background:
                                        "linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(120,120,140,0.35) 100%)",
                                    display: "grid",
                                    placeItems: "center",
                                }}
                            >
                                {safePhotoUrl ? (
                                    <>
                                        {!isAvatarLoaded ? (
                                            <div
                                                style={{
                                                    position: "absolute",
                                                    inset: 0,
                                                    background:
                                                        "linear-gradient(90deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0.06) 100%)",
                                                    animation: "tf-shimmer 1.2s linear infinite",
                                                }}
                                            />
                                        ) : null}

                                        <img
                                            src={safePhotoUrl}
                                            alt={displayUserName}
                                            onLoad={() => setIsAvatarLoaded(true)}
                                            onError={() => setIsAvatarLoaded(false)}
                                            style={{
                                                width: "100%",
                                                height: "100%",
                                                objectFit: "cover",
                                                display: "block",
                                                position: "relative",
                                                zIndex: 2,
                                            }}
                                        />
                                    </>
                                ) : (
                                    <span
                                        style={{
                                            color: "#ffffff",
                                            fontSize: 12,
                                            fontWeight: 900,
                                        }}
                                    >
                                        {userInitials}
                                    </span>
                                )}
                            </div>

                            <div
                                style={{
                                    fontSize: 14,
                                    fontWeight: 800,
                                    color: colors.titleColor,
                                    whiteSpace: "nowrap",
                                    transition: "color 220ms ease",
                                    maxWidth: 140,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                }}
                                title={displayUserName}
                            >
                                {displayUserName}
                            </div>

                            <span
                                style={{
                                    color: colors.subColor,
                                    fontSize: 12,
                                    marginLeft: 2,
                                }}
                            >
                                ▾
                            </span>
                        </button>

                        {menuOpen ? (
                            <div
                                style={{
                                    position: "absolute",
                                    top: "calc(100% + 10px)",
                                    right: 0,
                                    minWidth: 220,
                                    borderRadius: 18,
                                    border: `1px solid ${colors.border}`,
                                    background: isDark
                                        ? "linear-gradient(180deg, rgba(14,20,37,0.98) 0%, rgba(10,15,28,0.99) 100%)"
                                        : "#ffffff",
                                    boxShadow: isDark
                                        ? "0 18px 50px rgba(0,0,0,0.32)"
                                        : "0 18px 40px rgba(15,23,42,0.12)",
                                    padding: 8,
                                    display: "grid",
                                    gap: 6,
                                    zIndex: 40,
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        goToMeuPerfil();
                                    }}
                                    style={menuItemStyle(colors.titleColor, colors.pillBg)}
                                >
                                    Meu perfil
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        goToMinhaAssinatura();
                                    }}
                                    style={menuItemStyle(colors.titleColor, colors.pillBg)}
                                >
                                    Minha assinatura
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        handleLogout();
                                    }}
                                    style={menuItemStyle(colors.danger, "rgba(239,68,68,0.08)")}
                                >
                                    Sair
                                </button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </header>

            <style jsx>{`
                @keyframes tf-shimmer {
                    0% {
                        transform: translateX(-100%);
                    }
                    100% {
                        transform: translateX(100%);
                    }
                }

                @keyframes tf-shine {
    0% {
        transform: translateX(-120%);
    }
    100% {
        transform: translateX(120%);
    }
}

                @media (max-width: 980px) {
                    header {
                        padding: 14px !important;
                    }
                }

                @media (max-width: 720px) {
                    header {
                        border-radius: 20px !important;
                    }
                }
            `}</style>
        </>
    );
}

function menuItemStyle(color: string, bg: string): React.CSSProperties {
    return {
        minHeight: 44,
        borderRadius: 14,
        border: "none",
        background: bg,
        color,
        fontWeight: 800,
        fontSize: 14,
        textAlign: "left",
        padding: "0 14px",
        cursor: "pointer",
    };
}