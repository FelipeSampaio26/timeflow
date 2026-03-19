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

type ModuleCategoryKey =
    | "inicio"
    | "indicadores"
    | "assinaturas"
    | "produtos"
    | "relatorios"
    | "crm"
    | "configuracoes";

type ModuleItem = {
    key: string;
    label: string;
    description: string;
};

type ModuleCategory = {
    key: ModuleCategoryKey;
    label: string;
    items: ModuleItem[];
};

type FeatureState = {
    limits: {
        teamMembers: number;
        services: number;
    };
    modules: Record<string, boolean>;
    whatsapp: {
        monthlyLimit: number;
    };
};

type BillingPlanName =
    | "Time Standard"
    | "Time Pro"
    | "Time Black"
    | "Time Ultra";

type BillingState = {
    planName: BillingPlanName;
    recurringValue: string;
    dueDay: number;
    status: "active" | "pending" | "past_due";
};

type MpAdminStatus = {
    ok?: boolean;
    connected?: boolean;
    scopeType?: string;
    scopeKey?: string;
    userId?: string | null;
    publicKey?: string | null;
    expiresAt?: number | null;
    expired?: boolean | null;
    error?: string;
};

const PLAN_OPTIONS: BillingPlanName[] = [
    "Time Standard",
    "Time Pro",
    "Time Black",
    "Time Ultra",
];

const OPTIONAL_MODULES: ModuleCategory[] = [
    {
        key: "inicio",
        label: "Início",
        items: [
            {
                key: "inicio.clientes",
                label: "Clientes",
                description: "Libera a subaba Clientes dentro do painel do estabelecimento.",
            },
        ],
    },
    {
        key: "indicadores",
        label: "Indicadores",
        items: [
            {
                key: "indicadores.metasEquipe",
                label: "Metas da Equipe",
                description: "Exibe metas internas e acompanhamento da equipe.",
            },
        ],
    },
    {
        key: "assinaturas",
        label: "Assinaturas",
        items: [
            {
                key: "assinaturas.assinantes",
                label: "Assinantes",
                description: "Lista de assinantes do cliente.",
            },
            {
                key: "assinaturas.cadastrarPlano",
                label: "Cadastrar Plano",
                description: "Cadastro e edição de planos do estabelecimento.",
            },
            {
                key: "assinaturas.lancamentosPrevistos",
                label: "Lançamentos Previstos",
                description: "Visualização de receitas previstas.",
            },
            {
                key: "assinaturas.chargeback",
                label: "Chargeback",
                description: "Controle de chargebacks e disputas.",
            },
        ],
    },
    {
        key: "produtos",
        label: "Produtos",
        items: [
            {
                key: "produtos.vendas",
                label: "Vendas",
                description: "Tela de vendas presenciais e lançamentos.",
            },
            {
                key: "produtos.meusProdutos",
                label: "Meus Produtos",
                description: "Lista de produtos cadastrados.",
            },
            {
                key: "produtos.cadastrarProdutos",
                label: "Cadastrar Produtos",
                description: "Cadastro e edição de produtos.",
            },
            {
                key: "produtos.vendasArquivadas",
                label: "Vendas Arquivadas",
                description: "Consulta de vendas já arquivadas.",
            },
        ],
    },
    {
        key: "relatorios",
        label: "Relatórios",
        items: [
            {
                key: "relatorios.comissoes",
                label: "Comissões",
                description: "Relatório de comissões da equipe.",
            },
            {
                key: "relatorios.estoque",
                label: "Estoque",
                description: "Movimentações e posição de estoque.",
            },
            {
                key: "relatorios.produtosMaisVendidos",
                label: "Produtos Mais Vendidos",
                description: "Ranking de desempenho dos produtos.",
            },
        ],
    },
    {
        key: "crm",
        label: "CRM",
        items: [
            {
                key: "crm.whatsapp",
                label: "Whatsapp",
                description: "Habilita o módulo de CRM via WhatsApp.",
            },
        ],
    },
    {
        key: "configuracoes",
        label: "Configurações",
        items: [
            {
                key: "configuracoes.ajusteComissoes",
                label: "Ajuste de Comissões",
                description: "Configuração das regras de comissão do estabelecimento.",
            },
        ],
    },
];

const panel = "rgba(255,255,255,0.03)";
const panelSoft = "rgba(255,255,255,0.022)";
const stroke = "rgba(255,255,255,0.07)";
const muted = "rgba(226,232,240,0.68)";

function buildDefaultOptionalModules(enabled: boolean) {
    const map: Record<string, boolean> = {};
    for (const category of OPTIONAL_MODULES) {
        for (const item of category.items) {
            map[item.key] = enabled;
        }
    }
    return map;
}

const DEFAULT_FEATURES: FeatureState = {
    limits: {
        teamMembers: 3,
        services: 10,
    },
    modules: buildDefaultOptionalModules(false),
    whatsapp: {
        monthlyLimit: 500,
    },
};

const DEFAULT_BILLING: BillingState = {
    planName: "Time Standard",
    recurringValue: "0",
    dueDay: 5,
    status: "active",
};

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

function getTenantRecurring(siteConfigJson: any) {
    const billing = siteConfigJson?.adminBilling ?? {};
    const recurring = Number(String(billing?.recurringValue ?? 0).replace(",", "."));
    return Number.isFinite(recurring) ? recurring : 0;
}

function normalizeFeatureState(siteConfigJson: any): FeatureState {
    const raw =
        siteConfigJson?.adminSubscriptionConfig ??
        siteConfigJson?.subscriptionConfig ??
        siteConfigJson?.panelAccessConfig ??
        {};

    const teamMembers = Number(
        raw?.limits?.teamMembers ??
        raw?.maxTeamMembers ??
        DEFAULT_FEATURES.limits.teamMembers
    );

    const services = Number(
        raw?.limits?.services ??
        raw?.maxServices ??
        DEFAULT_FEATURES.limits.services
    );

    const monthlyLimit = Number(
        raw?.whatsapp?.monthlyLimit ??
        DEFAULT_FEATURES.whatsapp.monthlyLimit
    );

    const modules = {
        ...buildDefaultOptionalModules(false),
        ...(raw?.modules && typeof raw.modules === "object" ? raw.modules : {}),
    };

    return {
        limits: {
            teamMembers:
                Number.isFinite(teamMembers) && teamMembers > 0
                    ? teamMembers
                    : DEFAULT_FEATURES.limits.teamMembers,
            services:
                Number.isFinite(services) && services > 0
                    ? services
                    : DEFAULT_FEATURES.limits.services,
        },
        modules,
        whatsapp: {
            monthlyLimit:
                Number.isFinite(monthlyLimit) && monthlyLimit >= 0
                    ? Math.floor(monthlyLimit)
                    : DEFAULT_FEATURES.whatsapp.monthlyLimit,
        },
    };
}

