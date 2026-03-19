"use client";

import { shellCard } from "@/components/ui/shellCard";
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type FormMode = "create" | "edit";

type SubscriptionConfig = {
    limits?: {
        teamMembers?: number;
        services?: number;
    };
    modules?: Record<string, boolean>;
};

type ServiceItem = {
    id: string;
    name: string;
    durationMin: number;
    price: number;
    description: string;
    active: boolean;
    createdAt: number;
    updatedAt: number;
    sortOrder?: number;
};

type ServiceFormState = {
    name: string;
    durationMin: string;
    price: string;
    description: string;
    active: boolean;
    sortOrder: string;
};

type ServicesApiResponse = {
    ok?: boolean;
    error?: string;
    services?: Array<{
        id: string;
        name: string;
        description: string;
        price: number;
        durationMinutes: number;
        active: boolean;
        createdAt: number;
        updatedAt: number;
        sortOrder?: number;
    }>;
    service?: {
        id: string;
        name: string;
        description: string;
        price: number;
        durationMinutes: number;
        active: boolean;
        createdAt: number;
        updatedAt: number;
        sortOrder?: number;
    };
};

const INITIAL_FORM: ServiceFormState = {
    name: "",
    durationMin: "",
    price: "",
    description: "",
    active: true,
    sortOrder: "0",
};

