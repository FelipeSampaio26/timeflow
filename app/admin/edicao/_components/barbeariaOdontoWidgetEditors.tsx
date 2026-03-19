"use client";

import React, { useMemo } from "react";
import { commonWidgetEditors } from "./commonWidgetEditors";

/**
 * Editor exclusivo para BARBEARIA / ODONTO
 * (não afeta salão nem casa de festas)
 */

type Plan = {
    id: string;
    name: string;
    price: number;
    bookingsPerMonth: number;
    description?: string;
};

type ServiceItem = {
    id: string;
    name: string;
    price: number;
    description: string;
    durationMin?: number | null;
};

type StaffAvailability = {
    intervalMin?: number | null;
    weekly?: Record<string, { start: string; end: string }[]>;
};

type StaffItem = {
    id: string;
    name: string;
    photoUrl: string;
    active: boolean;
    availability?: StaffAvailability;
};

function uid(prefix = "id") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}

function toNum(v: any, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function clampColor(v: any, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function slugifyId(input: string) {
    const s = String(input ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
    return s || `id_${Date.now()}`;
}

/* =========================
UI mini components
========================= */

function Input({
    label,
    value,
    onChange,
    placeholder,
    type = "text",
}: {
    label: string;
    value: string | number;
    onChange: (v: string) => void;
    placeholder?: string;
    type?: "text" | "number";
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <input
                type={type}
                value={value as any}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                style={inputStyle}
            />
        </label>
    );
}

function TextArea({
    label,
    value,
    onChange,
    placeholder,
    rows = 5,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    rows?: number;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <textarea
                value={value}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                rows={rows}
                style={textAreaStyle}
            />
        </label>
    );
}

function MiniBtn({
    children,
    onClick,
    variant = "ghost",
    disabled,
}: {
    children: React.ReactNode;
    onClick: () => void;
    variant?: "ghost" | "primary" | "danger";
    disabled?: boolean;
}) {
    const base: React.CSSProperties = {
        padding: "10px 12px",
        borderRadius: 14,
        fontWeight: 950,
        cursor: disabled ? "not-allowed" : "pointer",
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.22)",
        color: "white",
        opacity: disabled ? 0.6 : 0.98,
    };

    const v: Record<string, React.CSSProperties> = {
        ghost: base,
        primary: {
            ...base,
            background: "rgba(34,197,94,0.22)",
            border: "1px solid rgba(34,197,94,0.35)",
        },
        danger: {
            ...base,
            background: "rgba(248,113,113,0.16)",
            border: "1px solid rgba(248,113,113,0.30)",
        },
    };

    return (
        <button onClick={onClick} disabled={disabled} style={v[variant]}>
            {children}
        </button>
    );
}

function NumberSelect({
    label,
    value,
    options,
    onChange,
    hint,
}: {
    label: string;
    value: number;
    options: number[];
    onChange: (n: number) => void;
    hint?: string;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <select
                value={String(value)}
                onChange={(e) => onChange(Number(e.target.value))}
                style={{ ...inputStyle, appearance: "none", cursor: "pointer" }}
            >
                {options.map((o) => (
                    <option key={o} value={String(o)}>
                        {o}
                    </option>
                ))}
            </select>
            {hint ? <div style={{ fontSize: 12, opacity: 0.68 }}>{hint}</div> : null}
        </label>
    );
}

/* =========================
Assinatura Tabs (já estava)
========================= */

function AssinaturaTabsEditor({ state, setState }: any) {
    const site = state?.siteConfigJson ?? {};
    const cfg = (site?.assinatura_tabs ?? site?.subscriptions ?? { enabled: false, plans: [] }) as {
        enabled?: boolean;
        plans?: Plan[];
    };

    const enabled = !!cfg.enabled;
    const plans = Array.isArray(cfg.plans) ? cfg.plans : [];

    function setCfg(next: any) {
        setState((s: any) => ({
            ...s,
            siteConfigJson: {
                ...(s.siteConfigJson ?? {}),
                assinatura_tabs: next,
            },
        }));
    }

    function addPlan() {
        const next: Plan = {
            id: uid("pl"),
            name: "Plano mensal",
            price: 0,
            bookingsPerMonth: 3,
            description: "",
        };
        setCfg({ enabled, plans: [...plans, next] });
    }

    function updatePlan(id: string, patch: Partial<Plan>) {
        setCfg({
            enabled,
            plans: plans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        });
    }

    function removePlan(id: string) {
        setCfg({ enabled, plans: plans.filter((p) => p.id !== id) });
    }

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={panelCard}>
                <div style={{ fontWeight: 1000 }}>Aba “Assinatura” no Booking</div>

                <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
                    <input type="checkbox" checked={enabled} onChange={(e) => setCfg({ enabled: e.target.checked, plans })} />
                    <span style={{ opacity: 0.9 }}>Ativar aba de assinatura (se desligar, o booking esconde a aba)</span>
                </label>

                <div style={{ fontSize: 12, opacity: 0.72 }}>
                    Dica: além do toggle, você também pode “tirar” removendo o widget da página 1 no bookingFlow.
                </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <div style={{ fontWeight: 1000 }}>Planos</div>
                <MiniBtn onClick={addPlan} variant="primary">
                    + Adicionar plano
                </MiniBtn>
            </div>

            {plans.length === 0 ? (
                <div style={{ opacity: 0.78, fontSize: 13 }}>Nenhum plano cadastrado.</div>
            ) : (
                <div style={{ display: "grid", gap: 12 }}>
                    {plans.map((p) => (
                        <div key={p.id} style={panelCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                                <div style={{ fontWeight: 1000 }}>{p.name || "Plano"}</div>
                                <MiniBtn onClick={() => removePlan(p.id)} variant="danger">
                                    Remover
                                </MiniBtn>
                            </div>

                            <Input
                                label="Nome do plano"
                                value={p.name}
                                onChange={(v) => updatePlan(p.id, { name: v })}
                                placeholder="Plano mensal"
                            />

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                <Input
                                    label="Preço mensal (R$)"
                                    type="number"
                                    value={p.price}
                                    onChange={(v) => updatePlan(p.id, { price: toNum(v, 0) })}
                                />
                                <Input
                                    label="Agendamentos por mês"
                                    type="number"
                                    value={p.bookingsPerMonth}
                                    onChange={(v) => updatePlan(p.id, { bookingsPerMonth: Math.max(1, toNum(v, 1)) })}
                                />
                            </div>

                            <TextArea
                                label="Descrição"
                                value={p.description ?? ""}
                                onChange={(v) => updatePlan(p.id, { description: v })}
                                placeholder="Ex: Inclui barba + cabelo, prioridade na agenda..."
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

/* =========================
NOVO: Profissional c/ Foto (como antigo)
========================= */

function ProfissionalComFotoEditor({ state, setState }: any) {
    const site = state?.siteConfigJson ?? {};
    const calendar = site?.calendar ?? {};
    const fallbackInterval = Number.isFinite(Number(calendar?.intervalMin)) ? Number(calendar.intervalMin) : 30;

    const staff: StaffItem[] = Array.isArray(site?.staff)
        ? site.staff.map((p: any) => ({
            id: safeStr(p?.id) || uid("staff"),
            name: safeStr(p?.name) || "Profissional",
            photoUrl: safeStr(p?.photoUrl),
            active: p?.active === false ? false : true,
            availability: p?.availability && typeof p.availability === "object" ? p.availability : { intervalMin: fallbackInterval, weekly: {} },
        }))
        : [];

    function setStaff(next: StaffItem[]) {
        setState((s: any) => ({
            ...s,
            siteConfigJson: {
                ...(s.siteConfigJson ?? {}),
                staff: next.map((p) => ({
                    id: safeStr(p.id) || slugifyId(p.name),
                    name: safeStr(p.name) || "Profissional",
                    photoUrl: safeStr(p.photoUrl),
                    active: p.active !== false,
                    availability: p.availability ?? { intervalMin: fallbackInterval, weekly: {} },
                })),
            },
        }));
    }

    function addStaff() {
        const next: StaffItem = {
            id: uid("staff"),
            name: "Novo profissional",
            photoUrl: "",
            active: true,
            availability: { intervalMin: fallbackInterval, weekly: {} },
        };
        setStaff([...staff, next]);
    }

    function update(id: string, patch: Partial<StaffItem>) {
        setStaff(staff.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    }

    function remove(id: string) {
        setStaff(staff.filter((p) => p.id !== id));
    }

    function setWeeklyJson(id: string, jsonText: string) {
        // weekly é opcional. Se o JSON quebrar, a gente NÃO salva.
        try {
            const v = jsonText.trim() ? JSON.parse(jsonText) : {};
            update(id, { availability: { ...(staff.find((x) => x.id === id)?.availability ?? {}), weekly: v } });
        } catch {
            // silencioso (evita travar o editor)
        }
    }

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Profissionais</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                    Você edita nome, foto, ativo e o <b>intervalo por profissional</b> (se quiser diferente do calendário).
                </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <div style={{ fontWeight: 1000 }}>Lista</div>
                <MiniBtn onClick={addStaff} variant="primary">
                    + Adicionar
                </MiniBtn>
            </div>

            {staff.length === 0 ? (
                <div style={{ fontSize: 13, opacity: 0.78 }}>Nenhum profissional cadastrado.</div>
            ) : (
                <div style={{ display: "grid", gap: 12 }}>
                    {staff.map((p) => {
                        const intervalMin = Number.isFinite(Number(p.availability?.intervalMin)) ? Number(p.availability?.intervalMin) : fallbackInterval;
                        const weeklyObj = p.availability?.weekly ?? {};
                        const weeklyText = useMemo(() => {
                            try {
                                return JSON.stringify(weeklyObj, null, 2);
                            } catch {
                                return "";
                            }
                            // eslint-disable-next-line react-hooks/exhaustive-deps
                        }, [p.id]);

                        return (
                            <div key={p.id} style={panelCard}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                                    <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                                        <div
                                            style={{
                                                width: 40,
                                                height: 40,
                                                borderRadius: 14,
                                                overflow: "hidden",
                                                border: "1px solid rgba(255,255,255,0.12)",
                                                background: "rgba(0,0,0,0.25)",
                                            }}
                                        >
                                            {p.photoUrl ? (
                                                <img src={p.photoUrl} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                            ) : null}
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontWeight: 1000, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                {p.name || "Profissional"}
                                            </div>
                                            <div style={{ fontSize: 12, opacity: 0.72 }}>{p.active ? "Ativo ✅" : "Inativo ❌"}</div>
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                                        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, opacity: 0.9 }}>
                                            <input
                                                type="checkbox"
                                                checked={p.active !== false}
                                                onChange={(e) => update(p.id, { active: e.target.checked })}
                                            />
                                            Ativo
                                        </label>

                                        <MiniBtn onClick={() => remove(p.id)} variant="danger">
                                            Remover
                                        </MiniBtn>
                                    </div>
                                </div>

                                <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
                                    <Input
                                        label="Nome"
                                        value={p.name}
                                        onChange={(v) => update(p.id, { name: v, id: p.id || slugifyId(v) })}
                                        placeholder="João"
                                    />
                                    <Input
                                        label="Foto (URL)"
                                        value={p.photoUrl}
                                        onChange={(v) => update(p.id, { photoUrl: v })}
                                        placeholder="https://..."
                                    />

                                    <NumberSelect
                                        label="Intervalo do calendário para este profissional (min)"
                                        value={intervalMin}
                                        options={[15, 20, 30, 40, 45, 60, 75, 90, 120]}
                                        onChange={(n) => update(p.id, { availability: { ...(p.availability ?? {}), intervalMin: n } })}
                                        hint="Se quiser tudo igual, deixe o mesmo valor do widget Calendário."
                                    />

                                    <div style={hintBox}>
                                        <div style={{ fontWeight: 900, fontSize: 12 }}>Horários disponíveis (weekly) opcional</div>
                                        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                                            Isso é um JSON. Se você não usar, pode deixar vazio. (No booking, a gente lê quando implementar a agenda por profissional.)
                                        </div>
                                    </div>

                                    <TextArea
                                        label="weekly (JSON)"
                                        value={weeklyText}
                                        rows={7}
                                        onChange={(v) => setWeeklyJson(p.id, v)}
                                        placeholder={`{\n  "mon": [{ "start": "09:00", "end": "12:00" }]\n}`}
                                    />
                                    <div style={{ fontSize: 12, opacity: 0.65 }}>
                                        Dica: se colar um JSON inválido, eu não salvo (pra não quebrar seu config).
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/* =========================
NOVO: Serviços (como antigo)
========================= */

function ServicoComValorEditor({ state, setState }: any) {
    const site = state?.siteConfigJson ?? {};

    const services: ServiceItem[] = Array.isArray(site?.services)
        ? site.services.map((s: any) => ({
            id: safeStr(s?.id) || uid("svc"),
            name: safeStr(s?.name) || "Serviço",
            price: Number.isFinite(Number(s?.price)) ? Number(s.price) : 0,
            description: safeStr(s?.description),
            durationMin: Number.isFinite(Number(s?.durationMin)) ? Number(s.durationMin) : 30,
        }))
        : [];

    function setServices(next: ServiceItem[]) {
        setState((st: any) => ({
            ...st,
            siteConfigJson: {
                ...(st.siteConfigJson ?? {}),
                services: next.map((s) => ({
                    id: safeStr(s.id) || slugifyId(s.name),
                    name: safeStr(s.name) || "Serviço",
                    price: Number.isFinite(Number(s.price)) ? Number(s.price) : 0,
                    description: safeStr(s.description),
                    durationMin: Number.isFinite(Number(s.durationMin)) ? Number(s.durationMin) : 30,
                })),
            },
        }));
    }

    function addService() {
        const next: ServiceItem = {
            id: uid("svc"),
            name: "Novo serviço",
            price: 0,
            description: "",
            durationMin: 30,
        };
        setServices([...services, next]);
    }

    function update(id: string, patch: Partial<ServiceItem>) {
        setServices(services.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    }

    function remove(id: string) {
        setServices(services.filter((s) => s.id !== id));
    }

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Serviços</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                    Nome, preço, descrição e duração (duração ajuda em fluxos premium e bloqueios mais inteligentes).
                </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <div style={{ fontWeight: 1000 }}>Lista</div>
                <MiniBtn onClick={addService} variant="primary">
                    + Adicionar
                </MiniBtn>
            </div>

            {services.length === 0 ? (
                <div style={{ fontSize: 13, opacity: 0.78 }}>Nenhum serviço cadastrado.</div>
            ) : (
                <div style={{ display: "grid", gap: 12 }}>
                    {services.map((s) => (
                        <div key={s.id} style={panelCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                                <div style={{ fontWeight: 1000, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {s.name || "Serviço"}
                                </div>
                                <MiniBtn onClick={() => remove(s.id)} variant="danger">
                                    Remover
                                </MiniBtn>
                            </div>

                            <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 10 }}>
                                    <Input
                                        label="Nome"
                                        value={s.name}
                                        onChange={(v) => update(s.id, { name: v, id: s.id || slugifyId(v) })}
                                        placeholder="Corte"
                                    />
                                    <Input
                                        label="Preço (R$)"
                                        type="number"
                                        value={s.price}
                                        onChange={(v) => update(s.id, { price: toNum(v, 0) })}
                                    />
                                </div>

                                <NumberSelect
                                    label="Duração (min)"
                                    value={Number.isFinite(Number(s.durationMin)) ? Number(s.durationMin) : 30}
                                    options={[15, 20, 30, 40, 45, 50, 60, 75, 90, 120]}
                                    onChange={(n) => update(s.id, { durationMin: n })}
                                    hint="Ex: corte 30, barba 30, corte+barba 60."
                                />

                                <TextArea
                                    label="Descrição"
                                    value={s.description}
                                    onChange={(v) => update(s.id, { description: v })}
                                    rows={4}
                                    placeholder="Descrição do serviço..."
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

/* =========================
NOVO: Calendário (como antigo)
========================= */

function CalendarioEditor({ state, setState }: any) {
    const site = state?.siteConfigJson ?? {};
    const themeColors = site?.themeColors ?? {};
    const calendarColors = themeColors?.calendar ?? {};

    const intervalMin = Number.isFinite(Number(site?.calendar?.intervalMin)) ? Number(site.calendar.intervalMin) : 30;

    const number = clampColor(calendarColors?.number, "#E5E7EB");
    const selected = clampColor(calendarColors?.selected, clampColor(themeColors?.primary, "#22c55e"));

    function setCalendar(next: { intervalMin: number }) {
        setState((s: any) => ({
            ...s,
            siteConfigJson: {
                ...(s.siteConfigJson ?? {}),
                calendar: { ...(s.siteConfigJson?.calendar ?? {}), ...next },
            },
        }));
    }

    function setCalendarColors(next: { number?: string; selected?: string }) {
        setState((s: any) => ({
            ...s,
            siteConfigJson: {
                ...(s.siteConfigJson ?? {}),
                themeColors: {
                    ...(s.siteConfigJson?.themeColors ?? {}),
                    calendar: {
                        ...((s.siteConfigJson?.themeColors ?? {})?.calendar ?? {}),
                        ...next,
                    },
                },
            },
        }));
    }

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Calendário</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                    Intervalo (30/45/60...) + cores do calendário.
                </div>
            </div>

            <NumberSelect
                label="Intervalo do calendário (min)"
                value={intervalMin}
                options={[15, 20, 30, 40, 45, 60, 75, 90, 120]}
                onChange={(n) => setCalendar({ intervalMin: n })}
                hint="Ex: 30 = horários de 30 em 30."
            />

            <div style={panelCard}>
                <div style={{ fontWeight: 1000, marginBottom: 10 }}>Cores do calendário</div>

                <div style={{ display: "grid", gap: 10 }}>
                    <label style={{ display: "grid", gap: 8 }}>
                        <span style={{ fontSize: 12, opacity: 0.78 }}>Cor dos números (dias)</span>
                        <div style={{ display: "grid", gridTemplateColumns: "44px 1fr", gap: 10, alignItems: "center" }}>
                            <input
                                type="color"
                                value={number}
                                onChange={(e) => setCalendarColors({ number: e.target.value })}
                                style={colorPickerStyle}
                            />
                            <div style={chipStyle}>
                                <span style={{ fontSize: 12, opacity: 0.92 }}>{number}</span>
                                <span style={{ width: 10, height: 10, borderRadius: 999, background: number, display: "inline-block" }} />
                            </div>
                        </div>
                    </label>

                    <label style={{ display: "grid", gap: 8 }}>
                        <span style={{ fontSize: 12, opacity: 0.78 }}>Cor da seleção</span>
                        <div style={{ display: "grid", gridTemplateColumns: "44px 1fr", gap: 10, alignItems: "center" }}>
                            <input
                                type="color"
                                value={selected}
                                onChange={(e) => setCalendarColors({ selected: e.target.value })}
                                style={colorPickerStyle}
                            />
                            <div style={chipStyle}>
                                <span style={{ fontSize: 12, opacity: 0.92 }}>{selected}</span>
                                <span style={{ width: 10, height: 10, borderRadius: 999, background: selected, display: "inline-block" }} />
                            </div>
                        </div>
                    </label>
                </div>
            </div>
        </div>
    );
}

/* =========================
EXPORT REGISTRY
========================= */

export const barbeariaOdontoWidgetEditors = {
    ...commonWidgetEditors,

    // ✅ widgets “antigos” agora dentro do registry novo
    profissional_com_foto: ProfissionalComFotoEditor,
    servico_com_valor: ServicoComValorEditor,
    calendario: CalendarioEditor,

    // ✅ assinatura
    assinatura_tabs: AssinaturaTabsEditor,
};

/* =========================
Styles
========================= */

const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    minWidth: 0,
};

const textAreaStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    resize: "vertical",
    minWidth: 0,
};

const hintBox: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 12,
};

const panelCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    padding: 12,
    display: "grid",
    gap: 10,
};

const colorPickerStyle: React.CSSProperties = {
    width: 44,
    height: 34,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.20)",
    cursor: "pointer",
};

const chipStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.20)",
};