function normalizeBillingState(siteConfigJson: any): BillingState {
    const raw = siteConfigJson?.adminBilling ?? {};

    const planNameRaw = String(raw?.planName ?? "").trim() as BillingPlanName;
    const recurringValueRaw = String(raw?.recurringValue ?? "0").replace(",", ".").trim();
    const dueDayRaw = Number(raw?.dueDay ?? DEFAULT_BILLING.dueDay);
    const statusRaw = String(raw?.status ?? DEFAULT_BILLING.status).trim().toLowerCase();

    const planName = PLAN_OPTIONS.includes(planNameRaw)
        ? planNameRaw
        : DEFAULT_BILLING.planName;

    const recurringValue = Number(recurringValueRaw);
    const dueDay =
        Number.isFinite(dueDayRaw) && dueDayRaw >= 1 && dueDayRaw <= 31
            ? Math.floor(dueDayRaw)
            : DEFAULT_BILLING.dueDay;

    const status =
        statusRaw === "pending" || statusRaw === "past_due" || statusRaw === "active"
            ? statusRaw
            : DEFAULT_BILLING.status;

    return {
        planName,
        recurringValue: Number.isFinite(recurringValue)
            ? String(recurringValue).replace(".", ",")
            : DEFAULT_BILLING.recurringValue,
        dueDay,
        status,
    };
}

function buildInitialExpanded() {
    const result: Record<string, boolean> = {};
    for (const category of OPTIONAL_MODULES) {
        result[category.key] = true;
    }
    return result;
}

