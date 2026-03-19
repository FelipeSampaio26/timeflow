"use client";

import { useEffect, useMemo, useState } from "react";

type BusinessType = "BARBEARIA" | "SALAO" | "ODONTO" | "ESPACO_FESTAS";

type TenantRow = {
    id: string;
    name: string;
    slug: string;
    businessType: BusinessType | null;
    siteConfigJson?: any;
};

type ApiListResp = {
    ok?: boolean;
    tenants: TenantRow[];
    error?: string;
};

type SupportTicket = {
    id: string;
    tenantSlug?: string;
    tenantName?: string;
    subject?: string;
    message?: string;
    status?: string;
    createdAt?: number;
};

type Msg = {
    id: string;
    sender: "client" | "admin";
    message: string;
    createdAt: number;
};

const panel = "rgba(255,255,255,0.03)";
const panelSoft = "rgba(255,255,255,0.025)";
const stroke = "rgba(255,255,255,0.07)";
const muted = "rgba(226,232,240,0.68)";
const green = "#22c55e";

function isActiveFromSite(site: any) {
    return site?.adminActive !== false;
}

function moneyBR(v: any) {
    const n = Number(String(v ?? "").replace(",", "."));
    if (!Number.isFinite(n)) return "0,00";
    return String(n.toFixed(2)).replace(".", ",");
}

function segmentLabel(seg: string) {
    const s = String(seg || "").toLowerCase();
    if (s === "salao") return "Salão";
    if (s === "odonto") return "Odonto";
    if (s === "casa_festas") return "Festas";
    return "Barbearia";
}

