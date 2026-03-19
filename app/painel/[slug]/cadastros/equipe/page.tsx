"use client";

import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type AccessType = "admin" | "normal";
type FormMode = "create" | "edit";

type SubscriptionConfig = {
    limits?: {
        teamMembers?: number;
        services?: number;
    };
    modules?: Record<string, boolean>;
};

type TeamAvailabilityDayRange = {
    start: string;
    end: string;
};

type TeamWeeklyAvailability = {
    mon?: TeamAvailabilityDayRange[];
    tue?: TeamAvailabilityDayRange[];
    wed?: TeamAvailabilityDayRange[];
    thu?: TeamAvailabilityDayRange[];
    fri?: TeamAvailabilityDayRange[];
    sat?: TeamAvailabilityDayRange[];
    sun?: TeamAvailabilityDayRange[];
};

type TeamLunchBreak = {
    weekday?: string;
    start: string;
    end: string;
};

type TeamAvailability = {
    weekly?: TeamWeeklyAvailability;
    blockedDates?: string[];
    lunchBreaks?: TeamLunchBreak[];
};

type TeamMember = {
    id: string;
    name: string;
    photoUrl: string;
    jobTitle: string;
    login: string;
    password: string;
    type: AccessType;
    active: boolean;
    attendant?: boolean;
    availability?: TeamAvailability;
    createdAt: string;
    updatedAt: string;
};

type TeamFormState = {
    name: string;
    photoUrl: string;
    jobTitle: string;
    login: string;
    password: string;
    type: AccessType;
    active: boolean;
    attendant: boolean;
    availability: TeamAvailability;
};

type StatusValue = "active" | "inactive";

const ADMIN_DELETE_PASSWORD = "123456";

const DEFAULT_WEEKLY: TeamWeeklyAvailability = {
    mon: [{ start: "09:00", end: "18:00" }],
    tue: [{ start: "09:00", end: "18:00" }],
    wed: [{ start: "09:00", end: "18:00" }],
    thu: [{ start: "09:00", end: "18:00" }],
    fri: [{ start: "09:00", end: "18:00" }],
    sat: [{ start: "09:00", end: "13:00" }],
    sun: [],
};

const DEFAULT_AVAILABILITY: TeamAvailability = {
    weekly: DEFAULT_WEEKLY,
    blockedDates: [],
    lunchBreaks: [],
};

const INITIAL_FORM: TeamFormState = {
    name: "",
    photoUrl: "",
    jobTitle: "",
    login: "",
    password: "",
    type: "normal",
    active: true,
    attendant: false,
    availability: DEFAULT_AVAILABILITY,
};

const TYPE_OPTIONS: SelectOption<AccessType>[] = [
    { label: "Administrativo", value: "admin" },
    { label: "Normal", value: "normal" },
];

const STATUS_OPTIONS: SelectOption<StatusValue>[] = [
    { label: "Ativo", value: "active" },
    { label: "Inativo", value: "inactive" },
];

const WEEKDAY_OPTIONS: Array<{
    key: keyof TeamWeeklyAvailability;
    label: string;
}> = [
        { key: "mon", label: "Segunda" },
        { key: "tue", label: "Terça" },
        { key: "wed", label: "Quarta" },
        { key: "thu", label: "Quinta" },
        { key: "fri", label: "Sexta" },
        { key: "sat", label: "Sábado" },
        { key: "sun", label: "Domingo" },
    ];

