"use client";

import { useEffect, useMemo, useState } from "react";

type TeamPermissions = {
    inicio?: boolean;
    indicadores?: boolean;
    clientes?: boolean;
    equipe?: boolean;
    comissoes?: boolean;
};

type TeamMember = {
    id: string;
    name: string;
    email: string;
    login: string;
    role: "tecnico" | "vendedor" | "gerente";
    commissionEnabled: boolean;
    commissionPercent: number;
    permissionsJson: TeamPermissions;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
};

type TeamApiResponse = {
    ok?: boolean;
    members?: TeamMember[];
    member?: TeamMember;
    error?: string;
};

type FormState = {
    name: string;
    email: string;
    login: string;
    password: string;
    role: "tecnico" | "vendedor" | "gerente";
    commissionEnabled: boolean;
    commissionPercent: string;
    permissionsJson: TeamPermissions;
    isActive: boolean;
};

const EMPTY_FORM: FormState = {
    name: "",
    email: "",
    login: "",
    password: "",
    role: "tecnico",
    commissionEnabled: false,
    commissionPercent: "",
    permissionsJson: {
        inicio: true,
        indicadores: false,
        clientes: true,
        equipe: false,
        comissoes: false,
    },
    isActive: true,
};

const ROLE_LABEL: Record<FormState["role"], string> = {
    tecnico: "Técnico",
    vendedor: "Vendedor",
    gerente: "Gerente",
};

const PERMISSION_OPTIONS: Array<{ key: keyof TeamPermissions; label: string }> = [
    { key: "inicio", label: "Início" },
    { key: "indicadores", label: "Indicadores" },
    { key: "clientes", label: "Clientes" },
    { key: "equipe", label: "Equipe" },
    { key: "comissoes", label: "Comissões" },
];