export default function AdminAssinaturaPage() {
    const ADMIN_KEY = process.env.NEXT_PUBLIC_ADMIN_KEY_FOR_DEV || "";

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [tenants, setTenants] = useState<TenantRow[]>([]);
    const [search, setSearch] = useState("");
    const [selectedTenantId, setSelectedTenantId] = useState<string>("");
    const [featuresByTenant, setFeaturesByTenant] = useState<Record<string, FeatureState>>({});
    const [billingByTenant, setBillingByTenant] = useState<Record<string, BillingState>>({});
    const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});
    const [savingFake, setSavingFake] = useState(false);
    const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(
        buildInitialExpanded()
    );

    const [saveError, setSaveError] = useState("");
    const [saveSuccess, setSaveSuccess] = useState("");

    const [mpAdminStatus, setMpAdminStatus] = useState<MpAdminStatus | null>(null);
    const [mpAdminLoading, setMpAdminLoading] = useState(true);
    const [mpAdminError, setMpAdminError] = useState("");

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

                if (!res.ok) {
                    throw new Error(data?.error ?? "Falha ao carregar clientes.");
                }

                const allTenants = Array.isArray(data?.tenants) ? data.tenants : [];
                const activeTenants = allTenants.filter((tenant) =>
                    isActiveFromSite(tenant?.siteConfigJson ?? {})
                );

                const mappedFeatures: Record<string, FeatureState> = {};
                const mappedBilling: Record<string, BillingState> = {};

                for (const tenant of activeTenants) {
                    mappedFeatures[tenant.id] = normalizeFeatureState(tenant?.siteConfigJson ?? {});
                    mappedBilling[tenant.id] = normalizeBillingState(tenant?.siteConfigJson ?? {});
                }

                if (!alive) return;

                setTenants(activeTenants);
                setFeaturesByTenant(mappedFeatures);
                setBillingByTenant(mappedBilling);

                if (activeTenants.length > 0) {
                    setSelectedTenantId((prev) => {
                        if (prev && activeTenants.some((t) => t.id === prev)) return prev;
                        return activeTenants[0].id;
                    });
                } else {
                    setSelectedTenantId("");
                }
            } catch (e: any) {
                if (!alive) return;
                setError(e?.message ?? "Erro ao carregar assinatura.");
                setTenants([]);
                setFeaturesByTenant({});
                setBillingByTenant({});
                setSelectedTenantId("");
            } finally {
                if (alive) setLoading(false);
            }
        }

        load();

        return () => {
            alive = false;
        };
    }, [ADMIN_KEY]);

    useEffect(() => {
        let alive = true;

        async function loadMpAdminStatus() {
            setMpAdminLoading(true);
            setMpAdminError("");

            try {
                const res = await fetch("/api/mercadopago/status?mode=admin", {
                    cache: "no-store",
                });

                const data = (await res.json().catch(() => ({}))) as MpAdminStatus;

                if (!res.ok) {
                    throw new Error(data?.error ?? "Falha ao consultar Mercado Pago.");
                }

                if (!alive) return;
                setMpAdminStatus(data);
            } catch (e: any) {
                if (!alive) return;
                setMpAdminError(e?.message ?? "Erro ao consultar status do Mercado Pago.");
                setMpAdminStatus(null);
            } finally {
                if (alive) setMpAdminLoading(false);
            }
        }

        loadMpAdminStatus();

        return () => {
            alive = false;
        };
    }, []);

    const filteredTenants = useMemo(() => {
        const term = search.trim().toLowerCase();

        const base = [...tenants].sort((a, b) => {
            const aRecurring = getTenantRecurring(a.siteConfigJson);
            const bRecurring = getTenantRecurring(b.siteConfigJson);
            return bRecurring - aRecurring;
        });

        if (!term) return base;

        return base.filter((tenant) => {
            const name = String(tenant.name || "").toLowerCase();
            const slug = String(tenant.slug || "").toLowerCase();
            const segment = String(tenant.siteConfigJson?.segmento || "").toLowerCase();
            return name.includes(term) || slug.includes(term) || segment.includes(term);
        });
    }, [tenants, search]);

    useEffect(() => {
        if (!filteredTenants.length) {
            setSelectedTenantId("");
            return;
        }

        if (
            !selectedTenantId ||
            !filteredTenants.some((tenant) => tenant.id === selectedTenantId)
        ) {
            setSelectedTenantId(filteredTenants[0].id);
        }
    }, [filteredTenants, selectedTenantId]);

    const selectedTenant = useMemo(() => {
        return filteredTenants.find((tenant) => tenant.id === selectedTenantId) ?? null;
    }, [filteredTenants, selectedTenantId]);

    const selectedFeatures = selectedTenant
        ? featuresByTenant[selectedTenant.id] ?? DEFAULT_FEATURES
        : DEFAULT_FEATURES;

    const selectedBilling = selectedTenant
        ? billingByTenant[selectedTenant.id] ?? DEFAULT_BILLING
        : DEFAULT_BILLING;

    const totalActive = tenants.length;

    const activeMrr = useMemo(() => {
        return tenants.reduce(
            (sum, tenant) => sum + getTenantRecurring(tenant.siteConfigJson),
            0
        );
    }, [tenants]);

    const totalOptionalModules = useMemo(() => {
        return OPTIONAL_MODULES.reduce(
            (acc, category) => acc + category.items.length,
            0
        );
    }, []);

    const enabledOptionalModules = useMemo(() => {
        if (!selectedTenant) return 0;
        const cfg = featuresByTenant[selectedTenant.id] ?? DEFAULT_FEATURES;
        return Object.values(cfg.modules).filter(Boolean).length;
    }, [featuresByTenant, selectedTenant]);

    function markDirty() {
        if (!selectedTenant) return;
        setDirtyMap((prev) => ({ ...prev, [selectedTenant.id]: true }));
    }

    function updateLimits(field: "teamMembers" | "services", value: number) {
        if (!selectedTenant) return;

        const safeValue = Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;

        setFeaturesByTenant((prev) => ({
            ...prev,
            [selectedTenant.id]: {
                ...(prev[selectedTenant.id] ?? DEFAULT_FEATURES),
                limits: {
                    ...(prev[selectedTenant.id]?.limits ?? DEFAULT_FEATURES.limits),
                    [field]: safeValue,
                },
                modules: {
                    ...(prev[selectedTenant.id]?.modules ?? DEFAULT_FEATURES.modules),
                },
            },
        }));

        markDirty();
    }

    function updateWhatsappLimit(value: number) {
        if (!selectedTenant) return;

        const safeValue = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

        setFeaturesByTenant((prev) => ({
            ...prev,
            [selectedTenant.id]: {
                ...(prev[selectedTenant.id] ?? DEFAULT_FEATURES),
                limits: {
                    ...(prev[selectedTenant.id]?.limits ?? DEFAULT_FEATURES.limits),
                },
                modules: {
                    ...(prev[selectedTenant.id]?.modules ?? DEFAULT_FEATURES.modules),
                },
                whatsapp: {
                    monthlyLimit: safeValue,
                },
            },
        }));

        markDirty();
    }

    function updateBillingField<K extends keyof BillingState>(
        field: K,
        value: BillingState[K]
    ) {
        if (!selectedTenant) return;

        setBillingByTenant((prev) => ({
            ...prev,
            [selectedTenant.id]: {
                ...(prev[selectedTenant.id] ?? DEFAULT_BILLING),
                [field]: value,
            },
        }));

        markDirty();
    }

    function toggleModule(moduleKey: string) {
        if (!selectedTenant) return;

        setFeaturesByTenant((prev) => {
            const current = prev[selectedTenant.id] ?? DEFAULT_FEATURES;
            return {
                ...prev,
                [selectedTenant.id]: {
                    limits: { ...current.limits },
                    modules: {
                        ...current.modules,
                        [moduleKey]: !current.modules[moduleKey],
                    },
                    whatsapp: { ...current.whatsapp },
                },
            };
        });

        markDirty();
    }

    function enableAllOptional() {
        if (!selectedTenant) return;

        setFeaturesByTenant((prev) => {
            const current = prev[selectedTenant.id] ?? DEFAULT_FEATURES;
            const nextModules = { ...current.modules };
            for (const key of Object.keys(nextModules)) nextModules[key] = true;

            return {
                ...prev,
                [selectedTenant.id]: {
                    limits: { ...current.limits },
                    modules: nextModules,
                    whatsapp: { ...current.whatsapp },
                },
            };
        });

        markDirty();
    }

    function disableAllOptional() {
        if (!selectedTenant) return;

        setFeaturesByTenant((prev) => {
            const current = prev[selectedTenant.id] ?? DEFAULT_FEATURES;
            const nextModules = { ...current.modules };
            for (const key of Object.keys(nextModules)) nextModules[key] = false;

            return {
                ...prev,
                [selectedTenant.id]: {
                    limits: { ...current.limits },
                    modules: nextModules,
                    whatsapp: { ...current.whatsapp },
                },
            };
        });

        markDirty();
    }

    function toggleCategory(categoryKey: string) {
        setExpandedCategories((prev) => ({
            ...prev,
            [categoryKey]: !prev[categoryKey],
        }));
    }

    function setCategoryModules(category: ModuleCategory, enabled: boolean) {
        if (!selectedTenant) return;

        setFeaturesByTenant((prev) => {
            const current = prev[selectedTenant.id] ?? DEFAULT_FEATURES;
            const nextModules = { ...current.modules };

            for (const item of category.items) {
                nextModules[item.key] = enabled;
            }

            return {
                ...prev,
                [selectedTenant.id]: {
                    limits: { ...current.limits },
                    modules: nextModules,
                    whatsapp: { ...current.whatsapp },
                },
            };
        });

        markDirty();
    }

    function resetSelectedConfig() {
        if (!selectedTenant) return;

        setFeaturesByTenant((prev) => ({
            ...prev,
            [selectedTenant.id]: normalizeFeatureState(selectedTenant.siteConfigJson ?? {}),
        }));

        setBillingByTenant((prev) => ({
            ...prev,
            [selectedTenant.id]: normalizeBillingState(selectedTenant.siteConfigJson ?? {}),
        }));

        setDirtyMap((prev) => ({ ...prev, [selectedTenant.id]: false }));
        setSaveError("");
        setSaveSuccess("");
    }

    async function saveSelectedConfig() {
        if (!selectedTenant) return;

        setSavingFake(true);
        setSaveError("");
        setSaveSuccess("");

        try {
            const currentTenant = selectedTenant;
            const currentFeatures = featuresByTenant[currentTenant.id] ?? DEFAULT_FEATURES;
            const currentBilling = billingByTenant[currentTenant.id] ?? DEFAULT_BILLING;
            const currentSiteConfig = currentTenant.siteConfigJson ?? {};

            const recurringValueNumber = Number(
                String(currentBilling.recurringValue ?? "0").replace(",", ".")
            );

            const nextSiteConfig = {
                ...currentSiteConfig,
                adminSubscriptionConfig: {
                    limits: {
                        teamMembers: currentFeatures.limits.teamMembers,
                        services: currentFeatures.limits.services,
                    },
                    modules: {
                        ...currentFeatures.modules,
                    },
                    whatsapp: {
                        monthlyLimit: currentFeatures.whatsapp.monthlyLimit,
                    },
                },
                adminBilling: {
                    ...(currentSiteConfig?.adminBilling ?? {}),
                    planName: currentBilling.planName,
                    recurringValue: Number.isFinite(recurringValueNumber)
                        ? recurringValueNumber
                        : 0,
                    dueDay: currentBilling.dueDay,
                    status: currentBilling.status,
                    subscriptionOwner: "timeflow",
                    subscriptionGateway: "mercado_pago",
                },
            };

            const res = await fetch(
                `/api/admin/tenants/${encodeURIComponent(currentTenant.slug)}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        ...(ADMIN_KEY ? { "x-admin-key": ADMIN_KEY } : {}),
                    },
                    body: JSON.stringify({
                        name: currentTenant.name,
                        slug: currentTenant.slug,
                        businessType: currentTenant.businessType,
                        siteConfigJson: nextSiteConfig,
                    }),
                }
            );

            const data = await res.json().catch(() => ({}));

            if (!res.ok || data?.ok !== true) {
                throw new Error(data?.error ?? "Falha ao salvar configuração.");
            }

            const updatedTenant = data?.tenant;
            if (!updatedTenant) {
                throw new Error("Resposta inválida ao salvar.");
            }

            setTenants((prev) =>
                prev.map((tenant) =>
                    tenant.id === currentTenant.id
                        ? {
                            ...tenant,
                            ...updatedTenant,
                        }
                        : tenant
                )
            );

            setFeaturesByTenant((prev) => ({
                ...prev,
                [currentTenant.id]: normalizeFeatureState(updatedTenant.siteConfigJson ?? {}),
            }));

            setBillingByTenant((prev) => ({
                ...prev,
                [currentTenant.id]: normalizeBillingState(updatedTenant.siteConfigJson ?? {}),
            }));

            setDirtyMap((prev) => ({
                ...prev,
                [currentTenant.id]: false,
            }));

            setSaveSuccess("Configuração salva com sucesso.");
        } catch (e: any) {
            setSaveError(e?.message ?? "Erro ao salvar configuração.");
        } finally {
            setSavingFake(false);
        }
    }

    function connectAdminMercadoPago() {
        window.location.href = "/api/mercadopago/connect?mode=admin";
    }

    function formatMpExpiry(ts?: number | null) {
        if (!ts || !Number.isFinite(ts)) return "—";
        try {
            return new Date(ts).toLocaleString("pt-BR");
        } catch {
            return "—";
        }
    }

    return (
        <div style={page}>
            <div aria-hidden style={bgGlow} />

            <section style={hero}>
                <div>
                    <div style={eyebrow}>Gestão de assinatura</div>
                    <h2 style={heroTitle}>Benefícios por cliente</h2>
                    <p style={heroDesc}>
                        Controle limites, módulos opcionais, cobrança recorrente e a conexão da conta TimeFlow com o Mercado Pago.
                    </p>
                </div>

                <div style={heroStats} className="signature-hero-stats">
                    <MiniStat label="Ativos" value={loading ? "—" : String(totalActive)} />
                    <MiniStat
                        label="MRR ativo"
                        value={loading ? "—" : `R$ ${moneyBR(activeMrr)}`}
                        active
                    />
                    <MiniStat label="Extras possíveis" value={String(totalOptionalModules)} />
                    <MiniStat
                        label="Extras do selecionado"
                        value={String(enabledOptionalModules)}
                    />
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
            </section>

            <section style={contentGrid} className="signature-grid">
                <aside style={sidebarCol}>
                    <div style={panelCard}>
                        <div style={sidebarHeader}>
                            <div>
                                <div style={sectionEyebrow}>Clientes ativos</div>
                                <div style={sectionTitle}>Selecionar cliente</div>
                            </div>
                        </div>

                        <div style={searchWrap}>
                            <span style={searchIcon}>⌕</span>
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar nome, slug ou segmento..."
                                style={searchInput}
                            />
                        </div>

                        {loading ? (
                            <div style={emptyText}>Carregando clientes ativos…</div>
                        ) : filteredTenants.length === 0 ? (
                            <div style={emptyText}>Nenhum cliente ativo encontrado.</div>
                        ) : (
                            <div style={clientList}>
                                {filteredTenants.map((tenant) => {
                                    const site = tenant.siteConfigJson ?? {};
                                    const recurring = getTenantRecurring(site);
                                    const cfg = featuresByTenant[tenant.id] ?? DEFAULT_FEATURES;
                                    const extras = Object.values(cfg.modules).filter(Boolean).length;
                                    const active = selectedTenantId === tenant.id;

                                    return (
                                        <button
                                            key={tenant.id}
                                            type="button"
                                            onClick={() => setSelectedTenantId(tenant.id)}
                                            style={clientItem(active)}
                                            className="tf-btn tf-press"
                                        >
                                            <div style={{ minWidth: 0 }}>
                                                <div style={clientName}>{tenant.name || "Sem nome"}</div>
                                                <div style={clientSub}>{tenant.slug || "—"}</div>
                                                <div style={clientMeta}>
                                                    <span style={metaPill}>
                                                        {segmentLabel(site?.segmento)}
                                                    </span>
                                                    <span style={metaPill}>
                                                        Equipe {cfg.limits.teamMembers}
                                                    </span>
                                                    <span style={metaPill}>
                                                        Serviços {cfg.limits.services}
                                                    </span>
                                                    <span style={metaPill}>Extras {extras}</span>
                                                </div>
                                            </div>

                                            <div style={clientPriceWrap}>
                                                <div style={clientPrice}>R$ {moneyBR(recurring)}</div>
                                                <div style={clientPriceSub}>recorrência</div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </aside>

                <div style={editorCol}>
                    <div style={panelCard}>
                        <div style={sectionEyebrow}>Conta TimeFlow</div>
                        <div style={sectionTitle}>Mercado Pago da plataforma</div>
                        <div style={sectionDesc}>
                            Conecte aqui a conta da TimeFlow que vai receber as assinaturas recorrentes dos clientes.
                        </div>

                        <div style={mpGrid} className="signature-mp-grid">
                            <div style={mpCard}>
                                <div style={fieldLabel}>Status da conexão</div>
                                <div style={{ marginTop: 8 }}>
                                    {mpAdminLoading ? (
                                        <span style={statusBadgeMp("neutral")}>Consultando…</span>
                                    ) : mpAdminStatus?.connected ? (
                                        <span style={statusBadgeMp("connected")}>Conectado</span>
                                    ) : (
                                        <span style={statusBadgeMp("disconnected")}>Não conectado</span>
                                    )}
                                </div>
                                <div style={fieldHint}>
                                    {mpAdminError
                                        ? mpAdminError
                                        : mpAdminStatus?.connected
                                            ? "A conta principal da TimeFlow está pronta para receber recorrências."
                                            : "Conecte sua conta Mercado Pago para ativar a cobrança recorrente."}
                                </div>
                            </div>

                            <div style={mpCard}>
                                <div style={fieldLabel}>Usuário Mercado Pago</div>
                                <div style={mpInfoValue}>
                                    {mpAdminLoading
                                        ? "—"
                                        : mpAdminStatus?.userId || "Não identificado"}
                                </div>
                                <div style={fieldHint}>
                                    Expiração do token: {formatMpExpiry(mpAdminStatus?.expiresAt)}
                                </div>
                            </div>
                        </div>

                        <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <button
                                type="button"
                                onClick={connectAdminMercadoPago}
                                style={secondaryGreenBtn}
                                className="tf-btn tf-press"
                            >
                                {mpAdminStatus?.connected
                                    ? "Reconectar Mercado Pago"
                                    : "Conectar Mercado Pago"}
                            </button>

                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                                style={secondaryBtn}
                                className="tf-btn tf-press"
                            >
                                Atualizar status
                            </button>
                        </div>
                    </div>

                    {!selectedTenant ? (
                        <div style={panelCard}>
                            <div style={sectionEyebrow}>Configuração</div>
                            <div style={sectionTitle}>Selecione um cliente</div>
                            <div style={emptyBox}>
                                Escolha um cliente ativo ao lado para editar limites, módulos opcionais e cobrança recorrente.
                            </div>
                        </div>
                    ) : (
                        <>
                            <div style={panelCard}>
                                <div style={editorHeader}>
                                    <div>
                                        <div style={sectionEyebrow}>Cliente selecionado</div>
                                        <div style={editorTitleRow}>
                                            <h3 style={editorTitle}>{selectedTenant.name || "Sem nome"}</h3>
                                            <span style={segmentBadge}>
                                                {segmentLabel(selectedTenant.siteConfigJson?.segmento)}
                                            </span>
                                        </div>
                                        <div style={editorSub}>
                                            slug: <b style={{ color: "white" }}>{selectedTenant.slug || "—"}</b>
                                        </div>
                                    </div>

                                    <span
                                        style={statusBadge(
                                            dirtyMap[selectedTenant.id] ? "dirty" : "clean"
                                        )}
                                    >
                                        {dirtyMap[selectedTenant.id]
                                            ? "Alterações pendentes"
                                            : "Tudo salvo"}
                                    </span>
                                </div>

                                <div style={statsCompactGrid} className="signature-compact-grid">
                                    <InfoMiniCard
                                        label="Equipe máxima"
                                        value={String(selectedFeatures.limits.teamMembers)}
                                    />
                                    <InfoMiniCard
                                        label="Serviços máximos"
                                        value={String(selectedFeatures.limits.services)}
                                    />
                                    <InfoMiniCard
                                        label="Extras ativos"
                                        value={String(enabledOptionalModules)}
                                    />
                                </div>

                                <div style={limitsGrid} className="signature-limits-grid">
                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Limite de equipe</label>
                                        <input
                                            type="number"
                                            min={1}
                                            step={1}
                                            value={selectedFeatures.limits.teamMembers}
                                            onChange={(e) =>
                                                updateLimits("teamMembers", Number(e.target.value))
                                            }
                                            style={fieldInput}
                                        />
                                        <div style={fieldHint}>
                                            Quantas pessoas podem ser cadastradas em{" "}
                                            <b style={{ color: "white" }}>Equipe</b>.
                                        </div>
                                    </div>

                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Limite de serviços</label>
                                        <input
                                            type="number"
                                            min={1}
                                            step={1}
                                            value={selectedFeatures.limits.services}
                                            onChange={(e) =>
                                                updateLimits("services", Number(e.target.value))
                                            }
                                            style={fieldInput}
                                        />
                                        <div style={fieldHint}>
                                            Quantos itens podem ser cadastrados em{" "}
                                            <b style={{ color: "white" }}>Serviços</b>.
                                        </div>
                                    </div>
                                </div>

                                {selectedFeatures.modules["crm.whatsapp"] ? (
                                    <div style={{ marginTop: 16 }}>
                                        <div style={fieldCard}>
                                            <label style={fieldLabel}>Limite mensal de mensagens WhatsApp</label>
                                            <input
                                                type="number"
                                                min={0}
                                                step={1}
                                                value={selectedFeatures.whatsapp.monthlyLimit}
                                                onChange={(e) => updateWhatsappLimit(Number(e.target.value))}
                                                style={fieldInput}
                                            />
                                            <div style={fieldHint}>
                                                Quantidade máxima de mensagens permitidas no ciclo mensal deste cliente.
                                            </div>
                                        </div>
                                    </div>
                                ) : null}

                                <div style={billingGrid} className="signature-billing-grid">
                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Plano</label>
                                        <select
                                            value={selectedBilling.planName}
                                            onChange={(e) =>
                                                updateBillingField(
                                                    "planName",
                                                    e.target.value as BillingPlanName
                                                )
                                            }
                                            style={fieldInput}
                                        >
                                            {PLAN_OPTIONS.map((plan) => (
                                                <option key={plan} value={plan}>
                                                    {plan}
                                                </option>
                                            ))}
                                        </select>
                                        <div style={fieldHint}>
                                            Nome comercial exibido na assinatura do cliente.
                                        </div>
                                    </div>

                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Valor da recorrência (R$)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={String(selectedBilling.recurringValue).replace(",", ".")}
                                            onChange={(e) =>
                                                updateBillingField("recurringValue", e.target.value)
                                            }
                                            style={fieldInput}
                                        />
                                        <div style={fieldHint}>
                                            Valor mensal que será cobrado do cliente.
                                        </div>
                                    </div>

                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Dia do vencimento</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={31}
                                            step={1}
                                            value={selectedBilling.dueDay}
                                            onChange={(e) =>
                                                updateBillingField(
                                                    "dueDay",
                                                    Number(e.target.value) || 1
                                                )
                                            }
                                            style={fieldInput}
                                        />
                                        <div style={fieldHint}>
                                            Dia do mês usado como referência de cobrança.
                                        </div>
                                    </div>

                                    <div style={fieldCard}>
                                        <label style={fieldLabel}>Status da cobrança</label>
                                        <select
                                            value={selectedBilling.status}
                                            onChange={(e) =>
                                                updateBillingField(
                                                    "status",
                                                    e.target.value as BillingState["status"]
                                                )
                                            }
                                            style={fieldInput}
                                        >
                                            <option value="active">Ativo</option>
                                            <option value="pending">Pendente</option>
                                            <option value="past_due">Em atraso</option>
                                        </select>
                                        <div style={fieldHint}>
                                            Estado atual da recorrência deste cliente.
                                        </div>
                                    </div>
                                </div>

                                <div style={defaultsBox}>
                                    <div style={defaultsTitle}>Módulos padrão sempre ativos</div>
                                    <div style={defaultsText}>
                                        Dashboard, Agenda, Histórico, Taxa de Ocupação, Frequência de clientes,
                                        Financeiro, Equipe, Serviços e Suporte.
                                    </div>
                                </div>

                                <div style={actionRow}>
                                    <button
                                        type="button"
                                        onClick={enableAllOptional}
                                        style={secondaryGreenBtn}
                                        className="tf-btn tf-press"
                                    >
                                        Liberar todos
                                    </button>

                                    <button
                                        type="button"
                                        onClick={disableAllOptional}
                                        style={secondaryBtn}
                                        className="tf-btn tf-press"
                                    >
                                        Desligar todos
                                    </button>

                                    <button
                                        type="button"
                                        onClick={resetSelectedConfig}
                                        style={secondaryBtn}
                                        className="tf-btn tf-press"
                                    >
                                        Restaurar
                                    </button>

                                    <button
                                        type="button"
                                        onClick={saveSelectedConfig}
                                        disabled={savingFake || !dirtyMap[selectedTenant.id]}
                                        style={primaryBtn(
                                            Boolean(dirtyMap[selectedTenant.id]) && !savingFake
                                        )}
                                        className="tf-btn tf-press"
                                    >
                                        {savingFake ? "Salvando..." : "Salvar configuração"}
                                    </button>

                                    {saveError ? <div style={saveErrorBox}>⚠ {saveError}</div> : null}
                                    {saveSuccess ? <div style={saveSuccessBox}>✓ {saveSuccess}</div> : null}
                                </div>
                            </div>

                            <div style={panelCard}>
                                <div style={sectionEyebrow}>Módulos opcionais</div>
                                <div style={sectionTitle}>Controle de acesso</div>
                                <div style={sectionDesc}>
                                    Ative apenas o que foi negociado para o cliente. Cada categoria pode ser aberta, fechada e gerenciada separadamente.
                                </div>

                                <div style={moduleCategories}>
                                    {OPTIONAL_MODULES.map((category) => {
                                        const activeCount = category.items.filter((item) =>
                                            Boolean(selectedFeatures.modules[item.key])
                                        ).length;
                                        const totalCount = category.items.length;
                                        const isExpanded = expandedCategories[category.key] ?? true;

                                        return (
                                            <div key={category.key} style={moduleCategoryCard}>
                                                <div style={moduleCategoryTopbar}>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleCategory(category.key)}
                                                        style={categoryToggleButton}
                                                        className="tf-btn tf-press"
                                                    >
                                                        <div style={{ minWidth: 0 }}>
                                                            <div style={moduleCategoryTitleRow}>
                                                                <span style={moduleCategoryTitle}>
                                                                    {category.label}
                                                                </span>
                                                                <span style={countBadge(activeCount > 0)}>
                                                                    {activeCount}/{totalCount} ativos
                                                                </span>
                                                            </div>
                                                            <div style={moduleCategorySub}>
                                                                Recursos opcionais desta seção.
                                                            </div>
                                                        </div>

                                                        <span style={chevron(isExpanded)}>
                                                            {isExpanded ? "−" : "+"}
                                                        </span>
                                                    </button>

                                                    <div style={categoryActions}>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setCategoryModules(category, true)
                                                            }
                                                            style={tinyGreenBtn}
                                                            className="tf-btn tf-press"
                                                        >
                                                            Ativar todos
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setCategoryModules(category, false)
                                                            }
                                                            style={tinyGhostBtn}
                                                            className="tf-btn tf-press"
                                                        >
                                                            Desativar
                                                        </button>
                                                    </div>
                                                </div>

                                                {isExpanded ? (
                                                    <div style={moduleRows}>
                                                        {category.items.map((item) => {
                                                            const checked = Boolean(
                                                                selectedFeatures.modules[item.key]
                                                            );

                                                            return (
                                                                <button
                                                                    key={item.key}
                                                                    type="button"
                                                                    onClick={() => toggleModule(item.key)}
                                                                    style={moduleToggleRow(checked)}
                                                                    className="tf-btn tf-press"
                                                                >
                                                                    <div style={{ minWidth: 0 }}>
                                                                        <div style={moduleName}>
                                                                            {item.label}
                                                                        </div>
                                                                        <div style={moduleDescription}>
                                                                            {item.description}
                                                                        </div>
                                                                    </div>

                                                                    <div style={switchTrack(checked)}>
                                                                        <div style={switchThumb(checked)} />
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                ) : null}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </section>

            <style jsx global>{`
                .tf-btn {
                    transition: transform 120ms ease, filter 120ms ease, border-color 160ms ease;
                    -webkit-tap-highlight-color: transparent;
                    user-select: none;
                }

                .tf-btn:hover {
                    filter: brightness(1.04);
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

                @media (max-width: 1200px) {
                    .signature-grid {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 980px) {
                    .signature-mp-grid {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 860px) {
                    .signature-hero-stats {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    }

                    .signature-compact-grid,
                    .signature-limits-grid,
                    .signature-billing-grid {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 560px) {
                    .signature-hero-stats {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

function MiniStat({
    label,
    value,
    active = false,
}: {
    label: string;
    value: string;
    active?: boolean;
}) {
    return (
        <div
            style={{
                ...miniStat,
                border: active ? "1px solid rgba(34,197,94,0.16)" : miniStat.border,
                background: active
                    ? "linear-gradient(180deg, rgba(34,197,94,0.06), rgba(255,255,255,0.02))"
                    : miniStat.background,
            }}
        >
            <div style={miniStatLabel}>{label}</div>
            <div style={miniStatValue}>{value}</div>
        </div>
    );
}

function InfoMiniCard({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div style={infoMiniCard}>
            <div style={infoMiniLabel}>{label}</div>
            <div style={infoMiniValue}>{value}</div>
        </div>
    );
}

function clientItem(active: boolean): React.CSSProperties {
    return {
        width: "100%",
        textAlign: "left",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        gap: 12,
        padding: "14px 14px",
        borderRadius: 16,
        background: active ? "rgba(34,197,94,0.08)" : panelSoft,
        border: active ? "1px solid rgba(34,197,94,0.18)" : "1px solid rgba(255,255,255,0.05)",
        color: "white",
        cursor: "pointer",
        alignItems: "center",
    };
}

function moduleToggleRow(active: boolean): React.CSSProperties {
    return {
        width: "100%",
        textAlign: "left",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        padding: "13px 14px",
        borderRadius: 14,
        border: active ? "1px solid rgba(34,197,94,0.16)" : "1px solid rgba(255,255,255,0.06)",
        background: active ? "rgba(34,197,94,0.055)" : "rgba(255,255,255,0.018)",
        color: "white",
        cursor: "pointer",
    };
}

function switchTrack(active: boolean): React.CSSProperties {
    return {
        width: 52,
        height: 30,
        borderRadius: 999,
        background: active ? "rgba(34,197,94,0.18)" : "rgba(255,255,255,0.08)",
        border: active ? "1px solid rgba(34,197,94,0.20)" : "1px solid rgba(255,255,255,0.08)",
        display: "flex",
        alignItems: "center",
        justifyContent: active ? "flex-end" : "flex-start",
        padding: 4,
        flex: "0 0 auto",
    };
}

function switchThumb(active: boolean): React.CSSProperties {
    return {
        width: 20,
        height: 20,
        borderRadius: 999,
        background: active ? "#22c55e" : "rgba(255,255,255,0.72)",
        boxShadow: active ? "0 0 14px rgba(34,197,94,0.22)" : "none",
    };
}

function statusBadge(kind: "dirty" | "clean"): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 32,
        padding: "0 12px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 900,
        whiteSpace: "nowrap",
        border:
            kind === "dirty"
                ? "1px solid rgba(34,197,94,0.22)"
                : "1px solid rgba(255,255,255,0.08)",
        background:
            kind === "dirty"
                ? "rgba(34,197,94,0.08)"
                : "rgba(255,255,255,0.04)",
        color: "white",
    };
}

function statusBadgeMp(kind: "connected" | "disconnected" | "neutral"): React.CSSProperties {
    if (kind === "connected") {
        return {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 30,
            padding: "0 12px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 900,
            border: "1px solid rgba(34,197,94,0.22)",
            background: "rgba(34,197,94,0.08)",
            color: "#bbf7d0",
        };
    }

    if (kind === "disconnected") {
        return {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 30,
            padding: "0 12px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 900,
            border: "1px solid rgba(248,113,113,0.22)",
            background: "rgba(248,113,113,0.08)",
            color: "#fca5a5",
        };
    }

    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 30,
        padding: "0 12px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 900,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        color: "white",
    };
}

function countBadge(active: boolean): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 24,
        padding: "0 10px",
        borderRadius: 999,
        fontSize: 11.5,
        fontWeight: 900,
        whiteSpace: "nowrap",
        border: active ? "1px solid rgba(34,197,94,0.18)" : "1px solid rgba(255,255,255,0.08)",
        background: active ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.04)",
        color: "white",
    };
}

function chevron(_expanded: boolean): React.CSSProperties {
    return {
        width: 30,
        height: 30,
        borderRadius: 10,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        color: "white",
        fontWeight: 1000,
        fontSize: 16,
        flex: "0 0 auto",
    };
}

function primaryBtn(enabled: boolean): React.CSSProperties {
    return {
        minHeight: 42,
        padding: "0 14px",
        borderRadius: 12,
        border: enabled ? "1px solid rgba(34,197,94,0.22)" : "1px solid rgba(255,255,255,0.08)",
        background: enabled
            ? "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))"
            : "rgba(255,255,255,0.04)",
        color: enabled ? "#042310" : "rgba(255,255,255,0.68)",
        fontWeight: 950,
        cursor: enabled ? "pointer" : "not-allowed",
        whiteSpace: "nowrap",
    };
}

const secondaryBtn: React.CSSProperties = {
    minHeight: 42,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const secondaryGreenBtn: React.CSSProperties = {
    minHeight: 42,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(34,197,94,0.18)",
    background: "rgba(34,197,94,0.08)",
    color: "#bbf7d0",
    fontWeight: 900,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const saveErrorBox: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 12,
    padding: "12px 14px",
    border: "1px solid rgba(248,113,113,0.22)",
    background: "rgba(248,113,113,0.06)",
    color: "#fca5a5",
    fontSize: 12.5,
    fontWeight: 900,
};

const saveSuccessBox: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 12,
    padding: "12px 14px",
    border: "1px solid rgba(34,197,94,0.20)",
    background: "rgba(34,197,94,0.08)",
    color: "#bbf7d0",
    fontSize: 12.5,
    fontWeight: 900,
};

const tinyGhostBtn: React.CSSProperties = {
    minHeight: 34,
    padding: "0 12px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    fontWeight: 800,
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const tinyGreenBtn: React.CSSProperties = {
    minHeight: 34,
    padding: "0 12px",
    borderRadius: 10,
    border: "1px solid rgba(34,197,94,0.18)",
    background: "rgba(34,197,94,0.08)",
    color: "#bbf7d0",
    fontWeight: 800,
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
    position: "relative",
};

const bgGlow: React.CSSProperties = {
    position: "absolute",
    inset: -20,
    pointerEvents: "none",
    background:
        "radial-gradient(900px 260px at 12% 0%, rgba(34,197,94,0.05), transparent 60%), radial-gradient(820px 240px at 100% 0%, rgba(59,130,246,0.05), transparent 58%)",
    zIndex: 0,
};

const hero: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    display: "grid",
    gap: 16,
    borderRadius: 22,
    border: `1px solid ${stroke}`,
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 20,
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
    maxWidth: 760,
    fontSize: 13.5,
    color: muted,
    lineHeight: 1.55,
};

const heroStats: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 12,
};

const miniStat: React.CSSProperties = {
    borderRadius: 16,
    background: "rgba(255,255,255,0.02)",
    border: `1px solid ${stroke}`,
    padding: 14,
};

const miniStatLabel: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.7)",
    fontWeight: 800,
};

const miniStatValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 22,
    fontWeight: 1000,
    letterSpacing: -0.6,
};

const errorBox: React.CSSProperties = {
    borderRadius: 14,
    padding: 12,
    border: "1px solid rgba(248,113,113,0.24)",
    background: "rgba(248,113,113,0.06)",
    color: "rgba(248,113,113,0.96)",
    fontWeight: 900,
    fontSize: 12.5,
};

const contentGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "360px minmax(0, 1fr)",
    gap: 16,
    position: "relative",
    zIndex: 1,
    alignItems: "start",
};

const sidebarCol: React.CSSProperties = {
    minWidth: 0,
};

const editorCol: React.CSSProperties = {
    minWidth: 0,
    display: "grid",
    gap: 16,
};

const panelCard: React.CSSProperties = {
    borderRadius: 20,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 18,
};

const sidebarHeader: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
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
    marginTop: 8,
    fontSize: 12.5,
    color: muted,
    lineHeight: 1.5,
    maxWidth: 760,
};

const searchWrap: React.CSSProperties = {
    marginTop: 14,
    display: "flex",
    alignItems: "center",
    gap: 10,
    height: 44,
    padding: "0 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.03)",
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

const clientList: React.CSSProperties = {
    marginTop: 14,
    display: "grid",
    gap: 10,
};

const clientName: React.CSSProperties = {
    fontSize: 14.5,
    fontWeight: 950,
    letterSpacing: -0.2,
    lineHeight: 1.3,
};

const clientSub: React.CSSProperties = {
    marginTop: 5,
    fontSize: 12,
    color: muted,
};

const clientMeta: React.CSSProperties = {
    marginTop: 10,
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
};

const metaPill: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 24,
    padding: "0 9px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.035)",
    fontSize: 11.5,
    fontWeight: 800,
    color: "rgba(255,255,255,0.9)",
    whiteSpace: "nowrap",
};