function relativeTime(ts?: number) {
    if (!ts) return "—";
    const diff = Date.now() - Number(ts);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "agora";
    if (mins < 60) return `${mins} min atrás`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h atrás`;
    const days = Math.floor(hours / 24);
    return `${days}d atrás`;
}

export default function AdminHome() {
    const ADMIN_KEY = process.env.NEXT_PUBLIC_ADMIN_KEY_FOR_DEV || "";

    const [loading, setLoading] = useState(true);
    const [tenants, setTenants] = useState<TenantRow[]>([]);
    const [error, setError] = useState<string>("");

    useEffect(() => {
        let alive = true;

        async function load() {
            setLoading(true);
            setError("");

            try {
                const res = await fetch("/api/admin/tenants", {
                    cache: "no-store",
                    headers: { "x-admin-key": ADMIN_KEY },
                });

                const data = (await res.json().catch(() => ({}))) as ApiListResp;

                if (!res.ok) throw new Error(data?.error ?? "Falha ao carregar.");

                if (alive) setTenants(Array.isArray(data?.tenants) ? data.tenants : []);
            } catch (e: any) {
                if (alive) setError(e?.message ?? "Erro ao carregar.");
            } finally {
                if (alive) setLoading(false);
            }
        }

        load();
        return () => {
            alive = false;
        };
    }, [ADMIN_KEY]);

    const metrics = useMemo(() => {
        let ativos = 0;
        let desativados = 0;
        let mrrEstimadoAtivos = 0;

        let barbearia = 0;
        let salao = 0;
        let odonto = 0;
        let casaFestas = 0;

        for (const t of tenants) {
            const site = t?.siteConfigJson ?? {};
            const ativo = isActiveFromSite(site);

            if (ativo) ativos++;
            else desativados++;

            const billing = site?.adminBilling ?? {};
            const recurring = Number(String(billing?.recurringValue ?? 0).replace(",", "."));
            if (ativo && Number.isFinite(recurring)) mrrEstimadoAtivos += recurring;

            const seg = String(site?.segmento ?? "").toLowerCase();
            if (seg === "salao") salao++;
            else if (seg === "odonto") odonto++;
            else if (seg === "casa_festas") casaFestas++;
            else barbearia++;
        }

        return {
            total: tenants.length,
            ativos,
            desativados,
            mrrEstimadoAtivos,
            segmentos: { barbearia, salao, odonto, casaFestas },
        };
    }, [tenants]);

    const recentTenants = useMemo(() => tenants.slice(0, 5), [tenants]);

    const financialRows = useMemo(() => {
        return tenants
            .map((t) => {
                const site = t?.siteConfigJson ?? {};
                const billing = site?.adminBilling ?? {};
                const recurring = Number(String(billing?.recurringValue ?? 0).replace(",", "."));
                return {
                    id: t.id,
                    name: t.name || "Sem nome",
                    slug: t.slug || "—",
                    recurring: Number.isFinite(recurring) ? recurring : 0,
                    dueDay: billing?.dueDay ?? 5,
                    active: isActiveFromSite(site),
                };
            })
            .sort((a, b) => b.recurring - a.recurring)
            .slice(0, 5);
    }, [tenants]);

    return (
        <div style={page}>
            <div aria-hidden style={bgNoise} />

            <section style={hero}>
                <div style={heroTop}>
                    <div>
                        <div style={eyebrow}>Resumo executivo</div>
                        <h2 style={heroTitle}>Visão geral da operação</h2>
                        <p style={heroDesc}>
                            Um panorama limpo da base de clientes, recorrência ativa e saúde da plataforma.
                        </p>
                    </div>

                    <div style={heroStatus}>
                        <span style={onlineDot} />
                        <span>Online</span>
                    </div>
                </div>

                {error ? (
                    <div style={errorBox}>
                        {error}
                        <div style={{ marginTop: 6, fontSize: 12, color: muted }}>
                            Dica: confira <code>NEXT_PUBLIC_ADMIN_KEY_FOR_DEV</code> e{" "}
                            <code>TIMEFLOW_ADMIN_KEY</code>.
                        </div>
                    </div>
                ) : null}

                <div style={metricsRow} className="home-kpis">
                    <StatCard
                        title="Clientes ativos"
                        value={loading ? "—" : String(metrics.ativos)}
                        hint="Instâncias em operação"
                    />
                    <StatCard
                        title="Desativados"
                        value={loading ? "—" : String(metrics.desativados)}
                        hint="Sites pausados"
                    />
                    <StatCard
                        title="MRR ativo"
                        value={loading ? "—" : `R$ ${moneyBR(metrics.mrrEstimadoAtivos)}`}
                        hint="Recorrência estimada"
                        emphasis
                    />
                    <StatCard
                        title="Base total"
                        value={loading ? "—" : String(metrics.total)}
                        hint="Clientes cadastrados"
                    />
                </div>

                <div style={heroFooter}>
                    {loading ? (
                        <span style={heroFooterText}>Carregando dados…</span>
                    ) : (
                        <span style={heroFooterText}>
                            Segmentos: <b style={{ color: "white" }}>Barbearia {metrics.segmentos.barbearia}</b>{" "}
                            <span style={dotSep}>•</span>
                            <b style={{ color: "white" }}> Salão {metrics.segmentos.salao}</b>
                            <span style={dotSep}>•</span>
                            <b style={{ color: "white" }}> Odonto {metrics.segmentos.odonto}</b>
                            <span style={dotSep}>•</span>
                            <b style={{ color: "white" }}> Festas {metrics.segmentos.casaFestas}</b>
                        </span>
                    )}
                </div>
            </section>

            <section style={gridTwo} className="home-grid-two">
                <div style={sectionBox}>
                    <SectionHeader
                        eyebrow="Clientes"
                        title="Clientes recentes"
                        description="Visual rápido dos estabelecimentos da base."
                    />

                    {loading ? (
                        <div style={emptyText}>Carregando clientes…</div>
                    ) : recentTenants.length === 0 ? (
                        <div style={emptyText}>Nenhum cliente encontrado.</div>
                    ) : (
                        <div style={listWrap}>
                            {recentTenants.map((t) => {
                                const site = t.siteConfigJson ?? {};
                                const active = isActiveFromSite(site);
                                const segment = segmentLabel(site?.segmento);

                                return (
                                    <div key={t.id} style={rowCard}>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={rowTitle}>{t.name || "Sem nome"}</div>
                                            <div style={rowSub}>
                                                slug: <b style={{ color: "white" }}>{t.slug || "—"}</b>
                                            </div>
                                        </div>

                                        <div style={rowMeta}>
                                            <span style={statusBadge(active ? "active" : "inactive")}>
                                                {active ? "Ativo" : "Desativado"}
                                            </span>
                                            <span style={segmentBadge}>{segment}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div style={sectionBox}>
                    <SectionHeader
                        eyebrow="Financeiro"
                        title="Maiores recorrências"
                        description="Clientes com maior peso na receita ativa."
                    />

                    {loading ? (
                        <div style={emptyText}>Carregando dados financeiros…</div>
                    ) : financialRows.length === 0 ? (
                        <div style={emptyText}>Sem dados financeiros por enquanto.</div>
                    ) : (
                        <div style={listWrap}>
                            {financialRows.map((row) => (
                                <div key={row.id} style={rowCard}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={rowTitle}>{row.name}</div>
                                        <div style={rowSub}>/{row.slug}</div>
                                    </div>

                                    <div style={{ textAlign: "right" }}>
                                        <div style={financeValue}>R$ {moneyBR(row.recurring)}</div>
                                        <div style={rowSub}>venc. dia {row.dueDay}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            <section style={gridTwo} className="home-grid-two">
                <div style={sectionBox}>
                    <SectionHeader
                        eyebrow="Indicadores"
                        title="Leitura rápida"
                        description="Poucos números, mais clareza."
                    />

                    <div style={metricsList}>
                        <MetricLine
                            label="Taxa de clientes ativos"
                            value={
                                loading || metrics.total === 0
                                    ? "—"
                                    : `${Math.round((metrics.ativos / metrics.total) * 100)}%`
                            }
                        />
                        <MetricLine
                            label="Maior segmento"
                            value={loading ? "—" : getLeaderSegment(metrics.segmentos)}
                        />
                        <MetricLine
                            label="Receita média por cliente ativo"
                            value={
                                loading || metrics.ativos === 0
                                    ? "—"
                                    : `R$ ${moneyBR(metrics.mrrEstimadoAtivos / metrics.ativos)}`
                            }
                        />
                        <MetricLine label="Saúde administrativa" value="Estável" tone="green" />
                    </div>

                    <div style={actionGrid}>
                        <a href="/admin/clientes" style={actionCard} className="tf-btn tf-press">
                            <div>
                                <div style={actionTitle}>Gerenciar clientes</div>
                                <div style={actionText}>Criar, editar e acompanhar estabelecimentos.</div>
                            </div>
                            <span style={actionArrow}>→</span>
                        </a>

                        <a href="/admin/financeiro" style={actionCard} className="tf-btn tf-press">
                            <div>
                                <div style={actionTitle}>Painel financeiro</div>
                                <div style={actionText}>Recorrências, atrasos e controle mensal.</div>
                            </div>
                            <span style={actionArrow}>→</span>
                        </a>
                    </div>
                </div>

                <AvisosSuporte adminKey={ADMIN_KEY} />
            </section>

            <style jsx global>{`
                .tf-btn {
                    transition: transform 120ms ease, filter 120ms ease, border-color 160ms ease;
                    -webkit-tap-highlight-color: transparent;
                    user-select: none;
                }

                .tf-btn:hover {
                    filter: brightness(1.05);
                    transform: translateY(-1px);
                }

                .tf-press:active {
                    transform: translateY(0px) scale(0.985);
                    filter: brightness(1.01);
                }

                * {
                    -webkit-font-smoothing: antialiased;
                    -moz-osx-font-smoothing: grayscale;
                }

                @media (max-width: 1100px) {
                    .home-grid-two {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 840px) {
                    .home-kpis {
                        grid-template-columns: 1fr 1fr !important;
                    }
                }

                @media (max-width: 560px) {
                    .home-kpis {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

function AvisosSuporte({ adminKey }: { adminKey: string }) {
    const [loading, setLoading] = useState(true);
    const [tickets, setTickets] = useState<SupportTicket[]>([]);
    const [err, setErr] = useState("");
    const [resolvingId, setResolvingId] = useState<string>("");

    const [chatOpen, setChatOpen] = useState(false);
    const [activeId, setActiveId] = useState<string>("");
    const [ticket, setTicket] = useState<SupportTicket | null>(null);
    const [messages, setMessages] = useState<Msg[]>([]);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [chatErr, setChatErr] = useState("");

    async function loadTickets(silent?: boolean) {
        if (!silent) setLoading(true);
        setErr("");

        try {
            const res = await fetch("/api/admin/support?status=open&limit=20", {
                cache: "no-store",
                headers: { "x-admin-key": adminKey || "" },
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao carregar suporte.");

            setTickets(Array.isArray(data?.tickets) ? data.tickets : []);
        } catch (e: any) {
            const message = e?.message ?? "Erro ao carregar suporte.";
            setErr(message);
            setTickets([]);

            if (String(message).toUpperCase().includes("UNAUTHORIZED")) {
                setErr("UNAUTHORIZED: verifique NEXT_PUBLIC_ADMIN_KEY_FOR_DEV e TIMEFLOW_ADMIN_KEY no .env.");
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }

    async function markDone(id: string) {
        const safeId = String(id || "").trim();
        if (!safeId) return;

        setResolvingId(safeId);
        setErr("");

        try {
            const res = await fetch(`/api/admin/support/${encodeURIComponent(safeId)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", "x-admin-key": adminKey || "" },
                body: JSON.stringify({ status: "done" }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao resolver ticket.");

            await loadTickets(true);

            if (activeId === safeId) {
                setChatOpen(false);
                setActiveId("");
                setTicket(null);
                setMessages([]);
                setText("");
            }
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao resolver ticket.");
        } finally {
            setResolvingId("");
        }
    }

    async function loadChat(ticketId: string, silent?: boolean) {
        if (!ticketId) return;
        if (!silent) setChatErr("");

        try {
            const res = await fetch(`/api/admin/support/${encodeURIComponent(ticketId)}`, {
                cache: "no-store",
                headers: { "x-admin-key": adminKey || "" },
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao carregar chat.");

            setTicket(data.ticket ?? null);
            setMessages(Array.isArray(data.messages) ? data.messages : []);
        } catch (e: any) {
            setChatErr(e?.message ?? "Erro ao carregar chat.");
            setTicket(null);
            setMessages([]);
        }
    }

    async function sendAdmin() {
        const msg = text.trim();
        if (!msg || sending || !activeId) return;

        setSending(true);
        setChatErr("");

        try {
            const res = await fetch(`/api/admin/support/${encodeURIComponent(activeId)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-admin-key": adminKey || "" },
                body: JSON.stringify({ message: msg }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao enviar mensagem.");

            setText("");
            await loadChat(activeId, true);
            await loadTickets(true);
        } catch (e: any) {
            setChatErr(e?.message ?? "Erro ao enviar mensagem.");
        } finally {
            setSending(false);
        }
    }

    function openChat(ticketId: string) {
        const id = String(ticketId || "").trim();
        if (!id) return;
        setActiveId(id);
        setChatOpen(true);
        setTicket(null);
        setMessages([]);
        setText("");
        loadChat(id);
    }

    useEffect(() => {
        let alive = true;

        async function boot() {
            if (!alive) return;
            await loadTickets();
        }

        boot();

        const t = setInterval(() => loadTickets(true), 12000);

        return () => {
            alive = false;
            clearInterval(t);
        };
    }, []);

    useEffect(() => {
        if (!chatOpen || !activeId) return;
        const t = setInterval(() => loadChat(activeId, true), 6000);
        return () => clearInterval(t);
    }, [chatOpen, activeId]);

    const openCount = tickets.length;

    return (
        <>
            <div style={sectionBox}>
                <SectionHeader
                    eyebrow="Suporte"
                    title="Avisos e tickets"
                    description="Fila viva do suporte administrativo."
                    rightNode={
                        <button onClick={() => loadTickets()} style={miniBtn} className="tf-btn tf-press" type="button">
                            {loading ? "..." : "Atualizar"}
                        </button>
                    }
                />

                {err ? <div style={errStrip}>⚠️ {err}</div> : null}

                {loading ? (
                    <div style={emptyText}>Carregando tickets…</div>
                ) : tickets.length === 0 ? (
                    <div style={emptyText}>Nenhum ticket aberto no momento 🙂</div>
                ) : (
                    <div style={listWrap}>
                        {tickets.map((t) => {
                            const isResolving = resolvingId === String(t.id || "");
                            return (
                                <div key={t.id} style={ticketRow} className="tf-btn">
                                    <button
                                        onClick={() => openChat(t.id)}
                                        type="button"
                                        style={ticketHitArea}
                                        title="Abrir chat do ticket"
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <div style={ticketTopLine}>
                                                <div style={ticketSubject}>{t.subject || "Sem assunto"}</div>
                                                <span style={supportCountPill}>
                                                    {t.status === "open" ? "Aberto" : String(t.status || "—").toUpperCase()}
                                                </span>
                                            </div>

                                            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.75 }}>
                                                <b style={{ color: "rgba(255,255,255,0.92)" }}>{t.tenantSlug || "—"}</b>
                                                {" • "}
                                                {t.createdAt ? relativeTime(Number(t.createdAt)) : "—"}
                                            </div>

                                            <div style={{ marginTop: 8, fontSize: 12.5, opacity: 0.9, lineHeight: 1.42 }}>
                                                {String(t.message || "").slice(0, 220)}
                                                {String(t.message || "").length > 220 ? "…" : ""}
                                            </div>
                                        </div>
                                    </button>

                                    <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                                        <button
                                            onClick={() => openChat(t.id)}
                                            style={openBtn}
                                            className="tf-btn tf-press"
                                            type="button"
                                            title="Abrir chat"
                                        >
                                            Abrir
                                        </button>

                                        <button
                                            onClick={() => markDone(t.id)}
                                            disabled={isResolving}
                                            style={doneBtn(isResolving)}
                                            className="tf-btn tf-press"
                                            type="button"
                                            title="Marcar como resolvido"
                                        >
                                            {isResolving ? "Resolvendo…" : "Resolver"}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <div style={{ marginTop: 12, fontSize: 12, color: muted }}>
                    Tickets abertos: <b style={{ color: "white" }}>{openCount}</b>
                </div>
            </div>

            {chatOpen ? (
                <div style={drawerOverlay} onClick={() => setChatOpen(false)} role="presentation">
                    <div style={drawer} onClick={(e) => e.stopPropagation()}>
                        <div style={drawerHeader}>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <span style={miniGlowSmall} />
                                    <div style={{ fontWeight: 980, fontSize: 16 }}>Chat do ticket</div>
                                </div>

                                <div style={{ marginTop: 6, fontSize: 12, color: muted, lineHeight: 1.35 }}>
                                    ID: <b style={{ color: "rgba(255,255,255,0.92)" }}>{activeId}</b>
                                    {ticket?.tenantSlug ? (
                                        <>
                                            {" "}
                                            <span style={{ opacity: 0.55 }}>•</span> tenant:{" "}
                                            <b style={{ color: "rgba(255,255,255,0.92)" }}>{ticket.tenantSlug}</b>
                                        </>
                                    ) : null}
                                </div>

                                {ticket?.subject ? (
                                    <div style={{ marginTop: 8, fontSize: 13, opacity: 0.92 }}>
                                        <b>Assunto:</b> {ticket.subject}{" "}
                                        {ticket?.status ? (
                                            <span style={statusPillMini(ticket.status)}>
                                                {String(ticket.status).toUpperCase()}
                                            </span>
                                        ) : null}
                                    </div>
                                ) : null}
                            </div>

                            <button onClick={() => setChatOpen(false)} style={closeBtn} className="tf-btn tf-press" type="button">
                                Fechar
                            </button>
                        </div>

                        {chatErr ? <div style={errStrip}>⚠️ {chatErr}</div> : null}

                        <div style={chatBox}>
                            {messages.length === 0 ? (
                                <div style={{ opacity: 0.75, fontSize: 12 }}>Sem mensagens ainda.</div>
                            ) : (
                                <div style={{ display: "grid", gap: 10 }}>
                                    {messages.map((m) => (
                                        <div key={m.id} style={bubbleWrap(m.sender)}>
                                            <div style={bubble(m.sender)}>
                                                <div style={{ fontWeight: 950, fontSize: 12, opacity: 0.85 }}>
                                                    {m.sender === "admin" ? "TimeFlow (Admin)" : "Cliente"}
                                                </div>

                                                <div style={{ marginTop: 6, whiteSpace: "pre-wrap", lineHeight: 1.4 }}>
                                                    {m.message}
                                                </div>

                                                <div style={{ marginTop: 8, fontSize: 11.5, opacity: 0.65 }}>
                                                    {Number.isFinite(Number(m.createdAt))
                                                        ? new Date(Number(m.createdAt)).toLocaleString("pt-BR")
                                                        : "—"}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={composer}>
                            <textarea
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Responder como admin…"
                                rows={3}
                                style={input}
                            />

                            <button
                                onClick={sendAdmin}
                                disabled={!text.trim() || sending}
                                style={btnPrimarySmall(Boolean(text.trim()) && !sending)}
                                className="tf-btn tf-press"
                                type="button"
                            >
                                {sending ? "Enviando…" : "Enviar resposta"}
                            </button>
                        </div>

                        <div style={{ marginTop: 10, fontSize: 12, color: muted }}>
                            O chat recarrega sozinho a cada 6 segundos enquanto estiver aberto.
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    );
}

function StatCard({
    title,
    value,
    hint,
    emphasis = false,
}: {
    title: string;
    value: string;
    hint?: string;
    emphasis?: boolean;
}) {
    return (
        <div
            style={{
                ...statCard,
                border: emphasis ? "1px solid rgba(34,197,94,0.14)" : statCard.border,
                background: emphasis
                    ? "linear-gradient(180deg, rgba(34,197,94,0.06), rgba(255,255,255,0.025))"
                    : statCard.background,
            }}
            className="tf-btn"
        >
            <div style={statCardTitle}>{title}</div>
            <div style={statCardValue}>{value}</div>
            {hint ? <div style={statCardHint}>{hint}</div> : null}
        </div>
    );
}

function SectionHeader({
    eyebrow,
    title,
    description,
    rightNode,
}: {
    eyebrow: string;
    title: string;
    description?: string;
    rightNode?: React.ReactNode;
}) {
    return (
        <div style={sectionHeader}>
            <div style={{ minWidth: 0 }}>
                <div style={sectionEyebrow}>{eyebrow}</div>
                <div style={sectionTitle}>{title}</div>
                {description ? <div style={sectionDesc}>{description}</div> : null}
            </div>

            {rightNode ? <div>{rightNode}</div> : null}
        </div>
    );
}

function MetricLine({
    label,
    value,
    tone = "neutral",
}: {
    label: string;
    value: string;
    tone?: "neutral" | "green";
}) {
    return (
        <div style={metricLine}>
            <span style={metricLabel}>{label}</span>
            <span
                style={{
                    ...metricValue,
                    color: tone === "green" ? "#86efac" : "white",
                }}
            >
                {value}
            </span>
        </div>
    );
}

function getLeaderSegment(segmentos: {
    barbearia: number;
    salao: number;
    odonto: number;
    casaFestas: number;
}) {
    const entries = [
        { label: "Barbearia", value: segmentos.barbearia },
        { label: "Salão", value: segmentos.salao },
        { label: "Odonto", value: segmentos.odonto },
        { label: "Festas", value: segmentos.casaFestas },
    ].sort((a, b) => b.value - a.value);

    const leader = entries[0];
    return `${leader.label} (${leader.value})`;
}

function statusBadge(kind: "active" | "inactive"): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: 28,
        padding: "0 12px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 900,
        whiteSpace: "nowrap",
        border:
            kind === "active"
                ? "1px solid rgba(34,197,94,0.22)"
                : "1px solid rgba(248,113,113,0.22)",
        background:
            kind === "active"
                ? "rgba(34,197,94,0.08)"
                : "rgba(248,113,113,0.08)",
        color: "white",
    };
}

/* ===== STYLES ===== */

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
    position: "relative",
};

const bgNoise: React.CSSProperties = {
    position: "absolute",
    inset: -20,
    pointerEvents: "none",
    background:
        "radial-gradient(900px 300px at 10% 0%, rgba(34,197,94,0.05), transparent 60%), radial-gradient(800px 260px at 100% 0%, rgba(59,130,246,0.05), transparent 58%)",
    zIndex: 0,
};

const hero: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    borderRadius: 22,
    border: `1px solid ${stroke}`,
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 20,
};

const heroTop: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
};

const eyebrow: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "rgba(226,232,240,0.62)",
};

const heroTitle: React.CSSProperties = {
    margin: "8px 0 0",
    fontSize: 28,
    fontWeight: 1000,
    letterSpacing: -0.8,
    lineHeight: 1.04,
};

const heroDesc: React.CSSProperties = {
    marginTop: 10,
    maxWidth: 720,
    fontSize: 13.5,
    color: muted,
    lineHeight: 1.55,
};

const heroStatus: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 10,
    minHeight: 38,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid rgba(34,197,94,0.18)",
    background: "rgba(34,197,94,0.06)",
    fontSize: 13,
    fontWeight: 900,
    color: "white",
};

const onlineDot: React.CSSProperties = {
    width: 10,
    height: 10,
    borderRadius: 999,
    background: green,
    boxShadow: "0 0 14px rgba(34,197,94,0.34)",
};

const errorBox: React.CSSProperties = {
    marginTop: 14,
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(248,113,113,0.24)",
    background: "rgba(248,113,113,0.06)",
    color: "rgba(248,113,113,0.96)",
    fontWeight: 900,
    fontSize: 12.5,
};

const metricsRow: React.CSSProperties = {
    marginTop: 18,
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 12,
};

const heroFooter: React.CSSProperties = {
    marginTop: 14,
};

const heroFooterText: React.CSSProperties = {
    fontSize: 12.5,
    color: muted,
};

const dotSep: React.CSSProperties = {
    opacity: 0.35,
    margin: "0 8px",
};

const statCard: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.025)",
    border: `1px solid ${stroke}`,
    padding: 16,
};

const statCardTitle: React.CSSProperties = {
    fontSize: 12.5,
    color: "rgba(226,232,240,0.78)",
    fontWeight: 800,
};

const statCardValue: React.CSSProperties = {
    marginTop: 10,
    fontSize: 30,
    fontWeight: 1000,
    letterSpacing: -0.8,
};

const statCardHint: React.CSSProperties = {
    marginTop: 8,
    fontSize: 12,
    color: muted,
};

const gridTwo: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    gap: 16,
    position: "relative",
    zIndex: 1,
};

const sectionBox: React.CSSProperties = {
    borderRadius: 20,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 18,
};

const sectionHeader: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
};

const sectionEyebrow: React.CSSProperties = {
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: 900,
    textTransform: "uppercase",
    color: "rgba(148,163,184,0.72)",
};

const sectionTitle: React.CSSProperties = {
    marginTop: 6,
    fontSize: 20,
    fontWeight: 1000,
    letterSpacing: -0.5,
};

const sectionDesc: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12.5,
    color: muted,
    lineHeight: 1.45,
};

const listWrap: React.CSSProperties = {
    marginTop: 14,
    display: "grid",
    gap: 10,
};

const rowCard: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "14px 15px",
    borderRadius: 14,
    background: panelSoft,
    border: "1px solid rgba(255,255,255,0.05)",
    flexWrap: "wrap",
};

const rowTitle: React.CSSProperties = {
    fontSize: 14.5,
    fontWeight: 950,
    letterSpacing: -0.2,
};

const rowSub: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12,
    color: muted,
};

const rowMeta: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
};

const segmentBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 28,
    padding: "0 12px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 900,
    whiteSpace: "nowrap",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
};

const financeValue: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 1000,
    letterSpacing: -0.3,
};

const metricsList: React.CSSProperties = {
    marginTop: 14,
    display: "grid",
    gap: 10,
};

const metricLine: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    padding: "13px 14px",
    borderRadius: 14,
    background: panelSoft,
    border: "1px solid rgba(255,255,255,0.05)",
};

const metricLabel: React.CSSProperties = {
    fontSize: 12.5,
    color: muted,
    fontWeight: 800,
};

const metricValue: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 950,
    whiteSpace: "nowrap",
};

const actionGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gap: 10,
};

const actionCard: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    textDecoration: "none",
    color: "white",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.025)",
    padding: 14,
};