export default function TeamClient() {
    const [members, setMembers] = useState<TeamMember[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");

    const [query, setQuery] = useState("");
    const [roleFilter, setRoleFilter] = useState<"todos" | TeamMember["role"]>("todos");
    const [statusFilter, setStatusFilter] = useState<"todos" | "ativos" | "inativos">("todos");

    const [openCreate, setOpenCreate] = useState(false);
    const [openEdit, setOpenEdit] = useState(false);
    const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
    const [form, setForm] = useState<FormState>(EMPTY_FORM);

    async function loadMembers() {
        setLoading(true);
        setErr("");

        try {
            const res = await fetch("/api/admin/team", {
                cache: "no-store",
                credentials: "include",
            });

            const data = (await res.json().catch(() => ({}))) as TeamApiResponse;

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao carregar equipe.");
                setMembers([]);
                return;
            }

            setMembers(Array.isArray(data?.members) ? data.members : []);
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao carregar equipe.");
            setMembers([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadMembers();
    }, []);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        return members.filter((m) => {
            if (roleFilter !== "todos" && m.role !== roleFilter) return false;
            if (statusFilter === "ativos" && !m.isActive) return false;
            if (statusFilter === "inativos" && m.isActive) return false;

            if (!q) return true;

            return (
                String(m.name || "").toLowerCase().includes(q) ||
                String(m.email || "").toLowerCase().includes(q) ||
                String(m.login || "").toLowerCase().includes(q)
            );
        });
    }, [members, query, roleFilter, statusFilter]);

    const metrics = useMemo(() => {
        let vendedores = 0;
        let tecnicos = 0;
        let gerentes = 0;
        let ativos = 0;

        for (const m of members) {
            if (m.isActive) ativos++;
            if (m.role === "vendedor") vendedores++;
            else if (m.role === "gerente") gerentes++;
            else tecnicos++;
        }

        return {
            total: members.length,
            ativos,
            vendedores,
            tecnicos,
            gerentes,
        };
    }, [members]);

    function resetForm() {
        setForm(EMPTY_FORM);
        setEditingMemberId(null);
    }

    function openCreateModal() {
        resetForm();
        setOpenCreate(true);
    }

    function openEditModal(member: TeamMember) {
        setEditingMemberId(member.id);
        setForm({
            name: member.name ?? "",
            email: member.email ?? "",
            login: member.login ?? "",
            password: "",
            role: member.role ?? "tecnico",
            commissionEnabled: Boolean(member.commissionEnabled),
            commissionPercent: String(member.commissionPercent ?? ""),
            permissionsJson: {
                inicio: Boolean(member.permissionsJson?.inicio),
                indicadores: Boolean(member.permissionsJson?.indicadores),
                clientes: Boolean(member.permissionsJson?.clientes),
                equipe: Boolean(member.permissionsJson?.equipe),
                comissoes: Boolean(member.permissionsJson?.comissoes),
            },
            isActive: member.isActive !== false,
        });
        setOpenEdit(true);
    }

    function setPermission(key: keyof TeamPermissions, value: boolean) {
        setForm((prev) => ({
            ...prev,
            permissionsJson: {
                ...prev.permissionsJson,
                [key]: value,
            },
        }));
    }

    async function createMember() {
        setSaving(true);
        setErr("");

        try {
            const payload = {
                name: form.name.trim(),
                email: form.email.trim(),
                login: form.login.trim(),
                password: form.password,
                role: form.role,
                commissionEnabled: form.commissionEnabled,
                commissionPercent: form.commissionEnabled
                    ? Number(String(form.commissionPercent || "0").replace(",", "."))
                    : 0,
                permissionsJson: form.permissionsJson,
                isActive: form.isActive,
            };

            const res = await fetch("/api/admin/team", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload),
            });

            const data = (await res.json().catch(() => ({}))) as TeamApiResponse;

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao criar membro.");
                return;
            }

            setOpenCreate(false);
            resetForm();
            await loadMembers();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao criar membro.");
        } finally {
            setSaving(false);
        }
    }

    async function updateMember() {
        if (!editingMemberId) return;

        setSaving(true);
        setErr("");

        try {
            const payload = {
                name: form.name.trim(),
                email: form.email.trim(),
                login: form.login.trim(),
                password: form.password.trim() ? form.password : undefined,
                role: form.role,
                commissionEnabled: form.commissionEnabled,
                commissionPercent: form.commissionEnabled
                    ? Number(String(form.commissionPercent || "0").replace(",", "."))
                    : 0,
                permissionsJson: form.permissionsJson,
                isActive: form.isActive,
            };

            const res = await fetch(`/api/admin/team/${editingMemberId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload),
            });

            const data = (await res.json().catch(() => ({}))) as TeamApiResponse;

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao atualizar membro.");
                return;
            }

            setOpenEdit(false);
            resetForm();
            await loadMembers();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao atualizar membro.");
        } finally {
            setSaving(false);
        }
    }

    async function toggleActive(member: TeamMember) {
        setErr("");

        try {
            const res = await fetch(`/api/admin/team/${member.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    isActive: !member.isActive,
                }),
            });

            const data = (await res.json().catch(() => ({}))) as TeamApiResponse;
            if (!res.ok) {
                setErr(data?.error ?? "Falha ao alterar status.");
                return;
            }

            await loadMembers();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao alterar status.");
        }
    }

    async function deleteMember(member: TeamMember) {
        const ok = window.confirm(`Excluir o membro "${member.name}"?`);
        if (!ok) return;

        setErr("");

        try {
            const res = await fetch(`/api/admin/team/${member.id}`, {
                method: "DELETE",
                credentials: "include",
            });

            const data = (await res.json().catch(() => ({}))) as TeamApiResponse;

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao excluir membro.");
                return;
            }

            await loadMembers();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao excluir membro.");
        }
    }

    return (
        <div style={page}>
            <section style={hero}>
                <div style={heroTop}>
                    <div>
                        <div style={eyebrow}>Equipe</div>
                        <h2 style={heroTitle}>Gestão de membros</h2>
                        <p style={heroDesc}>
                            Cadastre usuários internos, cargos, permissões de acesso e regras de comissão.
                        </p>
                    </div>

                    <button onClick={openCreateModal} style={softButton("green")} type="button">
                        + Novo membro
                    </button>
                </div>

                <div style={statsGrid} className="team-stats-grid">
                    <MiniStat label="Total" value={String(metrics.total)} />
                    <MiniStat label="Ativos" value={String(metrics.ativos)} tone="green" />
                    <MiniStat label="Vendedores" value={String(metrics.vendedores)} />
                    <MiniStat label="Técnicos" value={String(metrics.tecnicos)} />
                    <MiniStat label="Gerentes" value={String(metrics.gerentes)} />
                </div>
            </section>

            <section style={filtersCard}>
                <div style={filtersTop} className="team-filters-top">
                    <input
                        placeholder="Buscar por nome, login ou e-mail..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        style={inputStyle}
                    />

                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value as any)}
                        style={selectStyle}
                    >
                        <option value="todos">Todos os cargos</option>
                        <option value="tecnico">Técnico</option>
                        <option value="vendedor">Vendedor</option>
                        <option value="gerente">Gerente</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        style={selectStyle}
                    >
                        <option value="todos">Todos os status</option>
                        <option value="ativos">Ativos</option>
                        <option value="inativos">Inativos</option>
                    </select>

                    <button onClick={loadMembers} style={softButton("neutral")} type="button">
                        Recarregar
                    </button>
                </div>

                <div style={filtersBottom}>
                    <span style={{ color: mutedText, fontSize: 12.5 }}>
                        {loading ? "Carregando..." : `${filtered.length} membro(s) no filtro`}
                    </span>
                </div>
            </section>

            {err ? (
                <div style={errorCard}>
                    <b>Erro:</b> {err}
                </div>
            ) : null}

            <section style={sectionBox}>
                <SectionHeader
                    eyebrow="Lista"
                    title="Equipe cadastrada"
                    description="Visual completo da equipe interna do TimeFlow."
                />

                {loading ? <div style={emptyText}>Carregando equipe...</div> : null}
                {!loading && filtered.length === 0 ? (
                    <div style={emptyText}>Nenhum membro encontrado.</div>
                ) : null}

                <div style={listWrap}>
                    {filtered.map((member) => (
                        <div key={member.id} style={memberCard}>
                            <div style={{ minWidth: 0 }}>
                                <div style={memberHeader}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={memberName}>{member.name}</div>
                                        <div style={memberSub}>
                                            {member.email} <span style={dot}>•</span> login: {member.login}
                                        </div>
                                    </div>

                                    <div style={memberBadges}>
                                        <span style={roleBadge}>{ROLE_LABEL[member.role]}</span>
                                        <span style={statusBadge(member.isActive ? "active" : "inactive")}>
                                            {member.isActive ? "Ativo" : "Inativo"}
                                        </span>
                                        {member.commissionEnabled ? (
                                            <span style={commissionBadge}>
                                                Comissão {Number(member.commissionPercent ?? 0)}%
                                            </span>
                                        ) : (
                                            <span style={mutedBadge}>Sem comissão</span>
                                        )}
                                    </div>
                                </div>

                                <div style={permissionsWrap}>
                                    {PERMISSION_OPTIONS.map((item) => {
                                        const enabled = Boolean(member.permissionsJson?.[item.key]);
                                        return (
                                            <span
                                                key={item.key}
                                                style={permissionBadge(enabled)}
                                            >
                                                {item.label}
                                            </span>
                                        );
                                    })}
                                </div>
                            </div>

                            <div style={actionsWrap}>
                                <button
                                    type="button"
                                    onClick={() => openEditModal(member)}
                                    style={softButton("neutral")}
                                >
                                    Editar
                                </button>

                                <button
                                    type="button"
                                    onClick={() => toggleActive(member)}
                                    style={softButton(member.isActive ? "danger" : "green")}
                                >
                                    {member.isActive ? "Desativar" : "Ativar"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => deleteMember(member)}
                                    style={softButton("danger")}
                                >
                                    Excluir
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {openCreate ? (
                <Modal title="Novo membro da equipe" onClose={() => setOpenCreate(false)}>
                    <MemberForm
                        form={form}
                        setForm={setForm}
                        saving={saving}
                        onSubmit={createMember}
                        submitLabel="Criar membro"
                    />
                </Modal>
            ) : null}

            {openEdit ? (
                <Modal title="Editar membro da equipe" onClose={() => setOpenEdit(false)}>
                    <MemberForm
                        form={form}
                        setForm={setForm}
                        saving={saving}
                        onSubmit={updateMember}
                        submitLabel="Salvar alterações"
                        isEdit
                    />
                </Modal>
            ) : null}

            <style jsx global>{`
                @media (max-width: 1100px) {
                    .team-filters-top {
                        grid-template-columns: 1fr !important;
                    }

                    .team-stats-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    }
                }

                @media (max-width: 760px) {
                    .team-stats-grid {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

function MemberForm({
    form,
    setForm,
    saving,
    onSubmit,
    submitLabel,
    isEdit = false,
}: {
    form: FormState;
    setForm: React.Dispatch<React.SetStateAction<FormState>>;
    saving: boolean;
    onSubmit: () => void;
    submitLabel: string;
    isEdit?: boolean;
}) {
    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={formGridTwo} className="team-form-grid-two">
                <Field label="Nome">
                    <input
                        value={form.name}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        style={inputStyle}
                    />
                </Field>

                <Field label="E-mail">
                    <input
                        value={form.email}
                        onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                        style={inputStyle}
                    />
                </Field>
            </div>

            <div style={formGridThree} className="team-form-grid-three">
                <Field label="Login">
                    <input
                        value={form.login}
                        onChange={(e) => setForm((prev) => ({ ...prev, login: e.target.value }))}
                        style={inputStyle}
                    />
                </Field>

                <Field label={isEdit ? "Nova senha (opcional)" : "Senha"}>
                    <input
                        type="password"
                        value={form.password}
                        onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                        style={inputStyle}
                    />
                </Field>

                <Field label="Cargo">
                    <select
                        value={form.role}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                role: e.target.value as FormState["role"],
                            }))
                        }
                        style={selectStyle}
                    >
                        <option value="tecnico">Técnico</option>
                        <option value="vendedor">Vendedor</option>
                        <option value="gerente">Gerente</option>
                    </select>
                </Field>
            </div>

            <div style={toggleCard}>
                <label style={checkboxLine}>
                    <input
                        type="checkbox"
                        checked={form.commissionEnabled}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                commissionEnabled: e.target.checked,
                            }))
                        }
                    />
                    <span>Comissão habilitada</span>
                </label>

                {form.commissionEnabled ? (
                    <Field label="Percentual de comissão (%)">
                        <input
                            value={form.commissionPercent}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    commissionPercent: e.target.value,
                                }))
                            }
                            style={inputStyle}
                            placeholder="Ex: 10"
                        />
                    </Field>
                ) : null}
            </div>

            <div style={toggleCard}>
                <div style={fieldLabel}>Abas liberadas no painel</div>

                <div style={permissionsGrid}>
                    {PERMISSION_OPTIONS.map((item) => (
                        <label key={item.key} style={permissionCheckbox}>
                            <input
                                type="checkbox"
                                checked={Boolean(form.permissionsJson[item.key])}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        permissionsJson: {
                                            ...prev.permissionsJson,
                                            [item.key]: e.target.checked,
                                        },
                                    }))
                                }
                            />
                            <span>{item.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <label style={checkboxLine}>
                <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                        setForm((prev) => ({
                            ...prev,
                            isActive: e.target.checked,
                        }))
                    }
                />
                <span>Membro ativo</span>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                <button
                    onClick={onSubmit}
                    style={softButton("green")}
                    type="button"
                    disabled={saving}
                >
                    {saving ? "Salvando..." : submitLabel}
                </button>
            </div>
        </div>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label style={{ display: "grid", gap: 6 }}>
            <span style={fieldLabel}>{label}</span>
            {children}
        </label>
    );
}

function Modal({
    title,
    onClose,
    children,
}: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    return (
        <div style={modalOverlay}>
            <div style={modalCard}>
                <div style={modalHeader}>
                    <div style={{ fontWeight: 950, fontSize: 18 }}>{title}</div>
                    <button onClick={onClose} style={softButton("neutral")} type="button">
                        Fechar
                    </button>
                </div>

                <div style={{ marginTop: 14 }}>{children}</div>
            </div>
        </div>
    );
}

function MiniStat({
    label,
    value,
    tone = "neutral",
}: {
    label: string;
    value: string;
    tone?: "neutral" | "green";
}) {
    return (
        <div
            style={{
                ...miniStatCard,
                ...(tone === "green"
                    ? {
                        border: "1px solid rgba(34,197,94,0.16)",
                        background: "rgba(34,197,94,0.05)",
                    }
                    : {}),
            }}
        >
            <div style={miniStatLabel}>{label}</div>
            <div style={miniStatValue}>{value}</div>
        </div>
    );
}

function SectionHeader({
    eyebrow,
    title,
    description,
}: {
    eyebrow: string;
    title: string;
    description?: string;
}) {
    return (
        <div>
            <div style={sectionEyebrow}>{eyebrow}</div>
            <div style={sectionTitle}>{title}</div>
            {description ? <div style={sectionDesc}>{description}</div> : null}
        </div>
    );
}

function softButton(tone: "neutral" | "green" | "danger" = "neutral"): React.CSSProperties {
    const base: React.CSSProperties = {
        height: 36,
        padding: "0 14px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        color: "rgba(255,255,255,0.92)",
        cursor: "pointer",
        fontWeight: 900,
        fontSize: 12.5,
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        textDecoration: "none",
    };

    if (tone === "green") {
        return {
            ...base,
            border: "1px solid rgba(34,197,94,0.20)",
            background: "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))",
            color: "#05210f",
        };
    }

    if (tone === "danger") {
        return {
            ...base,
            border: "1px solid rgba(248,113,113,0.20)",
            background: "rgba(248,113,113,0.08)",
            color: "#fecaca",
        };
    }

    return base;
}

function statusBadge(kind: "active" | "inactive"): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        height: 26,
        padding: "0 10px",
        borderRadius: 999,
        fontSize: 11.5,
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

function permissionBadge(enabled: boolean): React.CSSProperties {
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
        border: enabled
            ? "1px solid rgba(34,197,94,0.18)"
            : "1px solid rgba(255,255,255,0.08)",
        background: enabled ? "rgba(34,197,94,0.06)" : "rgba(255,255,255,0.03)",
        color: enabled ? "#dcfce7" : "rgba(255,255,255,0.7)",
    };
}

const page: React.CSSProperties = {
    display: "grid",
    gap: 16,
};

const hero: React.CSSProperties = {
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
    padding: 18,
};

const heroTop: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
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
    maxWidth: 760,
    fontSize: 13.5,
    color: "rgba(226,232,240,0.68)",
    lineHeight: 1.55,
};

const statsGrid: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    gap: 12,
};

const miniStatCard: React.CSSProperties = {
    borderRadius: 16,
    background: "rgba(255,255,255,0.025)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 14,
};

const miniStatLabel: React.CSSProperties = {
    fontSize: 12,
    color: "rgba(226,232,240,0.72)",
    fontWeight: 800,
};

const miniStatValue: React.CSSProperties = {
    marginTop: 10,
    fontSize: 26,
    fontWeight: 1000,
    letterSpacing: -0.7,
};

const filtersCard: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 14,
    display: "grid",
    gap: 10,
};

const filtersTop: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 220px 220px auto",
    gap: 12,
    alignItems: "center",
};

const filtersBottom: React.CSSProperties = {
    display: "flex",
    justifyContent: "flex-end",
};

const sectionBox: React.CSSProperties = {
    borderRadius: 20,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
    padding: 18,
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
    color: "rgba(226,232,240,0.68)",
    lineHeight: 1.45,
};

const errorCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(248,113,113,0.22)",
    background: "rgba(248,113,113,0.06)",
    padding: 14,
};

const emptyText: React.CSSProperties = {
    marginTop: 14,
    color: "rgba(226,232,240,0.68)",
    fontSize: 12.5,
};

const listWrap: React.CSSProperties = {
    marginTop: 14,
    display: "grid",
    gap: 10,
};

const memberCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "rgba(255,255,255,0.025)",
    padding: 14,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 14,
    alignItems: "start",
};

const memberHeader: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "flex-start",
    flexWrap: "wrap",
};

const memberName: React.CSSProperties = {
    fontWeight: 1000,
    fontSize: 19,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    letterSpacing: -0.3,
};

const memberSub: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12.5,
    color: "rgba(226,232,240,0.62)",
};

const memberBadges: React.CSSProperties = {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "flex-end",
};

const roleBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 26,
    padding: "0 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 900,
    whiteSpace: "nowrap",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
};

const commissionBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 26,
    padding: "0 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 900,
    whiteSpace: "nowrap",
    border: "1px solid rgba(34,197,94,0.22)",
    background: "rgba(34,197,94,0.08)",
    color: "#dcfce7",
};

const mutedBadge: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 26,
    padding: "0 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 900,
    whiteSpace: "nowrap",
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    color: "rgba(255,255,255,0.74)",
};

const permissionsWrap: React.CSSProperties = {
    marginTop: 12,
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
};

const actionsWrap: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    justifyItems: "end",
    alignContent: "start",
};

const modalOverlay: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.60)",
    display: "grid",
    placeItems: "center",
    padding: 14,
    zIndex: 999,
    backdropFilter: "blur(8px)",
};

const modalCard: React.CSSProperties = {
    width: "min(920px, 96vw)",
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(8,14,25,0.98)",
    padding: 16,
};

const modalHeader: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
};

const fieldLabel: React.CSSProperties = {
    fontSize: 13,
    opacity: 0.82,
};

const inputStyle: React.CSSProperties = {
    padding: "11px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    width: "100%",
};

const selectStyle: React.CSSProperties = {
    padding: "11px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    width: "100%",
};

const formGridTwo: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 12,
};

const formGridThree: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: 12,
};

const toggleCard: React.CSSProperties = {
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    padding: 12,
    display: "grid",
    gap: 10,
};

const checkboxLine: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontSize: 13,
    color: "rgba(255,255,255,0.92)",
};

const permissionsGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 10,
};

const permissionCheckbox: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
    fontSize: 13,
    color: "rgba(255,255,255,0.92)",
};

const dot: React.CSSProperties = {
    opacity: 0.35,
    padding: "0 6px",
};

const mutedText = "rgba(226,232,240,0.62)";