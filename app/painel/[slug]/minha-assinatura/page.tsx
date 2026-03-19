"use client";

import { shellCard } from "@/components/ui/shellCard";
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

type ThemeMode = "dark" | "light";

type SubscriptionConfig = {
    limits?: {
        teamMembers?: number;
        services?: number;
    };
    modules?: Record<string, boolean>;
};

type TenantPublicResponse = {
    ok?: boolean;
    tenant?: {
        id?: string;
        name?: string;
        slug?: string;
        siteConfigJson?: any;
    };
    error?: string;
};

type TeamApiResponse = {
    ok?: boolean;
    members?: any[];
};

type ServicesApiResponse = {
    ok?: boolean;
    services?: any[];
};

type BillingSubscriptionData = {
    provider?: string;
    status?: string;
    preapprovalId?: string;
    payerEmail?: string;
    initPoint?: string;
    externalReference?: string;
    createdAt?: number;
    updatedAt?: number;
    raw?: any;
};

type SignatureMetrics = {
    tenantName: string;
    tenantSlug: string;
    segmentLabel: string;
    recurringValue: number;
    dueDay: number | null;
    billingStatus: string;
    planName: string;
    teamLimit: number | null;
    servicesLimit: number | null;
    enabledModulesCount: number;
    currentTeamCount: number;
    currentServicesCount: number;
    adminSubscriptionConfig?: SubscriptionConfig;
    adminBillingSubscription?: BillingSubscriptionData | null;
};

const OPTIONAL_MODULE_LABELS: Record<string, string> = {
    "inicio.clientes": "Clientes",
    "indicadores.metasEquipe": "Metas da Equipe",
    "assinaturas.assinantes": "Assinantes",
    "assinaturas.cadastrarPlano": "Cadastrar Plano",
    "assinaturas.lancamentosPrevistos": "Lançamentos Previstos",
    "assinaturas.chargeback": "Chargeback",
    "produtos.vendas": "Vendas",
    "produtos.meusProdutos": "Meus Produtos",
    "produtos.cadastrarProdutos": "Cadastrar Produtos",
    "produtos.vendasArquivadas": "Vendas Arquivadas",
    "relatorios.comissoes": "Comissões",
    "relatorios.estoque": "Estoque",
    "relatorios.produtosMaisVendidos": "Produtos Mais Vendidos",
    "crm.whatsapp": "Whatsapp CRM",
    "configuracoes.ajusteComissoes": "Ajuste de Comissões",
};