const actionTitle: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 950,
};

const actionText: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12,
    color: muted,
    lineHeight: 1.45,
};

const actionArrow: React.CSSProperties = {
    width: 30,
    height: 30,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    background: "rgba(34,197,94,0.10)",
    border: "1px solid rgba(34,197,94,0.18)",
    color: "#bbf7d0",
    fontWeight: 1000,
    flex: "0 0 auto",
};

const emptyText: React.CSSProperties = {
    marginTop: 14,
    color: muted,
    fontSize: 12.5,
};

const miniBtn: React.CSSProperties = {
    padding: "9px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
};

const errStrip: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(248,113,113,0.24)",
    background: "rgba(248,113,113,0.06)",
    fontWeight: 900,
    fontSize: 12.5,
};

const ticketRow: React.CSSProperties = {
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.06)",
    background: panelSoft,
    padding: 14,
    display: "grid",
    gridTemplateColumns: "1fr auto",
    gap: 12,
    alignItems: "start",
    overflow: "hidden",
};

const ticketTopLine: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    justifyContent: "space-between",
    flexWrap: "wrap",
};

const ticketSubject: React.CSSProperties = {
    fontWeight: 950,
    fontSize: 13,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
};

const supportCountPill: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 22,
    padding: "0 10px",
    borderRadius: 999,
    background: "rgba(34,197,94,0.08)",
    border: "1px solid rgba(34,197,94,0.18)",
    fontSize: 11,
    fontWeight: 900,
    whiteSpace: "nowrap",
};

