"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Segmento = "barbearia" | "salao" | "casa_festas" | "odonto";
type StatusFilter = "todos" | "ativos" | "desativados";

type TenantRow = {
    id: string;
    name: string;
    slug: string;
    businessType: string | null;
    siteConfigJson?: any;
    updatedAt?: string | null;
};

function slugify(input: string) {
    return String(input ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
}

function editorPathBySegmento(seg: Segmento, slug: string) {
    if (seg === "casa_festas") return `/admin/edicao/casa-festas/${slug}`;
    if (seg === "salao") return `/admin/edicao/salao/${slug}`;
    return `/admin/edicao/barbearia-odonto/${slug}`;
}

function businessTypeBySegmento(seg: Segmento) {
    if (seg === "casa_festas") return "ESPACO_FESTAS";
    if (seg === "salao") return "SALAO";
    if (seg === "odonto") return "ODONTO";
    return "BARBEARIA";
}

function getSegFromSite(site: any): Segmento {
    const s = String(site?.segmento ?? site?.businessType ?? "")
        .toLowerCase()
        .trim();

    if (
        s === "casa_festas" ||
        s === "casa-festas" ||
        s === "espaco_festas" ||
        s === "espaco-festas" ||
        s === "espaço_festas" ||
        s === "espaço-festas"
    ) {
        return "casa_festas";
    }

    if (s === "salao" || s === "salão") return "salao";
    if (s === "odonto" || s === "odontologia") return "odonto";

    return "barbearia";
}

function isActiveFromSite(site: any) {
    return site?.adminActive !== false;
}

function moneyBR(v: any) {
    const n = Number(String(v ?? "").replace(",", "."));
    if (!Number.isFinite(n)) return "0,00";
    return String(n.toFixed(2)).replace(".", ",");
}

function segLabel(v: "todos" | Segmento) {
    if (v === "todos") return "Todos os segmentos";
    if (v === "barbearia") return "Barbearia";
    if (v === "odonto") return "Odonto";
    if (v === "casa_festas") return "Casa de festas";
    return "Salão";
}

function segmentDisplay(seg: Segmento) {
    if (seg === "casa_festas") return "Casa de festas";
    if (seg === "salao") return "Salão";
    if (seg === "odonto") return "Odonto";
    return "Barbearia";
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

function segmentBadgeStyle(): React.CSSProperties {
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
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        color: "white",
    };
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

function Segmented({
    value,
    onChange,
    items,
}: {
    value: string;
    onChange: (v: string) => void;
    items: { value: string; label: string }[];
}) {
    return (
        <div style={segWrap}>
            {items.map((it) => {
                const active = it.value === value;
                return (
                    <button
                        key={it.value}
                        onClick={() => onChange(it.value)}
                        style={segBtn(active)}
                        type="button"
                    >
                        {it.label}
                    </button>
                );
            })}
        </div>
    );
}

export default function AdminClientes() {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState<string>("");

    const [tenants, setTenants] = useState<TenantRow[]>([]);
    const [query, setQuery] = useState("");

    const [filterSeg, setFilterSeg] = useState<"todos" | Segmento>("todos");
    const [filterStatus, setFilterStatus] = useState<StatusFilter>("todos");

    const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
    const [menuSlug, setMenuSlug] = useState<string | null>(null);
    const [segOpen, setSegOpen] = useState(false);

    const [openCreate, setOpenCreate] = useState(false);
    const [createForm, setCreateForm] = useState({
        name: "",
        segmento: "barbearia" as Segmento,
        phone: "",
        email: "",
        plan: "standard",
        recurringValue: "",
        dueDay: "5",
    });

    const [openEdit, setOpenEdit] = useState(false);
    const [editTarget, setEditTarget] = useState<TenantRow | null>(null);
    const [editForm, setEditForm] = useState({
        name: "",
        segmento: "barbearia" as Segmento,
        phone: "",
        email: "",
    });

    const [openPlan, setOpenPlan] = useState(false);
    const [planTarget, setPlanTarget] = useState<TenantRow | null>(null);
    const [planForm, setPlanForm] = useState({
        plan: "standard",
        recurringValue: "",
        dueDay: "5",
    });

    async function loadTenants() {
        setLoading(true);
        setErr("");

        try {
            const res = await fetch("/api/admin/tenants", {
                cache: "no-store",
                credentials: "include",
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao carregar clientes");
                setTenants([]);
                return;
            }

            setTenants(Array.isArray(data?.tenants) ? data.tenants : []);
        } catch (e: any) {
            setErr(e?.message ?? "Erro de rede");
            setTenants([]);
        } finally {
            setLoading(false);
        }
    }

    async function handleEnterPainel(slug: string) {
        try {
            setErr("");

            const res = await fetch("/api/painel/support-enter", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({ slug }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setErr(data?.error || "Erro ao entrar no painel do cliente.");
                return;
            }

            if (data?.redirect) {
                window.location.href = data.redirect;
                return;
            }

            setErr("Não foi possível abrir o painel do cliente.");
        } catch {
            setErr("Erro ao entrar no painel do cliente.");
        }
    }

    useEffect(() => {
        loadTenants();
    }, []);

    useEffect(() => {
        function onDown(e: MouseEvent) {
            const el = e.target as HTMLElement | null;
            if (!el) return;

            if (!el.closest?.("[data-rowmenu]")) setMenuSlug(null);
            if (!el.closest?.("[data-segmenu]")) setSegOpen(false);
        }

        function onKey(e: KeyboardEvent) {
            if (e.key === "Escape") {
                setMenuSlug(null);
                setSegOpen(false);
            }
        }

        window.addEventListener("mousedown", onDown);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("keydown", onKey);
        };
    }, []);

    const counts = useMemo(() => {
        let ativos = 0;
        let desativados = 0;

        for (const t of tenants) {
            const site = t.siteConfigJson ?? {};
            if (isActiveFromSite(site)) ativos++;
            else desativados++;
        }

        return { total: tenants.length, ativos, desativados };
    }, [tenants]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        return tenants.filter((t) => {
            const site = t.siteConfigJson ?? {};
            const seg = getSegFromSite(site);
            const active = isActiveFromSite(site);

            if (filterSeg !== "todos" && seg !== filterSeg) return false;
            if (filterStatus === "ativos" && !active) return false;
            if (filterStatus === "desativados" && active) return false;

            if (!q) return true;

            return (
                String(t.name ?? "").toLowerCase().includes(q) ||
                String(t.slug ?? "").toLowerCase().includes(q)
            );
        });
    }, [tenants, query, filterSeg, filterStatus]);

    async function patchTenant(slug: string, payload: any) {
        const safeSlug = String(slug ?? "").trim();
        if (!safeSlug) throw new Error("SLUG_REQUIRED");

        const res = await fetch(`/api/admin/tenants/${encodeURIComponent(safeSlug)}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({ slug: safeSlug, ...payload }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error ?? "Falha ao salvar");
        return data;
    }

    async function toggleActive(t: TenantRow) {
        try {
            setErr("");
            const site = t.siteConfigJson ?? {};
            const current = isActiveFromSite(site);
            const next = !current;

            const newSite = { ...site, adminActive: next };

            await patchTenant(t.slug, {
                name: t.name,
                businessType:
                    t.businessType ?? businessTypeBySegmento(getSegFromSite(site)),
                siteConfigJson: newSite,
            });

            await loadTenants();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao ativar/desativar");
        }
    }

    async function createTenant() {
        setErr("");

        const name = createForm.name.trim();
        if (!name) {
            setErr("Preencha o nome do estabelecimento.");
            return;
        }

        const slug = slugify(name);
        if (!slug) {
            setErr("Não consegui gerar o slug. Tente outro nome.");
            return;
        }

        const recurring = Number(String(createForm.recurringValue).replace(",", "."));
        const dueDay = Number(createForm.dueDay);

        const siteConfigJson = {
            segmento: createForm.segmento,
            adminActive: true,
            adminContact: {
                phone: createForm.phone.trim(),
                email: createForm.email.trim(),
            },
            adminBilling: {
                plan: createForm.plan,
                recurringValue: Number.isFinite(recurring) ? recurring : 0,
                dueDay: Number.isFinite(dueDay) ? dueDay : 5,
                status: "em_dia",
            },
        };

        try {
            const res = await fetch("/api/admin/tenants", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                    slug,
                    name,
                    segmento: createForm.segmento,
                    businessType: businessTypeBySegmento(createForm.segmento),
                    siteConfigJson,
                    themeJson: { primary: "#22c55e" },
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setErr(data?.error ?? "Falha ao criar cliente");
                return;
            }

            setOpenCreate(false);
            await loadTenants();
            router.push(editorPathBySegmento(createForm.segmento, slug));
        } catch (e: any) {
            setErr(e?.message ?? "Erro de rede ao criar");
        }
    }

    function openEditCadastro(t: TenantRow) {
        const site = t.siteConfigJson ?? {};
        const seg = getSegFromSite(site);

        setEditTarget(t);
        setEditForm({
            name: t.name ?? "",
            segmento: seg,
            phone: String(site?.adminContact?.phone ?? ""),
            email: String(site?.adminContact?.email ?? ""),
        });
        setOpenEdit(true);
    }

    async function saveEditCadastro() {
        if (!editTarget) return;

        try {
            setErr("");

            const name = editForm.name.trim();
            if (!name) {
                setErr("Nome do estabelecimento é obrigatório.");
                return;
            }

            const oldSite = editTarget.siteConfigJson ?? {};
            const mergedSite = {
                ...oldSite,
                segmento: editForm.segmento,
                adminContact: {
                    phone: editForm.phone.trim(),
                    email: editForm.email.trim(),
                },
            };

            const businessType = businessTypeBySegmento(editForm.segmento);

            await patchTenant(editTarget.slug, {
                name,
                businessType,
                siteConfigJson: mergedSite,
            });

            setOpenEdit(false);
            await loadTenants();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao salvar cadastro");
        }
    }

    function openPlano(t: TenantRow) {
        const site = t.siteConfigJson ?? {};
        const billing = site?.adminBilling ?? {};

        setPlanTarget(t);
        setPlanForm({
            plan: String(billing?.plan ?? "standard"),
            recurringValue: String(billing?.recurringValue ?? ""),
            dueDay: String(billing?.dueDay ?? "5"),
        });
        setOpenPlan(true);
    }

    async function savePlano() {
        if (!planTarget) return;

        try {
            setErr("");

            const oldSite = planTarget.siteConfigJson ?? {};
            const recurring = Number(String(planForm.recurringValue).replace(",", "."));
            const dueDay = Number(planForm.dueDay);

            const mergedSite = {
                ...oldSite,
                adminBilling: {
                    ...(oldSite?.adminBilling ?? {}),
                    plan: planForm.plan,
                    recurringValue: Number.isFinite(recurring) ? recurring : 0,
                    dueDay: Number.isFinite(dueDay) ? dueDay : 5,
                },
            };

            await patchTenant(planTarget.slug, {
                name: planTarget.name,
                businessType:
                    planTarget.businessType ??
                    businessTypeBySegmento(getSegFromSite(oldSite)),
                siteConfigJson: mergedSite,
            });

            setOpenPlan(false);
            await loadTenants();
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao salvar plano");
        }
    }

    return (
        <div style={page}>
            <section style={hero}>
                <div style={heroTop}>
                    <div>
                        <div style={eyebrow}>Gestão</div>
                        <h2 style={heroTitle}>Clientes</h2>
                        <p style={heroDesc}>
                            Crie, filtre, acompanhe e navegue para edição ou painel do cliente.
                        </p>
                    </div>

                    <button onClick={() => setOpenCreate(true)} style={softButton()} type="button">
                        + Criar cliente
                    </button>
                </div>

                <div style={heroStats} className="clientes-stats">
                    <MiniStat
                        label="Total"
                        value={loading ? "—" : String(counts.total)}
                    />
                    <MiniStat
                        label="Ativos"
                        value={loading ? "—" : String(counts.ativos)}
                        emphasis="green"
                    />
                    <MiniStat
                        label="Desativados"
                        value={loading ? "—" : String(counts.desativados)}
                        emphasis="danger"
                    />
                    <MiniStat
                        label="No filtro"
                        value={loading ? "—" : String(filtered.length)}
                    />
                </div>
            </section>

            <section style={filtersCard}>
                <div style={filtersTopRow} className="clientes-filters-top">
                    <input
                        placeholder="Buscar por nome ou slug..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        style={inputStyle}
                    />

                    <div style={{ position: "relative" }} data-segmenu>
                        <button
                            type="button"
                            onClick={() => setSegOpen((v) => !v)}
                            style={ghostSelectBtn}
                            aria-expanded={segOpen}
                        >
                            {segLabel(filterSeg)}
                            <span style={{ opacity: 0.7, marginLeft: 8 }}>▾</span>
                        </button>

                        {segOpen ? (
                            <div style={segMenuBox}>
                                {(
                                    ["todos", "barbearia", "odonto", "casa_festas", "salao"] as const
                                ).map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => {
                                            setFilterSeg(v as any);
                                            setSegOpen(false);
                                        }}
                                        style={segMenuItem(v === filterSeg)}
                                    >
                                        {segLabel(v as any)}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <button onClick={loadTenants} style={softButton("neutral")} type="button">
                        Recarregar
                    </button>
                </div>

                <div style={filtersBottomRow}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <div style={{ opacity: 0.7, fontSize: 12.5, fontWeight: 900 }}>Status</div>

                        <Segmented
                            value={filterStatus}
                            onChange={(v) => setFilterStatus(v as StatusFilter)}
                            items={[
                                { value: "todos", label: `Todos (${counts.total})` },
                                { value: "ativos", label: `Ativos (${counts.ativos})` },
                                { value: "desativados", label: `Desativados (${counts.desativados})` },
                            ]}
                        />
                    </div>

                    <div style={{ opacity: 0.62, fontSize: 12.5 }}>
                        {loading ? "Carregando…" : `${filtered.length} cliente(s) no filtro`}
                    </div>
                </div>
            </section>

            {err ? (
                <div style={errorCard}>
                    <b>Erro:</b> {err}
                    <div style={{ marginTop: 8, opacity: 0.78, fontSize: 12.5 }}>
                        Dica: confirme se você está logado no master login e se as rotas
                        <code> /api/admin/* </code>
                        já estão validadas por sessão master.
                    </div>
                </div>
            ) : null}

            <section style={sectionBox}>
                <SectionHeader
                    eyebrow="Lista"
                    title="Base de clientes"
                    description="Visual premium da carteira cadastrada."
                />

                {loading ? <div style={emptyText}>Carregando...</div> : null}
                {!loading && filtered.length === 0 ? (
                    <div style={emptyText}>Nenhum cliente encontrado.</div>
                ) : null}

                <div style={listWrap}>
                    {filtered.map((t) => {
                        const site = t.siteConfigJson ?? {};
                        const seg = getSegFromSite(site);
                        const active = isActiveFromSite(site);
                        const billing = site?.adminBilling ?? {};
                        const contact = site?.adminContact ?? {};

                        const expanded = expandedSlug === t.slug;
                        const menuOpen = menuSlug === t.slug;

                        return (
                            <div
                                key={t.id}
                                style={{
                                    ...clientCard,
                                    ...(expanded || menuOpen ? clientCardActive : {}),
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div style={clientHeader}>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={clientName}>{t.name}</div>
                                            <div style={clientSlug}>slug: {t.slug}</div>
                                        </div>

                                        <div style={clientBadges}>
                                            <span style={statusBadge(active ? "active" : "inactive")}>
                                                {active ? "Ativo" : "Desativado"}
                                            </span>
                                            <span style={segmentBadgeStyle()}>
                                                {segmentDisplay(seg)}
                                            </span>
                                        </div>
                                    </div>

                                    <div style={clientMeta}>
                                        <span>
                                            plano: <b style={{ color: "white" }}>{billing?.plan ?? "—"}</b>
                                        </span>
                                        <span style={dot}>•</span>
                                        <span>
                                            recorrência:{" "}
                                            <b style={{ color: "white" }}>
                                                R$ {moneyBR(billing?.recurringValue ?? 0)}
                                            </b>
                                        </span>
                                        <span style={dot}>•</span>
                                        <span>
                                            venc.: <b style={{ color: "white" }}>dia {billing?.dueDay ?? 5}</b>
                                        </span>
                                    </div>

                                    {expanded ? (
                                        <div style={expandBox}>
                                            <div style={expandGrid} className="clientes-expand-grid">
                                                <InfoBlock
                                                    label="Contato"
                                                    value={`${contact?.phone ? contact.phone : "—"} ${contact?.email ? `• ${contact.email}` : "• —"}`}
                                                />
                                                <InfoBlock
                                                    label="Segmento"
                                                    value={segmentDisplay(seg)}
                                                />
                                                <InfoBlock
                                                    label="Status do acesso"
                                                    value={active ? "Liberado" : "Bloqueado"}
                                                />
                                                <InfoBlock
                                                    label="Observação"
                                                    value="Quando desativado, o Booking deve bloquear acesso."
                                                />
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                                <div style={actionsWrap}>
                                    <button
                                        type="button"
                                        onClick={() => handleEnterPainel(t.slug)}
                                        style={primaryActionBtn}
                                    >
                                        Acessar painel
                                    </button>

                                    <div style={secondaryActions}>
                                        <a
                                            href={`/t/${t.slug}/booking`}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={secondaryActionBtn}
                                        >
                                            Site
                                        </a>

                                        <button
                                            type="button"
                                            onClick={() => setExpandedSlug(expanded ? null : t.slug)}
                                            style={secondaryActionBtn}
                                            title="Ver detalhes"
                                        >
                                            {expanded ? "Fechar" : "Detalhes"}
                                        </button>

                                        <div style={{ position: "relative" }} data-rowmenu>
                                            <button
                                                type="button"
                                                onClick={() => setMenuSlug(menuOpen ? null : t.slug)}
                                                style={menuButton}
                                                aria-label="Ações"
                                                aria-expanded={menuOpen}
                                            >
                                                ⋮
                                            </button>

                                            {menuOpen ? (
                                                <div style={menuBox}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuSlug(null);
                                                            openEditCadastro(t);
                                                        }}
                                                        style={menuItem}
                                                    >
                                                        Editar dados
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuSlug(null);
                                                            openPlano(t);
                                                        }}
                                                        style={menuItem}
                                                    >
                                                        Plano
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuSlug(null);
                                                            toggleActive(t);
                                                        }}
                                                        style={menuItem}
                                                    >
                                                        {active ? "Desativar" : "Ativar"}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuSlug(null);
                                                            router.push(editorPathBySegmento(seg, t.slug));
                                                        }}
                                                        style={menuItem}
                                                    >
                                                        Editar site
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuSlug(null);
                                                            handleEnterPainel(t.slug);
                                                        }}
                                                        style={menuItem}
                                                    >
                                                        Entrar no painel
                                                    </button>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                            </div>
                        );
                    })}
                </div>
            </section>

            {openCreate ? (
                <Modal title="Criar cliente" onClose={() => setOpenCreate(false)}>
                    <Field label="Nome do estabelecimento">
                        <input
                            value={createForm.name}
                            onChange={(e) =>
                                setCreateForm({ ...createForm, name: e.target.value })
                            }
                            style={inputStyle}
                        />
                    </Field>

                    <Field label="Segmento">
                        <select
                            value={createForm.segmento}
                            onChange={(e) =>
                                setCreateForm({
                                    ...createForm,
                                    segmento: e.target.value as Segmento,
                                })
                            }
                            style={selectStyle}
                        >
                            <option value="barbearia">Barbearia</option>
                            <option value="odonto">Clínica odontológica</option>
                            <option value="casa_festas">Casa de festas</option>
                            <option value="salao">Salão de beleza</option>
                        </select>
                    </Field>

                    <div style={formGridTwo} className="clientes-modal-grid-two">
                        <Field label="Número / WhatsApp">
                            <input
                                value={createForm.phone}
                                onChange={(e) =>
                                    setCreateForm({ ...createForm, phone: e.target.value })
                                }
                                style={inputStyle}
                            />
                        </Field>
                        <Field label="E-mail">
                            <input
                                value={createForm.email}
                                onChange={(e) =>
                                    setCreateForm({ ...createForm, email: e.target.value })
                                }
                                style={inputStyle}
                            />
                        </Field>
                    </div>

                    <div style={formGridThree} className="clientes-modal-grid-three">
                        <Field label="Plano atual">
                            <select
                                value={createForm.plan}
                                onChange={(e) =>
                                    setCreateForm({ ...createForm, plan: e.target.value })
                                }
                                style={selectStyle}
                            >
                                <option value="standard">Standard</option>
                                <option value="gold">Gold</option>
                                <option value="black">Black Edition</option>
                            </select>
                        </Field>
                        <Field label="Valor da recorrência (R$)">
                            <input
                                value={createForm.recurringValue}
                                onChange={(e) =>
                                    setCreateForm({
                                        ...createForm,
                                        recurringValue: e.target.value,
                                    })
                                }
                                style={inputStyle}
                                placeholder="Ex: 129,90"
                            />
                        </Field>
                        <Field label="Dia do vencimento">
                            <input
                                value={createForm.dueDay}
                                onChange={(e) =>
                                    setCreateForm({ ...createForm, dueDay: e.target.value })
                                }
                                style={inputStyle}
                                placeholder="Ex: 5"
                            />
                        </Field>
                    </div>

                    <button onClick={createTenant} style={softButton("green")} type="button">
                        Criar e editar →
                    </button>
                </Modal>
            ) : null}

            {openEdit ? (
                <Modal title="Editar dados de cadastro" onClose={() => setOpenEdit(false)}>
                    <Field label="Nome do estabelecimento">
                        <input
                            value={editForm.name}
                            onChange={(e) =>
                                setEditForm({ ...editForm, name: e.target.value })
                            }
                            style={inputStyle}
                        />
                    </Field>

                    <Field label="Segmento">
                        <select
                            value={editForm.segmento}
                            onChange={(e) =>
                                setEditForm({
                                    ...editForm,
                                    segmento: e.target.value as Segmento,
                                })
                            }
                            style={selectStyle}
                        >
                            <option value="barbearia">Barbearia</option>
                            <option value="odonto">Clínica odontológica</option>
                            <option value="casa_festas">Casa de festas</option>
                            <option value="salao">Salão de beleza</option>
                        </select>
                    </Field>

                    <div style={formGridTwo} className="clientes-modal-grid-two">
                        <Field label="Número / WhatsApp">
                            <input
                                value={editForm.phone}
                                onChange={(e) =>
                                    setEditForm({ ...editForm, phone: e.target.value })
                                }
                                style={inputStyle}
                            />
                        </Field>
                        <Field label="E-mail">
                            <input
                                value={editForm.email}
                                onChange={(e) =>
                                    setEditForm({ ...editForm, email: e.target.value })
                                }
                                style={inputStyle}
                            />
                        </Field>
                    </div>

                    <button onClick={saveEditCadastro} style={softButton("green")} type="button">
                        Salvar dados
                    </button>
                </Modal>
            ) : null}

            {openPlan ? (
                <Modal title="Plano e cobrança" onClose={() => setOpenPlan(false)}>
                    <Field label="Plano atual">
                        <select
                            value={planForm.plan}
                            onChange={(e) =>
                                setPlanForm({ ...planForm, plan: e.target.value })
                            }
                            style={selectStyle}
                        >
                            <option value="standard">Standard</option>
                            <option value="gold">Gold</option>
                            <option value="black">Black Edition</option>
                        </select>
                    </Field>

                    <div style={formGridTwo} className="clientes-modal-grid-two">
                        <Field label="Valor da recorrência (R$)">
                            <input
                                value={planForm.recurringValue}
                                onChange={(e) =>
                                    setPlanForm({
                                        ...planForm,
                                        recurringValue: e.target.value,
                                    })
                                }
                                style={inputStyle}
                                placeholder="Ex: 129,90"
                            />
                        </Field>
                        <Field label="Dia do vencimento">
                            <input
                                value={planForm.dueDay}
                                onChange={(e) =>
                                    setPlanForm({ ...planForm, dueDay: e.target.value })
                                }
                                style={inputStyle}
                                placeholder="Ex: 5"
                            />
                        </Field>
                    </div>

                    <button onClick={savePlano} style={softButton("green")} type="button">
                        Salvar plano
                    </button>
                </Modal>
            ) : null}

            <style jsx global>{`
                @media (max-width: 1100px) {
                    .clientes-filters-top {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 900px) {
                    .clientes-stats {
                        grid-template-columns: 1fr 1fr !important;
                    }

                    .clientes-expand-grid {
                        grid-template-columns: 1fr !important;
                    }

                    .clientes-modal-grid-three {
                        grid-template-columns: 1fr !important;
                    }
                }

                @media (max-width: 640px) {
                    .clientes-stats,
                    .clientes-modal-grid-two {
                        grid-template-columns: 1fr !important;
                    }
                }
            `}</style>
        </div>
    );
}

/* ========================= Components ========================= */

function MiniStat({
    label,
    value,
    emphasis = "neutral",
}: {
    label: string;
    value: string;
    emphasis?: "neutral" | "green" | "danger";
}) {
    const extra =
        emphasis === "green"
            ? {
                border: "1px solid rgba(34,197,94,0.16)",
                background: "rgba(34,197,94,0.05)",
            }
            : emphasis === "danger"
                ? {
                    border: "1px solid rgba(248,113,113,0.16)",
                    background: "rgba(248,113,113,0.05)",
                }
                : {};

    return (
        <div style={{ ...miniStatCard, ...extra }}>
            <div style={miniStatLabel}>{label}</div>
            <div style={miniStatValue}>{value}</div>
        </div>
    );
}

function InfoBlock({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div style={infoBlock}>
            <div style={infoLabel}>{label}</div>
            <div style={infoValue}>{value}</div>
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
            <span style={{ fontSize: 13, opacity: 0.8 }}>{label}</span>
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
                <div style={{ marginTop: 14, display: "grid", gap: 12 }}>{children}</div>
            </div>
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
        <div style={sectionHeader}>
            <div style={{ minWidth: 0 }}>
                <div style={sectionEyebrow}>{eyebrow}</div>
                <div style={sectionTitle}>{title}</div>
                {description ? <div style={sectionDesc}>{description}</div> : null}
            </div>
        </div>
    );
}

/* ========================= Styles ========================= */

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

const heroStats: React.CSSProperties = {
    marginTop: 16,
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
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

const filtersTopRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 240px auto",
    gap: 12,
    alignItems: "center",
};

const filtersBottomRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
    flexWrap: "wrap",
};

const sectionBox: React.CSSProperties = {
    borderRadius: 20,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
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

const clientCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.07)",
    background: "rgba(255,255,255,0.025)",
    padding: 14,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 14,
    alignItems: "start",
    transition: "all 180ms ease",
};

const clientCardActive: React.CSSProperties = {
    border: "1px solid rgba(34,197,94,0.14)",
    background: "rgba(34,197,94,0.04)",
};

const clientHeader: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "flex-start",
    flexWrap: "wrap",
};

const clientName: React.CSSProperties = {
    fontWeight: 1000,
    fontSize: 19,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    letterSpacing: -0.3,
};

const clientSlug: React.CSSProperties = {
    marginTop: 6,
    fontSize: 12.5,
    color: "rgba(226,232,240,0.62)",
};

const clientBadges: React.CSSProperties = {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "flex-end",
};

const clientMeta: React.CSSProperties = {
    marginTop: 10,
    opacity: 0.78,
    fontSize: 12.5,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
};

const dot: React.CSSProperties = {
    opacity: 0.35,
    padding: "0 6px",
};

const expandBox: React.CSSProperties = {
    marginTop: 12,
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.06)",
    background: "rgba(255,255,255,0.025)",
    padding: 12,
};

const expandGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
};

const infoBlock: React.CSSProperties = {
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.05)",
    background: "rgba(255,255,255,0.02)",
    padding: 12,
};

const infoLabel: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: 1,
    color: "rgba(148,163,184,0.72)",
};

const infoValue: React.CSSProperties = {
    marginTop: 8,
    fontSize: 13,
    color: "rgba(255,255,255,0.92)",
    lineHeight: 1.45,
};

const actionsWrap: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 10,
    minWidth: 190,
};

const secondaryActions: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    flexWrap: "wrap",
};

const primaryActionBtn: React.CSSProperties = {
    height: 38,
    padding: "0 14px",
    borderRadius: 10,
    border: "2px solid rgba(34,197,94,0.20)",
    background: "linear-gradient(180deg, rgba(39, 39, 39, 0.94), rgba(0, 0, 0, 0.88))",
    color: "#fafafa",
    cursor: "pointer",
    fontWeight: 950,
    fontSize: 12.5,
    whiteSpace: "nowrap",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
};

const secondaryActionBtn: React.CSSProperties = {
    height: 34,
    padding: "0 12px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "rgba(255,255,255,0.92)",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
    whiteSpace: "nowrap",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    textDecoration: "none",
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
    width: "min(860px, 96vw)",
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

const menuButton: React.CSSProperties = {
    width: 34,
    height: 34,
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
};

const menuBox: React.CSSProperties = {
    position: "absolute",
    right: 0,
    top: 40,
    background: "rgba(8,14,25,0.99)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 14,
    padding: 8,
    display: "grid",
    gap: 6,
    zIndex: 10,
    minWidth: 180,
};

const menuItem: React.CSSProperties = {
    padding: "9px 10px",
    borderRadius: 10,
    border: "none",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    cursor: "pointer",
    textAlign: "left",
    fontWeight: 900,
};

const segWrap: React.CSSProperties = {
    display: "inline-flex",
    gap: 0,
    borderRadius: 999,
    padding: 3,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.03)",
};

function segBtn(active: boolean): React.CSSProperties {
    return {
        height: 30,
        padding: "0 12px",
        borderRadius: 999,
        border: "none",
        cursor: "pointer",
        fontWeight: 900,
        fontSize: 12,
        letterSpacing: 0.2,
        color: active ? "#05210f" : "rgba(255,255,255,0.88)",
        background: active
            ? "linear-gradient(180deg, rgba(34,197,94,0.94), rgba(22,163,74,0.88))"
            : "transparent",
    };
}

const ghostSelectBtn: React.CSSProperties = {
    height: 40,
    width: "100%",
    padding: "0 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(255,255,255,0.04)",
    color: "rgba(255,255,255,0.92)",
    cursor: "pointer",
    fontWeight: 900,
    textAlign: "left",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
};

const segMenuBox: React.CSSProperties = {
    position: "absolute",
    top: 44,
    right: 0,
    width: "min(320px, 92vw)",
    background: "rgba(8,14,25,0.99)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 14,
    padding: 8,
    display: "grid",
    gap: 6,
    zIndex: 20,
};

function segMenuItem(active: boolean): React.CSSProperties {
    return {
        padding: "10px 10px",
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,0.06)",
        background: active ? "rgba(34,197,94,0.10)" : "rgba(255,255,255,0.04)",
        color: "rgba(255,255,255,0.92)",
        cursor: "pointer",
        textAlign: "left",
        fontWeight: 900,
    };
}