export default function MinhaAssinaturaPage() {
    const params = useParams<{ slug: string }>();
    const router = useRouter();
    const searchParams = useSearchParams();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState("");
    const [metrics, setMetrics] = useState<SignatureMetrics | null>(null);
    const [subscribing, setSubscribing] = useState(false);

    useEffect(() => {
        const syncTheme = () => {
            const current = document.documentElement.getAttribute("data-theme");
            setTheme(current === "light" ? "light" : "dark");
        };

        syncTheme();

        const observer = new MutationObserver(() => {
            syncTheme();
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const mpStatus = String(searchParams?.get("mp_status") ?? "").trim().toLowerCase();

        if (mpStatus === "success") {
            setFeedback("Pagamento/assinatura retornou como sucesso. Confira o status atualizado abaixo.");
        } else if (mpStatus === "pending") {
            setFeedback("Sua assinatura foi iniciada e está aguardando confirmação.");
        } else if (mpStatus === "failure") {
            setFeedback("O fluxo de assinatura foi interrompido ou recusado.");
        }
    }, [searchParams]);

    useEffect(() => {
        if (!slug) return;
        loadSignatureData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const enabledModules = useMemo(() => {
        const modules = metrics?.adminSubscriptionConfig?.modules ?? {};
        return Object.entries(modules)
            .filter(([, enabled]) => Boolean(enabled))
            .map(([key]) => ({
                key,
                label: OPTIONAL_MODULE_LABELS[key] ?? key,
            }));
    }, [metrics]);

    async function loadSignatureData() {
        if (!slug) {
            setFeedback("Slug do estabelecimento não encontrado.");
            return;
        }

        try {
            setLoading(true);

            const [tenantRes, teamRes, servicesRes] = await Promise.all([
                fetch(`/api/public/tenant/${encodeURIComponent(slug)}`, {
                    cache: "no-store",
                }),
                fetch(`/api/painel/${encodeURIComponent(slug)}/team`, {
                    cache: "no-store",
                }),
                fetch(`/api/painel/${encodeURIComponent(slug)}/services`, {
                    cache: "no-store",
                }),
            ]);

            const tenantData = (await tenantRes.json().catch(() => null)) as TenantPublicResponse | null;
            const teamData = (await teamRes.json().catch(() => null)) as TeamApiResponse | null;
            const servicesData = (await servicesRes.json().catch(() => null)) as ServicesApiResponse | null;

            if (!tenantRes.ok || !tenantData?.tenant) {
                setFeedback(tenantData?.error || "Erro ao carregar assinatura.");
                setMetrics(null);
                return;
            }

            const siteConfigJson = tenantData.tenant.siteConfigJson ?? {};
            const adminBilling = siteConfigJson?.adminBilling ?? {};
            const adminSubscriptionConfig = siteConfigJson?.adminSubscriptionConfig ?? {};
            const adminBillingSubscription = siteConfigJson?.adminBillingSubscription ?? null;
            const enabledModulesCount = Object.values(adminSubscriptionConfig?.modules ?? {}).filter(Boolean).length;

            const recurringValue = Number(
                String(adminBilling?.recurringValue ?? 0).replace(",", ".")
            );
            const dueDayRaw = Number(adminBilling?.dueDay ?? 0);

            setMetrics({
                tenantName: String(tenantData.tenant.name ?? "Seu plano"),
                tenantSlug: String(tenantData.tenant.slug ?? slug),
                segmentLabel: getSegmentLabel(siteConfigJson?.segmento),
                recurringValue: Number.isFinite(recurringValue) ? recurringValue : 0,
                dueDay: Number.isFinite(dueDayRaw) && dueDayRaw > 0 ? dueDayRaw : null,
                billingStatus: normalizeBillingStatus(adminBilling?.status),
                planName: getPlanName(siteConfigJson, adminBilling),
                teamLimit: normalizeLimit(adminSubscriptionConfig?.limits?.teamMembers),
                servicesLimit: normalizeLimit(adminSubscriptionConfig?.limits?.services),
                enabledModulesCount,
                currentTeamCount: Array.isArray(teamData?.members) ? teamData.members.length : 0,
                currentServicesCount: Array.isArray(servicesData?.services) ? servicesData.services.length : 0,
                adminSubscriptionConfig,
                adminBillingSubscription,
            });
        } catch (error) {
            console.error(error);
            setFeedback("Erro ao carregar dados da assinatura.");
            setMetrics(null);
        } finally {
            setLoading(false);
        }
    }

    async function handleSubscribe() {
        if (!slug || subscribing) return;

        try {
            setSubscribing(true);
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/assinatura/assinar`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok || data?.ok !== true) {
                const rawError = String(data?.error ?? "Falha ao iniciar assinatura.");

                if (rawError === "TIMEFLOW_MP_NOT_CONNECTED") {
                    throw new Error("A conta Mercado Pago da TimeFlow ainda não está conectada.");
                }

                if (rawError === "RECURRING_VALUE_NOT_CONFIGURED") {
                    throw new Error("A recorrência deste plano ainda não foi configurada no painel admin.");
                }

                throw new Error(rawError);
            }

            const initPoint = String(data?.subscription?.initPoint ?? "").trim();

            await loadSignatureData();

            if (initPoint) {
                window.location.href = initPoint;
                return;
            }

            setFeedback("Assinatura criada, mas o link de pagamento não foi retornado.");
        } catch (e: any) {
            setFeedback(e?.message ?? "Erro ao iniciar assinatura.");
        } finally {
            setSubscribing(false);
        }
    }

    const nextDueText = useMemo(() => {
        if (!metrics?.dueDay) return "Não definido";
        return getNextDueDateText(metrics.dueDay);
    }, [metrics]);

    const teamUsagePercent = useMemo(() => {
        if (!metrics?.teamLimit) return null;
        return Math.min(100, Math.round((metrics.currentTeamCount / metrics.teamLimit) * 100));
    }, [metrics]);

    const servicesUsagePercent = useMemo(() => {
        if (!metrics?.servicesLimit) return null;
        return Math.min(100, Math.round((metrics.currentServicesCount / metrics.servicesLimit) * 100));
    }, [metrics]);

    const subscriptionInfo = metrics?.adminBillingSubscription ?? null;

    if (!slug) {
        return (
            <div style={{ display: "grid", gap: 18 }}>
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Assinatura indisponível
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 8 }}>
                        Não foi possível identificar o estabelecimento.
                    </div>
                </section>
            </div>
        );
    }

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1.3fr) minmax(320px, 0.7fr)",
                        gap: 18,
                    }}
                    className="assinatura-hero-grid"
                >
                    <div>
                        <div
                            style={{
                                fontSize: 12,
                                fontWeight: 900,
                                color: t.eyebrow,
                                letterSpacing: 1.2,
                                textTransform: "uppercase",
                            }}
                        >
                            Minha assinatura
                        </div>

                        <div
                            style={{
                                fontSize: 30,
                                fontWeight: 1000,
                                color: t.title,
                                marginTop: 8,
                                lineHeight: 1.05,
                            }}
                        >
                            {loading ? "Carregando assinatura..." : metrics?.planName || "Plano TimeFlow"}
                        </div>

                        <div
                            style={{
                                fontSize: 14.5,
                                color: t.text,
                                marginTop: 10,
                                lineHeight: 1.6,
                                maxWidth: 760,
                            }}
                        >
                            Acompanhe seu plano atual, vencimento, limites operacionais e recursos liberados no painel TimeFlow.
                        </div>

                        <div
                            style={{
                                marginTop: 18,
                                display: "flex",
                                gap: 10,
                                flexWrap: "wrap",
                            }}
                        >
                            <Badge
                                text={loading ? "..." : metrics?.billingStatus || "indefinido"}
                                color={getBillingStatusColor(metrics?.billingStatus)}
                            />

                            <Badge
                                text={loading ? "..." : metrics?.segmentLabel || "Segmento"}
                                color="#3b82f6"
                            />

                            <Badge
                                text={
                                    loading
                                        ? "Carregando..."
                                        : metrics?.dueDay
                                            ? `Vence dia ${metrics.dueDay}`
                                            : "Sem vencimento definido"
                                }
                                color="#8b5cf6"
                            />
                        </div>
                    </div>

                    <div
                        style={{
                            borderRadius: 24,
                            border: `1px solid ${t.cardBorder}`,
                            background: t.miniBg,
                            padding: 18,
                            display: "grid",
                            gap: 14,
                            alignContent: "start",
                        }}
                    >
                        <div style={{ fontSize: 13, fontWeight: 800, color: t.text }}>
                            Resumo financeiro
                        </div>

                        <div
                            style={{
                                fontSize: 34,
                                fontWeight: 1000,
                                color: t.title,
                                letterSpacing: -1,
                            }}
                        >
                            {loading ? "..." : moneyBR(metrics?.recurringValue ?? 0)}
                        </div>

                        <div style={{ fontSize: 13, color: t.text, lineHeight: 1.5 }}>
                            Valor mensal estimado da sua recorrência TimeFlow.
                        </div>

                        <div
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.softBox,
                                padding: "12px 14px",
                            }}
                        >
                            <div style={{ fontSize: 12, fontWeight: 800, color: t.text }}>
                                Próximo vencimento
                            </div>
                            <div style={{ fontSize: 16, fontWeight: 900, color: t.title, marginTop: 6 }}>
                                {loading ? "..." : nextDueText}
                            </div>
                        </div>
                    </div>
                </div>

                {feedback ? (
                    <div
                        style={{
                            marginTop: 16,
                            borderRadius: 14,
                            padding: "12px 14px",
                            background: t.feedbackBg,
                            border: `1px solid ${t.feedbackBorder}`,
                            color: t.feedbackText,
                            fontSize: 14,
                            fontWeight: 700,
                        }}
                    >
                        {feedback}
                    </div>
                ) : null}
            </section>

            <section
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                    gap: 14,
                }}
                className="assinatura-kpis-grid"
            >
                <MetricCard
                    t={t}
                    title="Equipe"
                    value={
                        loading
                            ? "..."
                            : metrics?.teamLimit
                                ? `${metrics.currentTeamCount}/${metrics.teamLimit}`
                                : String(metrics?.currentTeamCount ?? 0)
                    }
                    description="Uso atual de profissionais"
                />
                <MetricCard
                    t={t}
                    title="Serviços"
                    value={
                        loading
                            ? "..."
                            : metrics?.servicesLimit
                                ? `${metrics.currentServicesCount}/${metrics.servicesLimit}`
                                : String(metrics?.currentServicesCount ?? 0)
                    }
                    description="Uso atual de serviços"
                />
                <MetricCard
                    t={t}
                    title="Módulos extras"
                    value={loading ? "..." : String(metrics?.enabledModulesCount ?? 0)}
                    description="Recursos opcionais liberados"
                />
                <MetricCard
                    t={t}
                    title="Status"
                    value={loading ? "..." : getBillingStatusShort(metrics?.billingStatus)}
                    description="Situação da assinatura"
                />
            </section>

            <section
                style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) minmax(360px, 420px)",
                    gap: 18,
                }}
                className="assinatura-main-grid"
            >
                <div style={{ display: "grid", gap: 18 }}>
                    <section style={{ ...shellCard(t), padding: 22 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Limites do plano
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Veja como está o uso do seu plano em tempo real.
                        </div>

                        <div style={{ marginTop: 18, display: "grid", gap: 16 }}>
                            <UsageBlock
                                t={t}
                                title="Profissionais cadastrados"
                                current={metrics?.currentTeamCount ?? 0}
                                limit={metrics?.teamLimit ?? null}
                                percent={teamUsagePercent}
                            />

                            <UsageBlock
                                t={t}
                                title="Serviços cadastrados"
                                current={metrics?.currentServicesCount ?? 0}
                                limit={metrics?.servicesLimit ?? null}
                                percent={servicesUsagePercent}
                            />
                        </div>
                    </section>

                    <section style={{ ...shellCard(t), padding: 22 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Recursos liberados
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Módulos opcionais ativos para o seu plano atual.
                        </div>

                        <div
                            style={{
                                marginTop: 18,
                                display: "flex",
                                gap: 10,
                                flexWrap: "wrap",
                            }}
                        >
                            {loading ? (
                                <Badge text="Carregando..." color="#64748b" />
                            ) : enabledModules.length ? (
                                enabledModules.map((item) => (
                                    <Badge key={item.key} text={item.label} color="#22c55e" />
                                ))
                            ) : (
                                <div
                                    style={{
                                        borderRadius: 16,
                                        border: `1px solid ${t.cardBorder}`,
                                        background: t.softBox,
                                        padding: "14px 16px",
                                        color: t.text,
                                        fontSize: 14,
                                    }}
                                >
                                    Nenhum módulo opcional liberado no momento.
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                <div style={{ display: "grid", gap: 18 }}>
                    <section style={{ ...shellCard(t), padding: 22 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Cobrança recorrente
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6, lineHeight: 1.6 }}>
                            Aqui fica o controle da sua assinatura TimeFlow, incluindo início da recorrência, status e vencimento.
                        </div>

                        <div
                            style={{
                                marginTop: 18,
                                borderRadius: 20,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 18,
                                display: "grid",
                                gap: 12,
                            }}
                        >
                            <InfoRow
                                label="Plano atual"
                                value={loading ? "..." : metrics?.planName || "Plano TimeFlow"}
                                t={t}
                            />
                            <InfoRow
                                label="Valor mensal"
                                value={loading ? "..." : moneyBR(metrics?.recurringValue ?? 0)}
                                t={t}
                            />
                            <InfoRow
                                label="Status"
                                value={loading ? "..." : getBillingStatusLabel(metrics?.billingStatus)}
                                t={t}
                            />
                            <InfoRow
                                label="Próximo vencimento"
                                value={loading ? "..." : nextDueText}
                                t={t}
                            />
                            <InfoRow
                                label="Assinatura MP"
                                value={
                                    loading
                                        ? "..."
                                        : subscriptionInfo?.preapprovalId
                                            ? `#${subscriptionInfo.preapprovalId}`
                                            : "Ainda não iniciada"
                                }
                                t={t}
                            />
                        </div>

                        <div style={{ marginTop: 18, display: "grid", gap: 10 }}>
                            <button
                                type="button"
                                onClick={handleSubscribe}
                                disabled={subscribing || loading}
                                style={{
                                    ...primaryButtonStyle(),
                                    opacity: subscribing || loading ? 0.7 : 1,
                                    cursor: subscribing || loading ? "not-allowed" : "pointer",
                                }}
                            >
                                {subscribing ? "Iniciando assinatura..." : "Assinar recorrência"}
                            </button>

                            <button
                                type="button"
                                onClick={() => router.refresh()}
                                style={secondaryButtonStyle(t)}
                            >
                                Atualizar dados
                            </button>
                        </div>
                    </section>

                    <section style={{ ...shellCard(t), padding: 22 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Avisos da assinatura
                        </div>

                        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
                            <AlertCard
                                t={t}
                                tone={getUsageTone(teamUsagePercent)}
                                title="Uso de equipe"
                                text={
                                    teamUsagePercent == null
                                        ? "Seu plano ainda não possui limite de equipe definido."
                                        : teamUsagePercent >= 100
                                            ? "Você atingiu o limite de profissionais do plano."
                                            : teamUsagePercent >= 80
                                                ? "Você está perto do limite de profissionais."
                                                : "Seu uso de equipe está saudável."
                                }
                            />

                            <AlertCard
                                t={t}
                                tone={getUsageTone(servicesUsagePercent)}
                                title="Uso de serviços"
                                text={
                                    servicesUsagePercent == null
                                        ? "Seu plano ainda não possui limite de serviços definido."
                                        : servicesUsagePercent >= 100
                                            ? "Você atingiu o limite de serviços do plano."
                                            : servicesUsagePercent >= 80
                                                ? "Você está perto do limite de serviços."
                                                : "Seu uso de serviços está saudável."
                                }
                            />

                            <AlertCard
                                t={t}
                                tone={metrics?.billingStatus === "past_due" ? "danger" : "info"}
                                title="Vencimento"
                                text={
                                    metrics?.dueDay
                                        ? `Sua cobrança está configurada para vencimento no dia ${metrics.dueDay} de cada mês.`
                                        : "Seu vencimento ainda não foi configurado no painel administrativo."
                                }
                            />

                            <AlertCard
                                t={t}
                                tone={subscriptionInfo?.preapprovalId ? "success" : "warning"}
                                title="Assinatura Mercado Pago"
                                text={
                                    subscriptionInfo?.preapprovalId
                                        ? `Sua assinatura já foi iniciada no Mercado Pago. ID: ${subscriptionInfo.preapprovalId}.`
                                        : "Você ainda não iniciou sua assinatura recorrente no Mercado Pago."
                                }
                            />
                        </div>
                    </section>
                </div>
            </section>

            <style jsx>{`
                @media (max-width: 1180px) {
                    .assinatura-main-grid {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 980px) {
                    .assinatura-hero-grid {
                        grid-template-columns: 1fr !important;
                    }

                    .assinatura-kpis-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    }
                }

                @media (max-width: 620px) {
                    .assinatura-kpis-grid {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

function MetricCard({
    t,
    title,
    value,
    description,
}: {
    t: ReturnType<typeof getThemeTokens>;
    title: string;
    value: string;
    description: string;
}) {
    return (
        <section style={{ ...shellCard(t), padding: 18 }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: t.text }}>
                {title}
            </div>
            <div
                style={{
                    fontSize: 30,
                    fontWeight: 1000,
                    color: t.title,
                    marginTop: 10,
                    letterSpacing: -0.8,
                }}
            >
                {value}
            </div>
            <div style={{ fontSize: 13, color: t.text, marginTop: 8 }}>
                {description}
            </div>
        </section>
    );
}

function UsageBlock({
    t,
    title,
    current,
    limit,
    percent,
}: {
    t: ReturnType<typeof getThemeTokens>;
    title: string;
    current: number;
    limit: number | null;
    percent: number | null;
}) {
    const tone = getUsageTone(percent);

    return (
        <div
            style={{
                borderRadius: 20,
                border: `1px solid ${t.cardBorder}`,
                background: t.miniBg,
                padding: 18,
                display: "grid",
                gap: 12,
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                    <div style={{ fontSize: 15, fontWeight: 900, color: t.title }}>{title}</div>
                    <div style={{ fontSize: 13, color: t.text, marginTop: 6 }}>
                        {limit ? `${current} de ${limit}` : `${current} em uso`}
                    </div>
                </div>

                <Badge
                    text={
                        percent == null
                            ? "Sem limite"
                            : percent >= 100
                                ? "No limite"
                                : percent >= 80
                                    ? "Atenção"
                                    : "Saudável"
                    }
                    color={
                        tone === "danger"
                            ? "#ef4444"
                            : tone === "warning"
                                ? "#f59e0b"
                                : "#22c55e"
                    }
                />
            </div>

            <div
                style={{
                    height: 12,
                    borderRadius: 999,
                    background: t.progressTrack,
                    overflow: "hidden",
                }}
            >
                <div
                    style={{
                        width: `${percent ?? 18}%`,
                        height: "100%",
                        borderRadius: 999,
                        background:
                            tone === "danger"
                                ? "linear-gradient(90deg, #ef4444 0%, #f87171 100%)"
                                : tone === "warning"
                                    ? "linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)"
                                    : "linear-gradient(90deg, #22c55e 0%, #34d399 100%)",
                        transition: "width .22s ease",
                    }}
                />
            </div>
        </div>
    );
}

function InfoRow({
    label,
    value,
    t,
}: {
    label: string;
    value: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div
            style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                paddingBottom: 10,
                borderBottom: `1px solid ${t.divider}`,
                flexWrap: "wrap",
            }}
        >
            <span style={{ fontSize: 13, color: t.text, fontWeight: 700 }}>{label}</span>
            <span style={{ fontSize: 14, color: t.title, fontWeight: 900 }}>{value}</span>
        </div>
    );
}

function AlertCard({
    t,
    tone,
    title,
    text,
}: {
    t: ReturnType<typeof getThemeTokens>;
    tone: "success" | "warning" | "danger" | "info";
    title: string;
    text: string;
}) {
    const toneMap = {
        success: {
            bg: "rgba(34,197,94,0.10)",
            border: "rgba(34,197,94,0.18)",
            color: "#86efac",
        },
        warning: {
            bg: "rgba(245,158,11,0.10)",
            border: "rgba(245,158,11,0.18)",
            color: "#fde68a",
        },
        danger: {
            bg: "rgba(239,68,68,0.10)",
            border: "rgba(239,68,68,0.18)",
            color: "#fca5a5",
        },
        info: {
            bg: "rgba(59,130,246,0.10)",
            border: "rgba(59,130,246,0.18)",
            color: "#bfdbfe",
        },
    } as const;

    const current = toneMap[tone];

    return (
        <div
            style={{
                borderRadius: 18,
                border: `1px solid ${current.border}`,
                background: current.bg,
                padding: 16,
            }}
        >
            <div style={{ fontSize: 14, fontWeight: 900, color: current.color }}>
                {title}
            </div>
            <div style={{ fontSize: 13.5, color: t.text, marginTop: 8, lineHeight: 1.6 }}>
                {text}
            </div>
        </div>
    );
}

function Badge({
    text,
    color,
}: {
    text: string;
    color: string;
}) {
    return (
        <span
            style={{
                minHeight: 30,
                padding: "0 12px",
                borderRadius: 999,
                border: `1px solid ${color}33`,
                background: `${color}18`,
                color,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 800,
            }}
        >
            {text}
        </span>
    );
}

function getSegmentLabel(segment: unknown) {
    const value = String(segment ?? "").trim().toLowerCase();
    if (value === "salao") return "Salão";
    if (value === "odonto") return "Odonto";
    if (value === "casa_festas") return "Casa de festas";
    return "Barbearia";
}

function normalizeBillingStatus(status: unknown) {
    const value = String(status ?? "").trim().toLowerCase();
    if (value === "paid") return "paid";
    if (value === "past_due") return "past_due";
    if (value === "pending") return "pending";
    return "active";
}

function getBillingStatusLabel(status: unknown) {
    const value = normalizeBillingStatus(status);
    if (value === "paid") return "Pago";
    if (value === "past_due") return "Em atraso";
    if (value === "pending") return "Pendente";
    return "Ativo";
}

function getBillingStatusShort(status: unknown) {
    const value = normalizeBillingStatus(status);
    if (value === "paid") return "Pago";
    if (value === "past_due") return "Atraso";
    if (value === "pending") return "Pendente";
    return "Ativo";
}

function getBillingStatusColor(status: unknown) {
    const value = normalizeBillingStatus(status);
    if (value === "paid") return "#22c55e";
    if (value === "past_due") return "#ef4444";
    if (value === "pending") return "#f59e0b";
    return "#3b82f6";
}

function getUsageTone(percent: number | null): "success" | "warning" | "danger" {
    if (percent == null) return "success";
    if (percent >= 100) return "danger";
    if (percent >= 80) return "warning";
    return "success";
}

function normalizeLimit(value: unknown) {
    const parsed = Number(value ?? 0);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return Math.floor(parsed);
}

function getPlanName(siteConfigJson: any, adminBilling: any) {
    const explicit =
        String(siteConfigJson?.planName ?? "").trim() ||
        String(adminBilling?.planName ?? "").trim();

    if (explicit) return explicit;

    const teamLimit = normalizeLimit(siteConfigJson?.adminSubscriptionConfig?.limits?.teamMembers);
    const servicesLimit = normalizeLimit(siteConfigJson?.adminSubscriptionConfig?.limits?.services);
    const enabledModules = Object.values(
        siteConfigJson?.adminSubscriptionConfig?.modules ?? {}
    ).filter(Boolean).length;

    if ((teamLimit ?? 0) >= 10 || (servicesLimit ?? 0) >= 20 || enabledModules >= 8) {
        return "Plano Premium";
    }

    if ((teamLimit ?? 0) >= 5 || (servicesLimit ?? 0) >= 10 || enabledModules >= 3) {
        return "Plano Pro";
    }

    return "Plano Essencial";
}

function getNextDueDateText(dueDay: number) {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();

    const thisMonthLastDay = new Date(year, month + 1, 0).getDate();
    const safeDayThisMonth = Math.min(dueDay, thisMonthLastDay);

    let dueDate = new Date(year, month, safeDayThisMonth);

    if (dueDate < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
        const nextMonthLastDay = new Date(year, month + 2, 0).getDate();
        const safeDayNextMonth = Math.min(dueDay, nextMonthLastDay);
        dueDate = new Date(year, month + 1, safeDayNextMonth);
    }

    return dueDate.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function primaryButtonStyle(): React.CSSProperties {
    return {
        minHeight: 52,
        padding: "0 18px",
        borderRadius: 16,
        border: "1px solid rgba(74,255,186,0.28)",
        background: "linear-gradient(180deg, #39e8a9 0%, #2fdc9f 100%)",
        color: "#07261c",
        fontWeight: 900,
        fontSize: 14,
        cursor: "pointer",
        boxShadow: "0 14px 28px rgba(57,232,169,0.18)",
    };
}

function secondaryButtonStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        minHeight: 50,
        padding: "0 16px",
        borderRadius: 14,
        border: `1px solid ${t.cardBorder}`,
        background: t.inputBg,
        color: t.inputText,
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function getThemeTokens(theme: ThemeMode) {
    if (theme === "light") {
        return {
            cardBorder: "rgba(15,23,42,0.08)",
            cardBg: "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
            cardShadow: "0 18px 42px rgba(15,23,42,0.08)",
            title: "#0f172a",
            text: "#475569",
            eyebrow: "#64748b",
            miniBg: "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
            softBox: "rgba(255,255,255,0.72)",
            inputBg: "#ffffff",
            inputText: "#0f172a",
            inputBorder: "rgba(15,23,42,0.10)",
            feedbackBg: "rgba(59,130,246,0.08)",
            feedbackBorder: "rgba(59,130,246,0.18)",
            feedbackText: "#1d4ed8",
            progressTrack: "rgba(15,23,42,0.08)",
            divider: "rgba(15,23,42,0.08)",
        };
    }

    return {
        cardBorder: "rgba(255,255,255,0.08)",
        cardBg: "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
        cardShadow: "0 20px 46px rgba(0,0,0,0.16)",
        title: "#ffffff",
        text: "#b7c3da",
        eyebrow: "#93a3bf",
        miniBg: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
        softBox: "rgba(255,255,255,0.03)",
        inputBg: "rgba(255,255,255,0.04)",
        inputText: "#ffffff",
        inputBorder: "rgba(255,255,255,0.10)",
        feedbackBg: "rgba(59,130,246,0.12)",
        feedbackBorder: "rgba(59,130,246,0.20)",
        feedbackText: "#bfdbfe",
        progressTrack: "rgba(255,255,255,0.08)",
        divider: "rgba(255,255,255,0.08)",
    };
}