function doneBtn(disabled: boolean): React.CSSProperties {
    return {
        height: 36,
        padding: "0 14px",
        borderRadius: 10,
        border: disabled ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(34,197,94,0.22)",
        background: disabled
            ? "rgba(255,255,255,0.04)"
            : "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))",
        color: disabled ? "rgba(255,255,255,0.65)" : "#042310",
        fontWeight: 950,
        cursor: disabled ? "not-allowed" : "pointer",
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
    };
}

const ticketHitArea: React.CSSProperties = {
    border: "none",
    background: "transparent",
    padding: 0,
    textAlign: "left",
    color: "inherit",
    cursor: "pointer",
};

const openBtn: React.CSSProperties = {
    height: 34,
    padding: "0 14px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "rgba(255,255,255,0.92)",
    fontWeight: 900,
    cursor: "pointer",
};

const drawerOverlay: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.56)",
    backdropFilter: "blur(8px)",
    zIndex: 1000,
    display: "flex",
    justifyContent: "flex-end",
};

const drawer: React.CSSProperties = {
    width: "min(560px, 96vw)",
    height: "100%",
    padding: 14,
    background: "linear-gradient(180deg, rgba(8,14,25,0.99) 0%, rgba(7,12,21,1) 100%)",
    borderLeft: "1px solid rgba(255,255,255,0.07)",
    color: "white",
    overflow: "auto",
};