export default function EquipeClient() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [members, setMembers] = useState<TeamMember[]>([]);
    const [form, setForm] = useState<TeamFormState>(INITIAL_FORM);
    const [formMode, setFormMode] = useState<FormMode>("create");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);
    const [deletePassword, setDeletePassword] = useState("");
    const [feedback, setFeedback] = useState<string>("");
    const [isLoading, setIsLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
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
        loadMembers();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);
    const selectTheme = useMemo(
        () => ({
            inputBg: t.inputBg,
            inputText: t.inputText,
            inputBorder: t.inputBorder,
            menuBg: t.menuBg,
            menuShadow: t.menuShadow,
            title: t.title,
        }),
        [t]
    );

    const teamLimit = useMemo(() => {
        const raw = Number(subscriptionConfig?.limits?.teamMembers ?? 0);
        return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
    }, [subscriptionConfig]);

    const hasReachedTeamLimit = useMemo(() => {
        if (!teamLimit) return false;
        return members.length >= teamLimit;
    }, [members.length, teamLimit]);

    const remainingSlots = useMemo(() => {
        if (!teamLimit) return null;
        return Math.max(teamLimit - members.length, 0);
    }, [members.length, teamLimit]);

    function updateForm<K extends keyof TeamFormState>(field: K, value: TeamFormState[K]) {
        setForm((prev) => ({ ...prev, [field]: value }));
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

    function handlePickImage() {
        fileInputRef.current?.click();
    }

    async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsUploadingImage(true);
            setFeedback("");

            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.error || "Erro ao enviar imagem.");
                return;
            }

            updateForm("photoUrl", data.url || "");
            setFeedback("Imagem enviada com sucesso.");
        } catch {
            setFeedback("Erro ao enviar imagem.");
        } finally {
            setIsUploadingImage(false);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    }

    function resetForm() {
        setForm(structuredCloneSafe(INITIAL_FORM));
        setFormMode("create");
        setEditingId(null);
        setFeedback("");

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    function validateForm() {
        if (formMode === "create" && hasReachedTeamLimit) {
            return `Limite de equipe atingido. Seu plano permite até ${teamLimit} profissional(is).`;
        }

        if (!form.name.trim()) return "Informe o nome do profissional.";
        if (!form.jobTitle.trim()) return "Informe o cargo.";
        if (!form.login.trim()) return "Informe o login.";
        if (!form.password.trim()) return "Informe a senha.";

        if (form.attendant) {
            const weekly = form.availability?.weekly ?? {};
            const hasAnyRange = Object.values(weekly).some(
                (ranges) => Array.isArray(ranges) && ranges.length > 0
            );

            if (!hasAnyRange) {
                return "Defina pelo menos um horário semanal para o atendente.";
            }
        }

        return "";
    }

    async function loadMembers() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);

            const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/team`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar equipe.");
                return;
            }

            const rows = Array.isArray(data?.members) ? data.members : [];

            const normalizedMembers: TeamMember[] = rows.map((member: any) => ({
                id: String(member?.id ?? ""),
                name: String(member?.name ?? ""),
                photoUrl: String(member?.photoUrl ?? member?.photo_url ?? ""),
                jobTitle: String(member?.jobTitle ?? member?.job_title ?? ""),
                login: String(member?.login ?? ""),
                password: String(member?.password ?? ""),
                type: member?.type === "admin" ? "admin" : "normal",
                active: member?.active === false ? false : true,
                attendant: member?.attendant === true,
                availability: normalizeAvailability(member?.availability),
                createdAt: String(member?.createdAt ?? ""),
                updatedAt: String(member?.updatedAt ?? ""),
            }));

            setMembers(normalizedMembers);
            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar equipe.");
        } finally {
            setIsLoading(false);
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        const error = validateForm();
        if (error) {
            setFeedback(error);
            return;
        }

        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const payload = {
                name: form.name.trim(),
                photoUrl: form.photoUrl.trim(),
                jobTitle: form.jobTitle.trim(),
                login: form.login.trim(),
                password: form.password.trim(),
                type: form.type,
                active: form.active,
                attendant: form.attendant,
                availability: form.attendant ? sanitizeAvailability(form.availability) : null,
            };

            if (formMode === "create") {
                if (hasReachedTeamLimit) {
                    setFeedback(`Limite de equipe atingido. Seu plano permite até ${teamLimit} profissional(is).`);
                    return;
                }

                const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/team`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                });

                const data = await res.json();

                if (!res.ok) {
                    setFeedback(data?.details || data?.error || "Erro ao cadastrar profissional.");
                    return;
                }

                await loadMembers();
                resetForm();
                setFeedback("Profissional cadastrado com sucesso.");
                return;
            }

            if (formMode === "edit" && editingId) {
                const res = await fetch(
                    `/api/painel/${encodeURIComponent(slug)}/team/${encodeURIComponent(editingId)}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(payload),
                    }
                );

                const data = await res.json();

                if (!res.ok) {
                    setFeedback(data?.details || data?.error || "Erro ao atualizar profissional.");
                    return;
                }

                await loadMembers();
                resetForm();
                setFeedback("Profissional atualizado com sucesso.");
            }
        } catch {
            setFeedback("Erro ao salvar profissional.");
        } finally {
            setIsLoading(false);
        }
    }

    function handleEdit(member: TeamMember) {
        setForm({
            name: member.name,
            photoUrl: member.photoUrl,
            jobTitle: member.jobTitle,
            login: member.login,
            password: member.password,
            type: member.type,
            active: member.active,
            attendant: member.attendant === true,
            availability: normalizeAvailability(member.availability),
        });

        setFormMode("edit");
        setEditingId(member.id);
        setFeedback("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleToggleActive(member: TeamMember) {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/team/${encodeURIComponent(member.id)}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: member.name,
                        photoUrl: member.photoUrl,
                        jobTitle: member.jobTitle,
                        login: member.login,
                        password: member.password,
                        type: member.type,
                        active: !member.active,
                        attendant: member.attendant === true,
                        availability: member.attendant ? sanitizeAvailability(member.availability) : null,
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao alterar status.");
                return;
            }

            await loadMembers();
            setFeedback(member.active ? "Profissional desativado com sucesso." : "Profissional ativado com sucesso.");
        } catch {
            setFeedback("Erro ao alterar status do profissional.");
        } finally {
            setIsLoading(false);
        }
    }

    function handleOpenDelete(member: TeamMember) {
        setDeleteTarget(member);
        setDeletePassword("");
        setFeedback("");
    }

    async function handleConfirmDelete() {
        if (!deleteTarget) return;

        if (deletePassword !== ADMIN_DELETE_PASSWORD) {
            setFeedback("Senha administrativa incorreta.");
            return;
        }

        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/team/${encodeURIComponent(deleteTarget.id)}`,
                {
                    method: "DELETE",
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao excluir profissional.");
                return;
            }

            setDeleteTarget(null);
            setDeletePassword("");
            await loadMembers();
            setFeedback("Profissional excluído com sucesso.");
        } catch {
            setFeedback("Erro ao excluir profissional.");
        } finally {
            setIsLoading(false);
        }
    }

    function handleToggleAttendant(nextValue: boolean) {
        setForm((prev) => ({
            ...prev,
            attendant: nextValue,
            availability: nextValue
                ? normalizeAvailability(prev.availability)
                : structuredCloneSafe(DEFAULT_AVAILABILITY),
        }));
    }

    function handleSetWeeklyDayEnabled(day: keyof TeamWeeklyAvailability, enabled: boolean) {
        setForm((prev) => {
            const weekly = { ...(prev.availability?.weekly ?? {}) };

            if (enabled) {
                weekly[day] = weekly[day]?.length ? weekly[day] : [{ start: "09:00", end: "18:00" }];
            } else {
                weekly[day] = [];
            }

            return {
                ...prev,
                availability: {
                    ...normalizeAvailability(prev.availability),
                    weekly,
                },
            };
        });
    }

    function handleWeeklyRangeChange(
        day: keyof TeamWeeklyAvailability,
        field: "start" | "end",
        value: string
    ) {
        setForm((prev) => {
            const weekly = { ...(prev.availability?.weekly ?? {}) };
            const ranges = Array.isArray(weekly[day]) && weekly[day]!.length
                ? [...(weekly[day] as TeamAvailabilityDayRange[])]
                : [{ start: "09:00", end: "18:00" }];

            ranges[0] = {
                ...ranges[0],
                [field]: value,
            };

            weekly[day] = ranges;

            return {
                ...prev,
                availability: {
                    ...normalizeAvailability(prev.availability),
                    weekly,
                },
            };
        });
    }

    function handleLunchEnabled(weekday: string, enabled: boolean) {
        setForm((prev) => {
            const current = Array.isArray(prev.availability?.lunchBreaks)
                ? [...prev.availability!.lunchBreaks!]
                : [];

            const withoutDay = current.filter((item) => item.weekday !== weekday);

            const lunchBreaks = enabled
                ? [...withoutDay, { weekday, start: "12:00", end: "13:00" }]
                : withoutDay;

            return {
                ...prev,
                availability: {
                    ...normalizeAvailability(prev.availability),
                    lunchBreaks,
                },
            };
        });
    }

    function handleLunchChange(
        weekday: string,
        field: "start" | "end",
        value: string
    ) {
        setForm((prev) => {
            const current = Array.isArray(prev.availability?.lunchBreaks)
                ? [...prev.availability!.lunchBreaks!]
                : [];

            const index = current.findIndex((item) => item.weekday === weekday);

            if (index === -1) {
                current.push({
                    weekday,
                    start: field === "start" ? value : "12:00",
                    end: field === "end" ? value : "13:00",
                });
            } else {
                current[index] = {
                    ...current[index],
                    [field]: value,
                };
            }

            return {
                ...prev,
                availability: {
                    ...normalizeAvailability(prev.availability),
                    lunchBreaks: current,
                },
            };
        });
    }

    function handleBlockedDatesChange(value: string) {
        const blockedDates = value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);

        setForm((prev) => ({
            ...prev,
            availability: {
                ...normalizeAvailability(prev.availability),
                blockedDates,
            },
        }));
    }

    const blockedDatesValue = useMemo(() => {
        return (form.availability?.blockedDates ?? []).join(", ");
    }, [form.availability]);

    if (!slug) {
        return (
            <div style={{ display: "grid", gap: 18 }}>
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Cliente não encontrado
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 8 }}>
                        Não foi possível identificar o slug deste painel.
                    </div>
                </section>
            </div>
        );
    }

    return (
        <>
            <div
                style={{
                    display: "grid",
                    gap: 18,
                }}
            >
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
                                    Equipe
                                </div>
                                <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                                    Cadastre os profissionais que vão acessar o painel. O campo <strong>Tipo</strong> define o nível de acesso. O novo campo <strong>Atendente</strong> define se esse membro aparece no booking e libera configuração de agenda individual.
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
                                    {members.length}
                                    {teamLimit ? ` / ${teamLimit}` : ""}
                                </div>
                                <div style={{ fontSize: 12.5, color: t.text, marginTop: 6 }}>
                                    {teamLimit
                                        ? hasReachedTeamLimit
                                            ? "Limite atingido"
                                            : `${remainingSlots} vaga(s) restante(s)`
                                        : tenantConfigLoaded
                                            ? "Sem limite definido"
                                            : "Carregando limite..."}
                                </div>
                            </div>
                        </div>
                    </div>

                    {formMode === "create" && hasReachedTeamLimit ? (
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
                            Você atingiu o limite de profissionais do plano. Para cadastrar novos membros,
                            aumente o limite na assinatura TimeFlow.
                        </div>
                    ) : null}

                    <form
                        onSubmit={handleSubmit}
                        style={{
                            display: "grid",
                            gap: 14,
                        }}
                    >
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                gap: 14,
                            }}
                        >
                            <Field
                                label="Nome"
                                value={form.name}
                                onChange={(v) => updateForm("name", v)}
                                placeholder="Ex: João Souza"
                                t={t}
                            />
                            <Field
                                label="Cargo"
                                value={form.jobTitle}
                                onChange={(v) => updateForm("jobTitle", v)}
                                placeholder="Ex: Barbeiro"
                                t={t}
                            />
                        </div>

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                gap: 14,
                            }}
                        >
                            <Field
                                label="Login"
                                value={form.login}
                                onChange={(v) => updateForm("login", v)}
                                placeholder="Ex: joao.souza"
                                t={t}
                            />
                            <Field
                                label="Senha"
                                value={form.password}
                                onChange={(v) => updateForm("password", v)}
                                placeholder="Digite a senha"
                                t={t}
                                type="password"
                            />
                        </div>

                        <div style={{ display: "grid", gap: 8 }}>
                            <label style={labelStyle(t)}>Foto</label>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                                style={{ display: "none" }}
                            />

                            <div
                                style={{
                                    borderRadius: 18,
                                    border: `1px dashed ${t.inputBorder}`,
                                    background: t.inputBg,
                                    padding: 16,
                                    display: "grid",
                                    gap: 14,
                                }}
                            >
                                <Avatar
                                    name={form.name || "Profissional"}
                                    photoUrl={form.photoUrl}
                                    t={t}
                                />

                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        onClick={handlePickImage}
                                        style={secondaryButtonStyle(t)}
                                        disabled={isUploadingImage}
                                    >
                                        {isUploadingImage ? "Enviando..." : "Escolher arquivo"}
                                    </button>

                                    {form.photoUrl ? (
                                        <button
                                            type="button"
                                            onClick={() => updateForm("photoUrl", "")}
                                            style={dangerButtonStyle()}
                                            disabled={isUploadingImage}
                                        >
                                            Remover foto
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr",
                                gap: 14,
                            }}
                        >
                            <CustomSelect
                                label="Tipo"
                                value={form.type}
                                onChange={(value) => updateForm("type", value)}
                                options={TYPE_OPTIONS}
                                t={selectTheme}
                            />

                            <CustomSelect
                                label="Status"
                                value={form.active ? "active" : "inactive"}
                                onChange={(value) => updateForm("active", value === "active")}
                                options={STATUS_OPTIONS}
                                t={selectTheme}
                            />
                        </div>

                        <div
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.inputBorder}`,
                                background: t.inputBg,
                                padding: 16,
                                display: "grid",
                                gap: 14,
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                <div>
                                    <div style={{ fontSize: 15, fontWeight: 900, color: t.title }}>
                                        Atendente
                                    </div>
                                    <div style={{ fontSize: 13, color: t.text, marginTop: 4, lineHeight: 1.5 }}>
                                        Quando habilitado, esse membro aparece no widget de profissional com foto do booking e libera agenda individual.
                                    </div>
                                </div>

                                <ToggleSwitch
                                    checked={form.attendant}
                                    onChange={handleToggleAttendant}
                                    primary="#39e8a9"
                                />
                            </div>
                        </div>

                        {form.attendant ? (
                            <div
                                style={{
                                    borderRadius: 22,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 18,
                                    display: "grid",
                                    gap: 18,
                                }}
                            >
                                <div>
                                    <div style={{ fontSize: 18, fontWeight: 900, color: t.title }}>
                                        Configuração de agenda do atendente
                                    </div>
                                    <div style={{ fontSize: 13, color: t.text, marginTop: 6, lineHeight: 1.5 }}>
                                        Aqui você define horários semanais, almoço fixo e folgas fixas. Depois, no próximo passo, conectamos isso ao banco e ao booking.
                                    </div>
                                </div>

                                <div style={{ display: "grid", gap: 14 }}>
                                    {WEEKDAY_OPTIONS.map((day) => {
                                        const ranges = form.availability?.weekly?.[day.key] ?? [];
                                        const enabled = ranges.length > 0;
                                        const lunch = (form.availability?.lunchBreaks ?? []).find(
                                            (item) => item.weekday === day.key
                                        );

                                        return (
                                            <div
                                                key={day.key}
                                                style={{
                                                    borderRadius: 18,
                                                    border: `1px solid ${t.inputBorder}`,
                                                    background: t.inputBg,
                                                    padding: 14,
                                                    display: "grid",
                                                    gap: 14,
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        gap: 12,
                                                        flexWrap: "wrap",
                                                    }}
                                                >
                                                    <div style={{ fontSize: 15, fontWeight: 900, color: t.title }}>
                                                        {day.label}
                                                    </div>

                                                    <ToggleSwitch
                                                        checked={enabled}
                                                        onChange={(next) => handleSetWeeklyDayEnabled(day.key, next)}
                                                        primary="#39e8a9"
                                                    />
                                                </div>

                                                {enabled ? (
                                                    <>
                                                        <div
                                                            style={{
                                                                display: "grid",
                                                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                                                gap: 14,
                                                            }}
                                                        >
                                                            <TimeField
                                                                label="Início do atendimento"
                                                                value={ranges[0]?.start ?? "09:00"}
                                                                onChange={(value) =>
                                                                    handleWeeklyRangeChange(day.key, "start", value)
                                                                }
                                                                t={t}
                                                            />
                                                            <TimeField
                                                                label="Fim do atendimento"
                                                                value={ranges[0]?.end ?? "18:00"}
                                                                onChange={(value) =>
                                                                    handleWeeklyRangeChange(day.key, "end", value)
                                                                }
                                                                t={t}
                                                            />
                                                        </div>

                                                        <div
                                                            style={{
                                                                borderRadius: 16,
                                                                border: `1px solid ${t.inputBorder}`,
                                                                background: "transparent",
                                                                padding: 12,
                                                                display: "grid",
                                                                gap: 12,
                                                            }}
                                                        >
                                                            <div
                                                                style={{
                                                                    display: "flex",
                                                                    justifyContent: "space-between",
                                                                    alignItems: "center",
                                                                    gap: 12,
                                                                    flexWrap: "wrap",
                                                                }}
                                                            >
                                                                <div>
                                                                    <div style={{ fontSize: 14, fontWeight: 900, color: t.title }}>
                                                                        Horário de almoço fixo
                                                                    </div>
                                                                    <div style={{ fontSize: 12, color: t.text, marginTop: 4 }}>
                                                                        Opcional para este dia.
                                                                    </div>
                                                                </div>

                                                                <ToggleSwitch
                                                                    checked={!!lunch}
                                                                    onChange={(next) => handleLunchEnabled(day.key, next)}
                                                                    primary="#f59e0b"
                                                                />
                                                            </div>

                                                            {lunch ? (
                                                                <div
                                                                    style={{
                                                                        display: "grid",
                                                                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                                                        gap: 14,
                                                                    }}
                                                                >
                                                                    <TimeField
                                                                        label="Início do almoço"
                                                                        value={lunch.start}
                                                                        onChange={(value) =>
                                                                            handleLunchChange(day.key, "start", value)
                                                                        }
                                                                        t={t}
                                                                    />
                                                                    <TimeField
                                                                        label="Fim do almoço"
                                                                        value={lunch.end}
                                                                        onChange={(value) =>
                                                                            handleLunchChange(day.key, "end", value)
                                                                        }
                                                                        t={t}
                                                                    />
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div style={{ fontSize: 13, color: t.text, opacity: 0.82 }}>
                                                        Dia sem atendimento. Isso funciona como folga fixa semanal.
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Folgas fixas por data</label>
                                    <input
                                        value={blockedDatesValue}
                                        onChange={(e) => handleBlockedDatesChange(e.target.value)}
                                        placeholder="Ex: 2026-03-20, 2026-03-27"
                                        style={inputStyle(t)}
                                    />
                                    <div style={{ fontSize: 12, color: t.text, opacity: 0.85, lineHeight: 1.5 }}>
                                        Digite as datas separadas por vírgula no formato AAAA-MM-DD.
                                    </div>
                                </div>
                            </div>
                        ) : null}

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
                                    opacity: isLoading || (formMode === "create" && hasReachedTeamLimit) ? 0.7 : 1,
                                    cursor:
                                        isLoading || (formMode === "create" && hasReachedTeamLimit)
                                            ? "not-allowed"
                                            : "pointer",
                                }}
                                disabled={isLoading || (formMode === "create" && hasReachedTeamLimit)}
                            >
                                {formMode === "create" ? "Cadastrar profissional" : "Salvar alterações"}
                            </button>

                            <button
                                type="button"
                                onClick={() => resetForm()}
                                style={secondaryButtonStyle(t)}
                                disabled={isLoading}
                            >
                                Limpar formulário
                            </button>
                        </div>
                    </form>
                </section>

                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Profissionais cadastrados
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Total: {members.length}
                            {teamLimit ? ` de ${teamLimit}` : ""}
                        </div>
                    </div>

                    <div
                        style={{
                            display: "grid",
                            gap: 14,
                        }}
                    >
                        {members.map((member) => (
                            <div
                                key={member.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "72px minmax(0, 1fr) auto",
                                    gap: 16,
                                    alignItems: "center",
                                }}
                            >
                                <Avatar name={member.name} photoUrl={member.photoUrl} t={t} />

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
                                            {member.name}
                                        </div>

                                        <Badge
                                            text={member.active ? "Ativo" : "Inativo"}
                                            color={member.active ? "#22c55e" : "#ef4444"}
                                        />

                                        <Badge
                                            text={member.type === "admin" ? "Administrativo" : "Normal"}
                                            color={member.type === "admin" ? "#3b82f6" : "#8b5cf6"}
                                        />

                                        {member.attendant ? (
                                            <Badge
                                                text="Atendente"
                                                color="#f59e0b"
                                            />
                                        ) : null}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.5 }}>
                                        {member.jobTitle} • login: {member.login}
                                    </div>

                                    {member.attendant ? (
                                        <div style={{ fontSize: 12, color: t.text, marginTop: 8, opacity: 0.85 }}>
                                            Agenda individual habilitada.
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
                                        onClick={() => handleEdit(member)}
                                        style={secondaryButtonStyle(t)}
                                        disabled={isLoading}
                                    >
                                        Editar
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleToggleActive(member)}
                                        style={secondaryButtonStyle(t)}
                                        disabled={isLoading}
                                    >
                                        {member.active ? "Desativar" : "Ativar"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleOpenDelete(member)}
                                        style={dangerButtonStyle()}
                                        disabled={isLoading}
                                    >
                                        Excluir
                                    </button>
                                </div>
                            </div>
                        ))}

                        {!members.length && !isLoading ? (
                            <div
                                style={{
                                    borderRadius: 18,
                                    padding: 18,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    color: t.text,
                                }}
                            >
                                Nenhum profissional cadastrado.
                            </div>
                        ) : null}
                    </div>
                </section>
            </div>

            {deleteTarget ? (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        display: "grid",
                        placeItems: "center",
                        zIndex: 100,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            width: "min(520px, 100%)",
                            borderRadius: 24,
                            background: t.cardBg,
                            border: `1px solid ${t.cardBorder}`,
                            boxShadow: t.cardShadow,
                            padding: 22,
                        }}
                    >
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title, marginBottom: 8 }}>
                            Confirmar exclusão
                        </div>

                        <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6, marginBottom: 16 }}>
                            Você está excluindo <strong>{deleteTarget.name}</strong>. Digite a senha administrativa para continuar.
                        </div>

                        <div style={{ display: "grid", gap: 8, marginBottom: 18 }}>
                            <label style={labelStyle(t)}>Senha administrativa</label>
                            <input
                                type="password"
                                value={deletePassword}
                                onChange={(e) => setDeletePassword(e.target.value)}
                                placeholder="Digite a senha"
                                style={inputStyle(t)}
                            />
                        </div>

                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                style={dangerButtonStyle()}
                                disabled={isLoading}
                            >
                                Confirmar exclusão
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setDeleteTarget(null);
                                    setDeletePassword("");
                                }}
                                style={secondaryButtonStyle(t)}
                                disabled={isLoading}
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    );
}

function normalizeAvailability(value: any): TeamAvailability {
    const weeklySource = value?.weekly ?? {};
    const lunchBreaksSource = Array.isArray(value?.lunchBreaks) ? value.lunchBreaks : [];
    const blockedDatesSource = Array.isArray(value?.blockedDates) ? value.blockedDates : [];

    const weekly: TeamWeeklyAvailability = {
        mon: normalizeDayRanges(weeklySource?.mon),
        tue: normalizeDayRanges(weeklySource?.tue),
        wed: normalizeDayRanges(weeklySource?.wed),
        thu: normalizeDayRanges(weeklySource?.thu),
        fri: normalizeDayRanges(weeklySource?.fri),
        sat: normalizeDayRanges(weeklySource?.sat),
        sun: normalizeDayRanges(weeklySource?.sun),
    };

    return {
        weekly,
        blockedDates: blockedDatesSource
            .map((item: any) => String(item ?? "").trim())
            .filter(Boolean),
        lunchBreaks: lunchBreaksSource
            .map((item: any) => ({
                weekday: String(item?.weekday ?? "").trim(),
                start: normalizeTime(item?.start, "12:00"),
                end: normalizeTime(item?.end, "13:00"),
            }))
            .filter((item: TeamLunchBreak) => item.weekday && item.start && item.end),
    };
}

function normalizeDayRanges(value: any): TeamAvailabilityDayRange[] {
    if (!Array.isArray(value)) return [];

    return value
        .map((item: any) => ({
            start: normalizeTime(item?.start, "09:00"),
            end: normalizeTime(item?.end, "18:00"),
        }))
        .filter((item: TeamAvailabilityDayRange) => item.start && item.end);
}

function sanitizeAvailability(value: any): TeamAvailability {
    const normalized = normalizeAvailability(value);

    return {
        weekly: {
            mon: normalized.weekly?.mon ?? [],
            tue: normalized.weekly?.tue ?? [],
            wed: normalized.weekly?.wed ?? [],
            thu: normalized.weekly?.thu ?? [],
            fri: normalized.weekly?.fri ?? [],
            sat: normalized.weekly?.sat ?? [],
            sun: normalized.weekly?.sun ?? [],
        },
        blockedDates: normalized.blockedDates ?? [],
        lunchBreaks: normalized.lunchBreaks ?? [],
    };
}

function normalizeTime(value: any, fallback: string) {
    const raw = String(value ?? "").trim();
    return /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
}

function structuredCloneSafe<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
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
            menuBg: "#ffffff",
            menuShadow: "0 16px 38px rgba(15,23,42,0.12)",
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
        menuBg: "#0f1a30",
        menuShadow: "0 18px 44px rgba(0,0,0,0.35)",
    };
}

function labelStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        fontSize: 13,
        fontWeight: 800,
        color: t.title,
    };
}

function inputStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        width: "100%",
        minHeight: 52,
        borderRadius: 16,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        padding: "0 14px",
        fontSize: 14,
        outline: "none",
        boxSizing: "border-box",
    };
}

function primaryButtonStyle(): React.CSSProperties {
    return {
        minHeight: 52,
        padding: "0 18px",
        borderRadius: 16,
        border: "1px solid rgba(74, 255, 186, 0.28)",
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
        border: "1px solid rgba(239,68,68,0.24)",
        background: "linear-gradient(180deg, rgba(239,68,68,0.16) 0%, rgba(220,38,38,0.14) 100%)",
        color: "#fecaca",
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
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

function TimeField({
    label,
    value,
    onChange,
    t,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div style={{ display: "grid", gap: 8 }}>
            <label style={labelStyle(t)}>{label}</label>
            <input
                type="time"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                style={inputStyle(t)}
            />
        </div>
    );
}

function ToggleSwitch({
    checked,
    onChange,
    primary,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    primary: string;
}) {
    return (
        <button
            type="button"
            onClick={() => onChange(!checked)}
            style={{
                width: 62,
                height: 34,
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.14)",
                background: checked ? `${primary}` : "rgba(255,255,255,0.10)",
                position: "relative",
                cursor: "pointer",
                transition: "all .18s ease",
                boxShadow: checked ? `0 0 0 4px ${primary}22` : "none",
            }}
        >
            <span
                style={{
                    position: "absolute",
                    top: 3,
                    left: checked ? 31 : 3,
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    background: "#ffffff",
                    transition: "all .18s ease",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
                }}
            />
        </button>
    );
}

function Avatar({
    name,
    photoUrl,
    t,
}: {
    name: string;
    photoUrl?: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    const initials = getInitials(name);

    if (photoUrl?.trim()) {
        return (
            <div
                style={{
                    width: 72,
                    height: 72,
                    borderRadius: 999,
                    overflow: "hidden",
                    border: `1px solid ${t.cardBorder}`,
                    background: t.avatarBg,
                    flexShrink: 0,
                }}
            >
                <img
                    src={photoUrl}
                    alt={name}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                    }}
                />
            </div>
        );
    }

    return (
        <div
            style={{
                width: 72,
                height: 72,
                borderRadius: 999,
                border: `1px solid ${t.cardBorder}`,
                background: t.avatarBg,
                color: t.title,
                display: "grid",
                placeItems: "center",
                fontWeight: 900,
                fontSize: 20,
                flexShrink: 0,
            }}
        >
            {initials}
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
                minHeight: 28,
                padding: "0 10px",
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

function getInitials(name: string) {
    const parts = name.trim().split(" ").filter(Boolean);
    if (!parts.length) return "TF";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}