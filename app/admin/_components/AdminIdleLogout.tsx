"use client";

import { useEffect, useRef, useState } from "react";

type AdminIdleLogoutProps = {
    timeoutMs?: number;
    warningBeforeMs?: number;
};

export default function AdminIdleLogout({
    timeoutMs = 10 * 60 * 1000,
    warningBeforeMs = 60 * 1000,
}: AdminIdleLogoutProps) {
    const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const isLoggingOutRef = useRef(false);

    const [showWarning, setShowWarning] = useState(false);
    const [secondsLeft, setSecondsLeft] = useState(
        Math.max(1, Math.floor(warningBeforeMs / 1000))
    );

    async function logoutNow(expired = true) {
        if (isLoggingOutRef.current) return;
        isLoggingOutRef.current = true;

        try {
            await fetch("/admin/logout", {
                method: "POST",
                credentials: "include",
            });
        } catch {
            // segue mesmo se falhar
        } finally {
            window.location.href = expired
                ? "/admin/login?expired=1"
                : "/admin/login?logout=1";
        }
    }

    function clearAllTimers() {
        if (warningTimerRef.current) {
            clearTimeout(warningTimerRef.current);
            warningTimerRef.current = null;
        }

        if (logoutTimerRef.current) {
            clearTimeout(logoutTimerRef.current);
            logoutTimerRef.current = null;
        }

        if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
        }
    }

    function startCountdown() {
        if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
        }

        setSecondsLeft(Math.max(1, Math.floor(warningBeforeMs / 1000)));

        countdownTimerRef.current = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    if (countdownTimerRef.current) {
                        clearInterval(countdownTimerRef.current);
                        countdownTimerRef.current = null;
                    }
                    return 0;
                }

                return prev - 1;
            });
        }, 1000);
    }

    function resetTimers() {
        if (isLoggingOutRef.current) return;

        clearAllTimers();
        setShowWarning(false);

        const warningDelay = Math.max(1000, timeoutMs - warningBeforeMs);

        warningTimerRef.current = setTimeout(() => {
            setShowWarning(true);
            startCountdown();
        }, warningDelay);

        logoutTimerRef.current = setTimeout(() => {
            logoutNow(true);
        }, timeoutMs);
    }

    function handleStayLogged() {
        resetTimers();
    }

    useEffect(() => {
        const events: Array<keyof WindowEventMap> = [
            "mousemove",
            "mousedown",
            "click",
            "scroll",
            "keydown",
            "touchstart",
        ];

        function handleActivity() {
            resetTimers();
        }

        events.forEach((eventName) => {
            window.addEventListener(eventName, handleActivity, { passive: true });
        });

        resetTimers();

        return () => {
            clearAllTimers();

            events.forEach((eventName) => {
                window.removeEventListener(eventName, handleActivity);
            });
        };
    }, [timeoutMs, warningBeforeMs]);

    if (!showWarning) return null;

    return (
        <div style={overlay}>
            <div style={modalGlow} aria-hidden />
            <div style={modalCard}>
                <div style={badge}>Sessão master</div>

                <h3 style={title}>Sua sessão está quase expirando</h3>

                <p style={text}>
                    Detectamos inatividade no painel administrativo. Para continuar no comando,
                    confirme sua permanência antes que o sistema encerre o acesso.
                </p>

                <div style={countdownBox}>
                    Encerrando em <strong>{secondsLeft}s</strong>
                </div>

                <div style={actions}>
                    <button
                        type="button"
                        onClick={() => logoutNow(true)}
                        style={secondaryButton}
                    >
                        Encerrar agora
                    </button>

                    <button
                        type="button"
                        onClick={handleStayLogged}
                        style={primaryButton}
                    >
                        Continuar sessão
                    </button>
                </div>
            </div>
        </div>
    );
}

const overlay: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    display: "grid",
    placeItems: "center",
    padding: 20,
    background: "rgba(2,6,23,0.62)",
    backdropFilter: "blur(12px)",
};

const modalGlow: React.CSSProperties = {
    position: "fixed",
    width: 680,
    height: 680,
    borderRadius: 999,
    background: "radial-gradient(circle, rgba(34,197,94,0.16), transparent 62%)",
    filter: "blur(40px)",
};

const modalCard: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    width: "min(540px, 94vw)",
    borderRadius: 30,
    border: "1px solid rgba(255,255,255,0.08)",
    background:
        "linear-gradient(180deg, rgba(16,25,42,0.98) 0%, rgba(9,15,27,1) 100%)",
    boxShadow:
        "0 34px 90px rgba(0,0,0,0.52), inset 0 1px 0 rgba(255,255,255,0.04)",
    padding: 28,
    color: "#fff",
    overflow: "hidden",
};

const badge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 34,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid rgba(250,204,21,0.22)",
    background: "rgba(250,204,21,0.10)",
    color: "#fde68a",
    fontWeight: 900,
    fontSize: 13,
};

const title: React.CSSProperties = {
    margin: "18px 0 8px",
    fontSize: 31,
    fontWeight: 1000,
    letterSpacing: -0.9,
    lineHeight: 1.05,
};

const text: React.CSSProperties = {
    margin: 0,
    color: "rgba(255,255,255,0.74)",
    fontSize: 15,
    lineHeight: 1.68,
};

const countdownBox: React.CSSProperties = {
    marginTop: 18,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.05)",
    padding: "14px 16px",
    fontSize: 15,
    color: "rgba(255,255,255,0.92)",
};

const actions: React.CSSProperties = {
    marginTop: 22,
    display: "flex",
    justifyContent: "flex-end",
    gap: 12,
    flexWrap: "wrap",
};

const primaryButton: React.CSSProperties = {
    minHeight: 50,
    padding: "0 18px",
    borderRadius: 16,
    border: "1px solid rgba(34,197,94,0.24)",
    background:
        "linear-gradient(180deg, rgba(34,197,94,0.95) 0%, rgba(22,163,74,0.90) 100%)",
    color: "#062312",
    fontWeight: 1000,
    fontSize: 15,
    cursor: "pointer",
    boxShadow: "0 18px 34px rgba(34,197,94,0.16)",
};

const secondaryButton: React.CSSProperties = {
    minHeight: 50,
    padding: "0 18px",
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    color: "#ffffff",
    fontWeight: 900,
    fontSize: 15,
    cursor: "pointer",
};