const drawerHeader: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    padding: 14,
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "flex-start",
};

const closeBtn: React.CSSProperties = {
    height: 34,
    padding: "0 14px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const miniGlowSmall: React.CSSProperties = {
    width: 10,
    height: 10,
    borderRadius: 999,
    background: "radial-gradient(circle at 30% 30%, rgba(34,197,94,1), rgba(34,197,94,0.24))",
    boxShadow: "0 0 16px rgba(34,197,94,0.3)",
};

function statusPillMini(status: string): React.CSSProperties {
    const isOpen = status === "open";
    return {
        marginLeft: 10,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: 22,
        padding: "0 10px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 900,
        color: isOpen ? "#05210f" : "rgba(255,255,255,0.92)",
        background: isOpen ? "rgba(34,197,94,0.92)" : "rgba(255,255,255,0.07)",
        border: isOpen ? "1px solid rgba(34,197,94,0.28)" : "1px solid rgba(255,255,255,0.10)",
    };
}

const chatBox: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 16,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 14,
    minHeight: 320,
};

const composer: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "rgba(255,255,255,0.03)",
    padding: 12,
    display: "grid",
    gap: 10,
};

const input: React.CSSProperties = {
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    resize: "vertical",
};

function btnPrimarySmall(enabled: boolean): React.CSSProperties {
    return {
        padding: "12px 14px",
        borderRadius: 12,
        border: enabled ? "1px solid rgba(34,197,94,0.22)" : "1px solid rgba(255,255,255,0.08)",
        background: enabled
            ? "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))"
            : "rgba(255,255,255,0.04)",
        color: enabled ? "#042310" : "rgba(255,255,255,0.72)",
        fontWeight: 950,
        cursor: enabled ? "pointer" : "not-allowed",
    };
}

function bubbleWrap(sender: "client" | "admin"): React.CSSProperties {
    return { display: "flex", justifyContent: sender === "admin" ? "flex-end" : "flex-start" };
}

function bubble(sender: "client" | "admin"): React.CSSProperties {
    const mine = sender === "admin";
    return {
        maxWidth: "min(520px, 92%)",
        borderRadius: 14,
        padding: 12,
        border: mine ? "1px solid rgba(34,197,94,0.20)" : "1px solid rgba(255,255,255,0.08)",
        background: mine ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.04)",
    };
}