const clientPriceWrap: React.CSSProperties = {
    textAlign: "right",
    flex: "0 0 auto",
};

const clientPrice: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 1000,
    letterSpacing: -0.3,
};

const clientPriceSub: React.CSSProperties = {
    marginTop: 5,
    fontSize: 11.5,
    color: muted,
};

const emptyText: React.CSSProperties = {
    marginTop: 14,
    color: muted,
    fontSize: 12.5,
};

const emptyBox: React.CSSProperties = {
    marginTop: 14,
    borderRadius: 16,
    border: "1px dashed rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.02)",
    padding: 22,
    color: muted,
    fontSize: 13,
    lineHeight: 1.55,
};

const editorHeader: React.CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
};

const editorTitleRow: React.CSSProperties = {
    marginTop: 6,
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
};

const editorTitle: React.CSSProperties = {
    margin: 0,
    fontSize: 24,
    fontWeight: 1000,
    letterSpacing: -0.5,
    lineHeight: 1.05,
};

const editorSub: React.CSSProperties = {
    marginTop: 8,
    fontSize: 12.5,
    color: muted,
};

const segmentBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 28,
    padding: "0 12px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 900,
    whiteSpace: "nowrap",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
};

const statsCompactGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 12,
};

const infoMiniCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.02)",
    padding: 14,
};