export default function ServicosClient() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "");

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [services, setServices] = useState<ServiceItem[]>([]);
    const [form, setForm] = useState<ServiceFormState>(INITIAL_FORM);
    const [formMode, setFormMode] = useState<FormMode>("create");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [subscriptionConfig, setSubscriptionConfig] = useState<SubscriptionConfig | undefined>(undefined);
    const [tenantConfigLoaded, setTenantConfigLoaded] = useState(false);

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
        if (!slug) return;
        loadTenantSubscription();
        loadServices();
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const servicesLimit = useMemo(() => {
        const raw = Number(subscriptionConfig?.limits?.services ?? 0);
        return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
    }, [subscriptionConfig]);

    const hasReachedServicesLimit = useMemo(() => {
        if (!servicesLimit) return false;
        return services.length >= servicesLimit;
    }, [services.length, servicesLimit]);

    const remainingSlots = useMemo(() => {
        if (!servicesLimit) return null;
        return Math.max(servicesLimit - services.length, 0);
    }, [services.length, servicesLimit]);

    function updateForm<K extends keyof ServiceFormState>(
        field: K,
        value: ServiceFormState[K]
    ) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    function resetForm() {
        setForm(INITIAL_FORM);
        setFormMode("create");
        setEditingId(null);
        setFeedback("");
    }

    async function loadTenantSubscription() {
        if (!slug) {
            setSubscriptionConfig(undefined);
            setTenantConfigLoaded(true);
            return;
        }

        try {
            setTenantConfigLoaded(false);

            const res = await fetch(`/api/public/tenant/${slug}`, {
                cache: "no-store",
            });

            const data = await res.json().catch(() => null);
            const tenant = data?.tenant ?? {};
            const siteConfigJson = tenant?.siteConfigJson ?? {};
            const nextSubscriptionConfig = siteConfigJson?.adminSubscriptionConfig;

            setSubscriptionConfig(
                nextSubscriptionConfig && typeof nextSubscriptionConfig === "object"
                    ? nextSubscriptionConfig
                    : undefined
            );
        } catch {
            setSubscriptionConfig(undefined);
        } finally {
            setTenantConfigLoaded(true);
        }
    }

    function mapApiServiceToItem(service: NonNullable<ServicesApiResponse["services"]>[number]): ServiceItem {
        return {
            id: String(service.id),
            name: service.name,
            durationMin: Number(service.durationMinutes ?? 0),
            price: Number(service.price ?? 0),
            description: service.description ?? "",
            active: Boolean(service.active),
            createdAt: Number(service.createdAt ?? Date.now()),
            updatedAt: Number(service.updatedAt ?? Date.now()),
            sortOrder: Number(service.sortOrder ?? 0),
        };
    }

    async function loadServices() {
        setLoading(true);
        setFeedback("");

        try {
            const response = await fetch(`/api/painel/${slug}/services`, {
                cache: "no-store",
            });

            const data = (await response.json()) as ServicesApiResponse;

            if (!response.ok) {
                setFeedback(data.error || "Erro ao carregar serviços.");
                setServices([]);
                return;
            }

            const nextServices = (data.services ?? []).map(mapApiServiceToItem);
            setServices(nextServices);
        } catch (error) {
            console.error(error);
            setFeedback("Erro ao carregar serviços.");
            setServices([]);
        } finally {
            setLoading(false);
        }
    }

    function validateForm() {
        if (formMode === "create" && hasReachedServicesLimit) {
            return `Limite de serviços atingido. Seu plano permite até ${servicesLimit} serviço(s).`;
        }

        if (!form.name.trim()) return "Informe o nome do serviço.";
        if (!form.durationMin.trim()) return "Informe a duração em minutos.";
        if (!form.price.trim()) return "Informe o valor do serviço.";

        const duration = Number(form.durationMin);
        const price = Number(form.price.replace(",", "."));
        const sortOrder = Number(form.sortOrder || "0");

        if (!Number.isFinite(duration) || duration <= 0) {
            return "A duração precisa ser maior que zero.";
        }

        if (!Number.isFinite(price) || price < 0) {
            return "O valor informado é inválido.";
        }

        if (!Number.isFinite(sortOrder) || sortOrder < 0) {
            return "A ordem precisa ser zero ou maior.";
        }

        return "";
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        const error = validateForm();
        if (error) {
            setFeedback(error);
            return;
        }

        if (!slug) {
            setFeedback("Slug do estabelecimento não encontrado.");
            return;
        }

        setSaving(true);
        setFeedback("");

        const payload = {
            name: form.name.trim(),
            durationMinutes: Number(form.durationMin),
            price: Number(form.price.replace(",", ".")),
            description: form.description.trim(),
            active: form.active,
            sortOrder: Number(form.sortOrder || "0"),
        };

        try {
            const isEditing = formMode === "edit" && editingId;

            if (!isEditing && hasReachedServicesLimit) {
                setFeedback(`Limite de serviços atingido. Seu plano permite até ${servicesLimit} serviço(s).`);
                return;
            }

            const url = isEditing
                ? `/api/painel/${slug}/services/${editingId}`
                : `/api/painel/${slug}/services`;
            const method = isEditing ? "PATCH" : "POST";

            const response = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = (await response.json()) as ServicesApiResponse;

            if (!response.ok) {
                setFeedback(data.error || "Não foi possível salvar o serviço.");
                return;
            }

            await loadServices();
            setFeedback(
                isEditing
                    ? "Serviço atualizado com sucesso."
                    : "Serviço cadastrado com sucesso."
            );
            resetForm();
        } catch (error) {
            console.error(error);
            setFeedback("Erro ao salvar serviço.");
        } finally {
            setSaving(false);
        }
    }

    function handleEdit(service: ServiceItem) {
        setForm({
            name: service.name,
            durationMin: String(service.durationMin),
            price: String(service.price),
            description: service.description,
            active: service.active,
            sortOrder: String(service.sortOrder ?? 0),
        });
        setFormMode("edit");
        setEditingId(service.id);
        setFeedback("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleToggleActive(service: ServiceItem) {
        try {
            const response = await fetch(`/api/painel/${slug}/services/${service.id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    active: !service.active,
                }),
            });

            const data = (await response.json()) as ServicesApiResponse;

            if (!response.ok) {
                setFeedback(data.error || "Erro ao alterar status do serviço.");
                return;
            }

            await loadServices();
            setFeedback(
                service.active
                    ? "Serviço desativado com sucesso."
                    : "Serviço ativado com sucesso."
            );
        } catch (error) {
            console.error(error);
            setFeedback("Erro ao alterar status do serviço.");
        }
    }

    async function handleDelete(id: string) {
        const confirmed = window.confirm("Deseja realmente excluir este serviço?");
        if (!confirmed) return;

        try {
            const response = await fetch(`/api/painel/${slug}/services/${id}`, {
                method: "DELETE",
            });

            const data = (await response.json()) as ServicesApiResponse;

            if (!response.ok) {
                setFeedback(data.error || "Erro ao excluir serviço.");
                return;
            }

            if (editingId === id) {
                resetForm();
            }

            await loadServices();
            setFeedback("Serviço excluído com sucesso.");
        } catch (error) {
            console.error(error);
            setFeedback("Erro ao excluir serviço.");
        }
    }

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 18 }}>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "flex-start",
                            justifyContent: "space-between",
                            gap: 14,
                            flexWrap: "wrap",
                        }}
                    >
                        <div>
                            <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                                Serviços
                            </div>
                            <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                                Cadastre os serviços que vão aparecer no widget de serviços do booking.
                            </div>
                        </div>

                        <div
                            style={{
                                minWidth: 210,
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: "14px 16px",
                            }}
                        >
                            <div style={{ fontSize: 12, fontWeight: 800, color: t.text, opacity: 0.9 }}>
                                Limite do plano
                            </div>
                            <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginTop: 6 }}>
                                {services.length}
                                {servicesLimit ? ` / ${servicesLimit}` : ""}
                            </div>
                            <div style={{ fontSize: 12.5, color: t.text, marginTop: 6 }}>
                                {servicesLimit
                                    ? hasReachedServicesLimit
                                        ? "Limite atingido"
                                        : `${remainingSlots} vaga(s) restante(s)`
                                    : tenantConfigLoaded
                                        ? "Sem limite definido"
                                        : "Carregando limite..."}
                            </div>
                        </div>
                    </div>
                </div>

                {formMode === "create" && hasReachedServicesLimit ? (
                    <div
                        style={{
                            borderRadius: 16,
                            padding: "14px 16px",
                            background: "rgba(245, 158, 11, 0.12)",
                            border: "1px solid rgba(245, 158, 11, 0.22)",
                            color: theme === "light" ? "#92400e" : "#fde68a",
                            fontSize: 14,
                            fontWeight: 700,
                            marginBottom: 18,
                            lineHeight: 1.55,
                        }}
                    >
                        Você atingiu o limite de serviços do plano. Para cadastrar novos serviços,
                        aumente o limite na assinatura do cliente no painel admin.
                    </div>
                ) : null}

                <form
                    onSubmit={handleSubmit}
                    style={{
                        display: "grid",
                        gap: 14,
                    }}
                >
                    <Field
                        label="Nome do serviço"
                        value={form.name}
                        onChange={(v) => updateForm("name", v)}
                        placeholder="Ex: Corte masculino"
                        t={t}
                    />

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: 14,
                        }}
                    >
                        <Field
                            label="Duração (minutos)"
                            value={form.durationMin}
                            onChange={(v) => updateForm("durationMin", v)}
                            placeholder="Ex: 45"
                            t={t}
                            type="number"
                        />

                        <Field
                            label="Valor (R$)"
                            value={form.price}
                            onChange={(v) => updateForm("price", v)}
                            placeholder="Ex: 35"
                            t={t}
                            type="number"
                        />
                    </div>

                    <Field
                        label="Ordem de exibição"
                        value={form.sortOrder}
                        onChange={(v) => updateForm("sortOrder", v)}
                        placeholder="Ex: 0"
                        t={t}
                        type="number"
                    />

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Descrição</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => updateForm("description", e.target.value)}
                            placeholder="Descreva o serviço"
                            style={{
                                ...inputStyle(t),
                                minHeight: 110,
                                resize: "vertical",
                                paddingTop: 12,
                                fontFamily: "inherit",
                            }}
                        />
                    </div>

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Status</label>
                        <select
                            value={form.active ? "active" : "inactive"}
                            onChange={(e) => updateForm("active", e.target.value === "active")}
                            style={inputStyle(t)}
                        >
                            <option value="active">Ativo</option>
                            <option value="inactive">Inativo</option>
                        </select>
                    </div>

                    {feedback ? (
                        <div
                            style={{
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

                    <div
                        style={{
                            display: "flex",
                            gap: 12,
                            flexWrap: "wrap",
                        }}
                    >
                        <button
                            type="submit"
                            style={{
                                ...primaryButtonStyle(),
                                opacity: saving || (formMode === "create" && hasReachedServicesLimit) ? 0.7 : 1,
                                cursor:
                                    saving || (formMode === "create" && hasReachedServicesLimit)
                                        ? "not-allowed"
                                        : "pointer",
                            }}
                            disabled={saving || (formMode === "create" && hasReachedServicesLimit)}
                        >
                            {saving
                                ? "Salvando..."
                                : formMode === "create"
                                    ? "Cadastrar serviço"
                                    : "Salvar alterações"}
                        </button>

                        <button
                            type="button"
                            onClick={resetForm}
                            style={secondaryButtonStyle(t)}
                        >
                            Limpar formulário
                        </button>
                    </div>
                </form>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Serviços cadastrados
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Total: {services.length}
                        {servicesLimit ? ` de ${servicesLimit}` : ""}
                    </div>
                </div>

                {loading ? (
                    <div
                        style={{
                            borderRadius: 18,
                            padding: 18,
                            border: `1px solid ${t.cardBorder}`,
                            background: t.miniBg,
                            color: t.text,
                        }}
                    >
                        Carregando serviços...
                    </div>
                ) : (
                    <div style={{ display: "grid", gap: 14 }}>
                        {services.map((service) => (
                            <div
                                key={service.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "minmax(0, 1fr) auto",
                                    gap: 16,
                                    alignItems: "center",
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 10,
                                            flexWrap: "wrap",
                                            marginBottom: 6,
                                        }}
                                    >
                                        <div
                                            style={{
                                                fontSize: 18,
                                                fontWeight: 900,
                                                color: t.title,
                                            }}
                                        >
                                            {service.name}
                                        </div>

                                        <Badge
                                            text={service.active ? "Ativo" : "Inativo"}
                                            color={service.active ? "#22c55e" : "#ef4444"}
                                        />
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.5 }}>
                                        {service.durationMin} min • {moneyBR(service.price)}
                                        {" • "}
                                        Ordem: {service.sortOrder ?? 0}
                                    </div>

                                    {service.description ? (
                                        <div
                                            style={{
                                                fontSize: 13,
                                                color: t.text,
                                                lineHeight: 1.5,
                                                marginTop: 6,
                                                opacity: 0.92,
                                            }}
                                        >
                                            {service.description}
                                        </div>
                                    ) : null}
                                </div>

                                <div
                                    style={{
                                        display: "flex",
                                        gap: 10,
                                        flexWrap: "wrap",
                                        justifyContent: "flex-end",
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => handleEdit(service)}
                                        style={secondaryButtonStyle(t)}
                                    >
                                        Editar
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleToggleActive(service)}
                                        style={secondaryButtonStyle(t)}
                                    >
                                        {service.active ? "Desativar" : "Ativar"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDelete(service.id)}
                                        style={dangerButtonStyle()}
                                    >
                                        Excluir
                                    </button>
                                </div>
                            </div>
                        ))}

                        {!services.length ? (
                            <div
                                style={{
                                    borderRadius: 18,
                                    padding: 18,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    color: t.text,
                                }}
                            >
                                Nenhum serviço cadastrado.
                            </div>
                        ) : null}
                    </div>
                )}
            </section>
        </div>
    );
}

function getThemeTokens(theme: ThemeMode) {
    if (theme === "light") {
        return {
            cardBorder: "rgba(15,23,42,0.08)",
            cardBg: "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
            cardShadow: "0 18px 42px rgba(15,23,42,0.08)",
            title: "#0f172a",
            text: "#475569",
            miniBg: "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
            inputBg: "#ffffff",
            inputText: "#0f172a",
            inputBorder: "rgba(15,23,42,0.10)",
            feedbackBg: "rgba(59,130,246,0.08)",
            feedbackBorder: "rgba(59,130,246,0.18)",
            feedbackText: "#1d4ed8",
            avatarBg: "linear-gradient(180deg, rgba(226,232,240,1) 0%, rgba(203,213,225,1) 100%)",
        };
    }

    return {
        cardBorder: "rgba(255,255,255,0.08)",
        cardBg: "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
        cardShadow: "0 20px 46px rgba(0,0,0,0.16)",
        title: "#ffffff",
        text: "#b7c3da",
        miniBg: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
        inputBg: "rgba(255,255,255,0.04)",
        inputText: "#ffffff",
        inputBorder: "rgba(255,255,255,0.10)",
        feedbackBg: "rgba(59,130,246,0.12)",
        feedbackBorder: "rgba(59,130,246,0.20)",
        feedbackText: "#bfdbfe",
        avatarBg: "linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(110,110,130,0.35) 100%)",
    };
}

function labelStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        fontSize: 14,
        fontWeight: 800,
        color: t.title,
    };
}

function inputStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        width: "100%",
        minHeight: 48,
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        padding: "0 14px",
        outline: "none",
        fontSize: 14,
        boxSizing: "border-box",
    };
}

function primaryButtonStyle(): React.CSSProperties {
    return {
        minHeight: 52,
        padding: "0 20px",
        borderRadius: 16,
        border: "1px solid rgba(74, 255, 186, 0.28)",
        background: "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
        color: "#07261c",
        fontWeight: 900,
        fontSize: 15,
        cursor: "pointer",
    };
}

function secondaryButtonStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 16px",
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function dangerButtonStyle(): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 16px",
        borderRadius: 14,
        border: "1px solid rgba(239,68,68,0.28)",
        background: "rgba(239,68,68,0.12)",
        color: "#ef4444",
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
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
                display: "inline-flex",
                alignItems: "center",
                minHeight: 28,
                padding: "0 10px",
                borderRadius: 999,
                background: `${color}18`,
                border: `1px solid ${color}33`,
                color,
                fontSize: 12,
                fontWeight: 800,
            }}
        >
            {text}
        </span>
    );
}

function Field({
    label,
    value,
    onChange,
    placeholder,
    t,
    type = "text",
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    t: ReturnType<typeof getThemeTokens>;
    type?: string;
}) {
    return (
        <div style={{ display: "grid", gap: 8 }}>
            <label style={labelStyle(t)}>{label}</label>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                style={inputStyle(t)}
            />
        </div>
    );
}