const infoMiniLabel: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.72)",
    fontWeight: 800,
};

const infoMiniValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 24,
    fontWeight: 1000,
    letterSpacing: -0.5,
};

const limitsGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
};

const billingGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
};

const fieldCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.02)",
    padding: 14,
    display: "grid",
    gap: 8,
};

const fieldLabel: React.CSSProperties = {
    fontSize: 12.5,
    fontWeight: 900,
    color: "rgba(255,255,255,0.92)",
};

const fieldInput: React.CSSProperties = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    outline: "none",
    fontSize: 14,
};

const fieldHint: React.CSSProperties = {
    fontSize: 12,
    color: muted,
    lineHeight: 1.45,
};

const defaultsBox: React.CSSProperties = {
    marginTop: 16,
    borderRadius: 16,
    border: "1px solid rgba(59,130,246,0.16)",
    background: "rgba(59,130,246,0.05)",
    padding: 14,
};

const defaultsTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 950,
    color: "white",
};

const defaultsText: React.CSSProperties = {
    marginTop: 8,
    fontSize: 12.5,
    color: "rgba(226,232,240,0.78)",
    lineHeight: 1.55,
};

const actionRow: React.CSSProperties = {
    marginTop: 16,
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
};

const moduleCategories: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gap: 12,
};

const moduleCategoryCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.018)",
    padding: 14,
};

const moduleCategoryTopbar: React.CSSProperties = {
    display: "grid",
    gap: 12,
};

const categoryToggleButton: React.CSSProperties = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    textAlign: "left",
    color: "white",
    border: "none",
    background: "transparent",
    padding: 0,
    cursor: "pointer",
};

const moduleCategoryTitleRow: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
};

const moduleCategoryTitle: React.CSSProperties = {
    fontSize: 15,
    fontWeight: 950,
    letterSpacing: -0.2,
};

const moduleCategorySub: React.CSSProperties = {
    marginTop: 5,
    fontSize: 12,
    color: muted,
};

const categoryActions: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
};

const moduleRows: React.CSSProperties = {
    marginTop: 12,
    display: "grid",
    gap: 10,
};

const moduleName: React.CSSProperties = {
    fontSize: 13.5,
    fontWeight: 900,
};

const moduleDescription: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12,
    color: muted,
    lineHeight: 1.45,
};

const mpGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
};

const mpCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.02)",
    padding: 14,
    display: "grid",
    gap: 4,
};

const mpInfoValue: React.CSSProperties = {
    marginTop: 4,
    fontSize: 18,
    fontWeight: 900,
    color: "white",
    letterSpacing: -0.3,
};