"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type Booking = {
    id: string;
    tenantSlug: string;
    dateISO: string; // YYYY-MM-DD
    time: string; // HH:mm
    serviceName: string;
    staffName: string;
    customerName: string;
    customerPhone: string;
    paymentStatus: string; // PAGO | PENDENTE | ...
    serviceValue: number; // em reais
};

type TenantMeta = {
    segmento?: string; // "barbearia" | "salao" | "odonto" | "casa_festas"
};

type Props = {
    tenant: string;
    segment: string;
    initialBookings: Booking[];
};

function normalizeBooking(raw: any): Booking | null {
    if (!raw) return null;

    const tenantSlug = String(raw.tenantSlug ?? raw.tenant_slug ?? "");
    const dateISO = String(raw.dateISO ?? raw.date_iso ?? "");
    const time = String(raw.time ?? "");

    const priceRaw =
        raw.serviceValue ??
        raw.service_value ??
        raw.servicePrice ??
        raw.service_price ??
        raw.price ??
        raw.total ??
        0;

    const n = Number(String(priceRaw ?? 0).replace(",", "."));
    const serviceValue = Number.isFinite(n) ? n : 0;

    return {
        id: String(raw.id ?? ""),
        tenantSlug,
        dateISO,
        time,
        serviceName: String(raw.serviceName ?? raw.service_name ?? ""),
        staffName: String(raw.staffName ?? raw.staff_name ?? ""),
        customerName: String(raw.customerName ?? raw.customer_name ?? ""),
        customerPhone: String(raw.customerPhone ?? raw.customer_phone ?? ""),
        paymentStatus: String(raw.paymentStatus ?? raw.payment_status ?? "PENDENTE"),
        serviceValue,
    };
}

function moneyBR(v: any) {
    const n = Number(String(v ?? 0).replace(",", "."));
    if (!Number.isFinite(n)) return "0,00";
    return n.toFixed(2).replace(".", ",");
}

function toBRDate(dateISO: string) {
    const [y, m, d] = String(dateISO || "").split("-");
    if (!y || !m || !d) return dateISO || "—";
    return `${d}/${m}/${y}`;
}

function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function daysAgoISO(days: number) {
    const dt = new Date();
    dt.setDate(dt.getDate() - days);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function isoToDateParts(iso: string) {
    const [y, m, d] = String(iso || "").split("-").map((x) => Number(x));
    if (!y || !m || !d) return null;
    return { y, m, d };
}

function isoToDate(iso: string) {
    const p = isoToDateParts(iso);
    if (!p) return null;
    return new Date(p.y, p.m - 1, p.d);
}

function dateToISO(dt: Date) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function clampMinISO(valueISO: string, minISO: string) {
    if (!valueISO) return minISO;
    return valueISO < minISO ? minISO : valueISO;
}

export default function AgendamentosClient({ tenant, segment, initialBookings }: Props) {
    const [meta, setMeta] = useState<TenantMeta>({ segmento: segment || "" });
    const [loading, setLoading] = useState(false);
    const [bookings, setBookings] = useState<Booking[]>(Array.isArray(initialBookings) ? initialBookings : []);
    const [err, setErr] = useState("");

    // filtros
    const [qName, setQName] = useState("");
    const [mode, setMode] = useState<"futuros" | "comissao">("futuros");

    // futuros
    const [futureDay, setFutureDay] = useState<string>(todayISO());

    // comissão
    const [range, setRange] = useState<0 | 7 | 15 | 30>(7);

    // profissional
    const [staffFilter, setStaffFilter] = useState<string>("");

    // modal alterar data
    const [modalOpen, setModalOpen] = useState(false);
    const [active, setActive] = useState<Booking | null>(null);
    const [newDate, setNewDate] = useState<string>("");
    const [slots, setSlots] = useState<string[]>([]);
    const [newTime, setNewTime] = useState<string>("");
    const [saving, setSaving] = useState(false);
    const [modalErr, setModalErr] = useState("");

    async function loadAll(currentTenant: string) {
        setErr("");
        setLoading(true);

        try {
            // meta (segmento)
            try {
                const m = await fetch(`/api/public/tenant?tenant=${encodeURIComponent(currentTenant)}`, { cache: "no-store" });
                const md = await m.json().catch(() => ({}));
                if (m.ok && md?.ok) {
                    setMeta({ segmento: String(md?.segmento ?? md?.tenant?.segmento ?? md?.site?.segmento ?? "") });
                } else {
                    setMeta({});
                }
            } catch {
                setMeta({});
            }

            // bookings
            const res = await fetch(`/api/public/booking?tenant=${encodeURIComponent(currentTenant)}`, { cache: "no-store" });
            const data = await res.json().catch(() => ({}));
            const all = Array.isArray((data as any)?.bookings) ? (data as any).bookings : [];
            const norm = all.map(normalizeBooking).filter(Boolean) as Booking[];
            setBookings(norm.filter((b) => String(b.tenantSlug) === currentTenant));
        } catch (e: any) {
            setErr(e?.message ?? "Erro ao carregar agendamentos.");
            setBookings([]);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!tenant) return;
        loadAll(tenant);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tenant]);

    const hideStaffFilter = String(meta?.segmento || "").toLowerCase() === "casa_festas";

    const staffOptions = useMemo(() => {
        const s = new Set<string>();
        for (const b of bookings) {
            const name = String(b.staffName || "").trim();
            if (name) s.add(name);
        }
        return Array.from(s).sort((a, b) => a.localeCompare(b, "pt-BR"));
    }, [bookings]);

    const filtered = useMemo(() => {
        const nameQ = qName.trim().toLowerCase();
        const staffQ = staffFilter.trim().toLowerCase();

        const startISO = mode === "comissao" ? daysAgoISO(range) : futureDay;
        const endISO = mode === "comissao" ? todayISO() : "";

        return bookings
            .filter((b) => {
                if (nameQ) {
                    const cn = String(b.customerName || "").toLowerCase();
                    if (!cn.includes(nameQ)) return false;
                }

                if (!hideStaffFilter && staffQ) {
                    const sn = String(b.staffName || "").toLowerCase();
                    if (sn !== staffQ) return false;
                }

                const d = String(b.dateISO || "");
                if (mode === "futuros") {
                    return d === startISO;
                } else {
                    return d >= startISO && d <= endISO;
                }
            })
            .sort((a, b) => {
                const aa = `${a.dateISO} ${a.time}`;
                const bb = `${b.dateISO} ${b.time}`;
                return aa.localeCompare(bb);
            });
    }, [bookings, qName, staffFilter, mode, futureDay, range, hideStaffFilter]);

    const totalValue = useMemo(() => {
        return filtered.reduce((sum, b) => sum + (Number(b.serviceValue) || 0), 0);
    }, [filtered]);

    function badgeStatus(pay: string) {
        const p = String(pay || "").toUpperCase();
        const isPaid = p === "PAGO" || p === "PAID";
        return isPaid ? { label: "PAGO", tone: "paid" as const } : { label: p || "PENDENTE", tone: "pend" as const };
    }

    async function openReschedule(b: Booking) {
        setActive(b);
        const min = todayISO();
        const initial = clampMinISO(b.dateISO || min, min);
        setNewDate(initial);
        setNewTime("");
        setSlots([]);
        setModalErr("");
        setModalOpen(true);

        await loadSlots(b, initial);
    }

    async function loadSlots(b: Booking, dateISO: string) {
        setModalErr("");
        setSlots([]);
        setNewTime("");

        try {
            const qs = new URLSearchParams({
                tenant: tenant,
                date: dateISO,
                staff: b.staffName || "",
                bookingId: b.id,
            });

            const res = await fetch(`/api/painel/agendamentos/availability?${qs.toString()}`, {
                cache: "no-store",
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao carregar horários.");

            const list = Array.isArray(data?.slots) ? data.slots : [];
            setSlots(list);

            if (list.includes(b.time)) setNewTime(b.time);
        } catch (e: any) {
            setModalErr(e?.message ?? "Erro ao carregar horários.");
        }
    }

    async function saveReschedule() {
        if (!active) return;
        if (!newDate || !newTime) {
            setModalErr("Selecione uma data e um horário disponível.");
            return;
        }

        setSaving(true);
        setModalErr("");

        try {
            const qs = new URLSearchParams({ tenant: tenant });

            const res = await fetch(`/api/painel/agendamentos/${encodeURIComponent(active.id)}?${qs.toString()}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ dateISO: newDate, time: newTime }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data?.ok !== true) throw new Error(data?.error ?? "Falha ao alterar data.");

            await loadAll(tenant);

            setModalOpen(false);
            setActive(null);
            setNewDate("");
            setNewTime("");
            setSlots([]);
        } catch (e: any) {
            setModalErr(e?.message ?? "Erro ao salvar.");
        } finally {
            setSaving(false);
        }
    }

    const minISO = todayISO();

    return (
        <div style={{ display: "grid", gap: 12, position: "relative" }}>
            <div aria-hidden style={bgNoise} />

            <div style={hero}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={miniGlow} />
                            <h1 style={{ margin: 0, fontSize: 18, fontWeight: 980 }}>Agendamentos</h1>
                        </div>

                        <div style={{ marginTop: 6, fontSize: 12.5, opacity: 0.78 }}>
                            Tenant: <b style={{ color: "rgba(255,255,255,0.92)" }}>{tenant}</b>
                            <span style={{ opacity: 0.6 }}> • </span>
                            Segmento: <b style={{ color: "rgba(255,255,255,0.92)" }}>{String(meta?.segmento || "—")}</b>
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <button type="button" className="tf-btn tf-press" onClick={() => setMode("futuros")} style={tab(mode === "futuros")}>
                            Futuros (calendário)
                        </button>
                        <button type="button" className="tf-btn tf-press" onClick={() => setMode("comissao")} style={tab(mode === "comissao")}>
                            Comissão
                        </button>

                        <button
                            type="button"
                            className="tf-btn tf-press"
                            onClick={() => loadAll(tenant)}
                            style={ghostBtn}
                            disabled={loading}
                            title="Atualizar lista"
                        >
                            {loading ? "..." : "Atualizar"}
                        </button>
                    </div>
                </div>

                {err ? <div style={errStrip}>⚠️ {err}</div> : null}
            </div>

            <div style={card}>
                <div style={{ display: "grid", gap: 10 }}>
                    <label style={field}>
                        <span style={label}>Pesquisar por nome</span>
                        <input value={qName} onChange={(e) => setQName(e.target.value)} placeholder="Ex: Felipe" style={input} />
                    </label>

                    <div style={{ display: "grid", gridTemplateColumns: hideStaffFilter ? "1fr" : "1fr 1fr", gap: 10 }}>
                        <div style={field}>
                            <span style={label}>{mode === "futuros" ? "Dia (de hoje em diante)" : "Período (para comissão)"}</span>

                            {mode === "futuros" ? (
                                <DatePickerPremium
                                    valueISO={futureDay}
                                    minISO={minISO}
                                    onChangeISO={(v) => setFutureDay(v)}
                                    placeholder="Selecione o dia…"
                                />
                            ) : (
                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <button type="button" className="tf-btn tf-press" onClick={() => setRange(0)} style={chip(range === 0)}>
                                        Hoje
                                    </button>
                                    <button type="button" className="tf-btn tf-press" onClick={() => setRange(7)} style={chip(range === 7)}>
                                        Últimos 7 dias
                                    </button>
                                    <button type="button" className="tf-btn tf-press" onClick={() => setRange(15)} style={chip(range === 15)}>
                                        Últimos 15 dias
                                    </button>
                                    <button type="button" className="tf-btn tf-press" onClick={() => setRange(30)} style={chip(range === 30)}>
                                        Últimos 30 dias
                                    </button>
                                </div>
                            )}
                        </div>

                        {!hideStaffFilter ? (
                            <div style={field}>
                                <span style={label}>Profissional</span>

                                <SelectPremium
                                    value={staffFilter}
                                    onChange={setStaffFilter}
                                    placeholder="Todos"
                                    options={[
                                        { value: "", label: "Todos" },
                                        ...staffOptions.map((s) => ({ value: s, label: s })),
                                    ]}
                                    searchable
                                    searchPlaceholder="Buscar profissional…"
                                />
                            </div>
                        ) : null}
                    </div>
                </div>

                <div style={{ marginTop: 10, fontSize: 12.5, opacity: 0.82 }}>
                    {loading ? "Carregando…" : `${filtered.length} agendamento(s) com esses filtros.`}
                </div>
            </div>

            <div style={listBox}>
                {loading ? (
                    <div style={{ opacity: 0.75 }}>Carregando…</div>
                ) : filtered.length === 0 ? (
                    <div style={{ opacity: 0.75 }}>Nenhum agendamento encontrado.</div>
                ) : (
                    <div style={{ display: "grid", gap: 10 }}>
                        {filtered.map((b) => {
                            const st = badgeStatus(b.paymentStatus);
                            const value = Number(b.serviceValue) || 0;

                            return (
                                <div key={b.id} style={row} className="tf-btn">
                                    <div style={{ minWidth: 0 }}>
                                        <div style={line1}>
                                            <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                <b style={{ fontWeight: 980 }}>{b.customerName || "—"}</b>
                                            </div>

                                            <div style={{ display: "flex", gap: 8, alignItems: "center", flex: "0 0 auto" }}>
                                                <span style={badge(st.tone)}>{st.label}</span>
                                                <span style={pricePill}>R$ {moneyBR(value)}</span>
                                            </div>
                                        </div>

                                        <div style={line2}>
                                            <span style={dim}>
                                                {b.serviceName || "—"}
                                                {b.staffName ? (
                                                    <>
                                                        {" "}
                                                        <span style={{ opacity: 0.55 }}>•</span> {b.staffName}
                                                    </>
                                                ) : null}{" "}
                                                <span style={{ opacity: 0.55 }}>•</span> {toBRDate(b.dateISO)} {b.time || ""}
                                            </span>
                                        </div>
                                    </div>

                                    <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
                                        <button
                                            type="button"
                                            className="tf-btn tf-press"
                                            onClick={() => openReschedule(b)}
                                            style={actionBtn}
                                            title="Alterar dia/horário"
                                        >
                                            Alterar data
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <div style={totalBar}>
                    <div style={{ opacity: 0.8 }}>
                        Total ({mode === "comissao" ? `últimos ${range === 0 ? "hoje" : `${range} dias`}` : "dia selecionado"}):
                    </div>
                    <div style={{ fontWeight: 1000, fontSize: 16 }}>R$ {moneyBR(totalValue)}</div>
                </div>
            </div>

            {/* Modal alterar data */}
            {modalOpen && active ? (
                <div
                    style={overlay}
                    role="presentation"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setModalOpen(false);
                    }}
                    onTouchStart={(e) => {
                        if (e.target === e.currentTarget) setModalOpen(false);
                    }}
                >
                    <div
                        style={modal}
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                            <div style={{ fontWeight: 1000, fontSize: 16 }}>Alterar data do agendamento</div>
                            <button type="button" className="tf-btn tf-press" onClick={() => setModalOpen(false)} style={closeBtn}>
                                Fechar ✕
                            </button>
                        </div>

                        <div style={{ marginTop: 10, fontSize: 13, opacity: 0.9, lineHeight: 1.35 }}>
                            <b>{active.customerName || "Cliente"}</b>
                            <span style={{ opacity: 0.6 }}> • </span>
                            {active.serviceName || "Serviço"}
                            {active.staffName ? (
                                <>
                                    <span style={{ opacity: 0.6 }}> • </span>
                                    {active.staffName}
                                </>
                            ) : null}
                        </div>

                        {modalErr ? <div style={errStrip}>⚠️ {modalErr}</div> : null}

                        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                            <div style={field}>
                                <span style={label}>Nova data</span>
                                <DatePickerPremium
                                    valueISO={newDate}
                                    minISO={minISO}
                                    onChangeISO={async (d) => {
                                        setNewDate(d);
                                        await loadSlots(active, d);
                                    }}
                                />
                            </div>

                            <div style={field}>
                                <span style={label}>Horários disponíveis</span>

                                {slots.length === 0 ? (
                                    <div style={{ opacity: 0.75, fontSize: 12.5 }}>
                                        Nenhum horário carregado. (Se estiver dando erro, me diga o texto do erro.)
                                    </div>
                                ) : (
                                    <SelectPremium
                                        value={newTime}
                                        onChange={setNewTime}
                                        placeholder="Selecione…"
                                        options={slots.map((s) => ({ value: s, label: s }))}
                                        searchable
                                        searchPlaceholder="Buscar horário…"
                                    />
                                )}
                            </div>

                            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    className="tf-btn tf-press"
                                    onClick={() => loadSlots(active, newDate)}
                                    style={ghostBtn}
                                    disabled={!newDate || saving}
                                >
                                    Recarregar horários
                                </button>

                                <button
                                    type="button"
                                    className="tf-btn tf-press"
                                    onClick={saveReschedule}
                                    style={primaryBtn(Boolean(newDate && newTime) && !saving)}
                                    disabled={!newDate || !newTime || saving}
                                >
                                    {saving ? "Salvando…" : "Salvar alteração"}
                                </button>
                            </div>

                            <div style={{ fontSize: 12, opacity: 0.7 }}>
                                Regra: só deixa escolher horários livres. Ao salvar, o horário antigo é liberado automaticamente (o booking muda de slot).
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            <style jsx global>{`
        .tf-btn {
          transition: transform 120ms ease, filter 120ms ease, box-shadow 160ms ease;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }
        .tf-btn:hover {
          filter: brightness(1.07);
          box-shadow: 0 12px 26px rgba(0, 0, 0, 0.22);
          transform: translateY(-1px);
        }
        .tf-press:active {
          transform: translateY(0px) scale(0.98);
          filter: brightness(1.02);
        }
        * {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
        select,
        input,
        textarea,
        button {
          font-family: inherit;
        }
      `}</style>
        </div>
    );
}

/* =================== Premium UI components =================== */

function useOnClickOutside<T extends HTMLElement>(
    ref: React.RefObject<T | null>,
    handler: () => void
) {
    useEffect(() => {
        function onDown(e: MouseEvent | TouchEvent) {
            const el = ref.current;
            if (!el) return;
            const target = e.target as Node | null;
            if (target && el.contains(target)) return;
            handler();
        }

        document.addEventListener("mousedown", onDown);
        document.addEventListener("touchstart", onDown);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("touchstart", onDown);
        };
    }, [ref, handler]);
}

function monthLabelPT(year: number, monthIndex0: number) {
    const meses = [
        "janeiro",
        "fevereiro",
        "março",
        "abril",
        "maio",
        "junho",
        "julho",
        "agosto",
        "setembro",
        "outubro",
        "novembro",
        "dezembro",
    ];
    return `${meses[monthIndex0]} de ${year}`;
}

function weekdayShortPT() {
    // Domingo..Sábado
    return ["D", "S", "T", "Q", "Q", "S", "S"];
}

function isBeforeISO(a: string, b: string) {
    return a < b;
}

function DatePickerPremium({
    valueISO,
    minISO,
    onChangeISO,
    placeholder,
}: {
    valueISO: string;
    minISO: string;
    onChangeISO: (iso: string) => void;
    placeholder?: string;
}) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);

    const safeValue = valueISO ? clampMinISO(valueISO, minISO) : "";
    const base = isoToDate(safeValue || minISO) ?? new Date();
    const [viewY, setViewY] = useState<number>(base.getFullYear());
    const [viewM, setViewM] = useState<number>(base.getMonth()); // 0..11

    useEffect(() => {
        const dt = isoToDate(safeValue || minISO);
        if (!dt) return;
        setViewY(dt.getFullYear());
        setViewM(dt.getMonth());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useOnClickOutside(wrapRef, () => setOpen(false));

    const shown = safeValue ? toBRDate(safeValue) : placeholder || "Selecionar…";

    const weeks = useMemo(() => {
        const first = new Date(viewY, viewM, 1);
        const firstDow = first.getDay(); // 0..6
        const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();

        const cells: Array<{ iso: string; day: number; muted: boolean; disabled: boolean }> = [];

        // prev month filler
        const prevDays = new Date(viewY, viewM, 0).getDate();
        for (let i = firstDow - 1; i >= 0; i--) {
            const day = prevDays - i;
            const dt = new Date(viewY, viewM - 1, day);
            const iso = dateToISO(dt);
            cells.push({ iso, day, muted: true, disabled: true });
        }

        // current month
        for (let day = 1; day <= daysInMonth; day++) {
            const dt = new Date(viewY, viewM, day);
            const iso = dateToISO(dt);
            const disabled = isBeforeISO(iso, minISO);
            cells.push({ iso, day, muted: false, disabled });
        }

        // next month filler to complete 6 rows (nice premium grid)
        while (cells.length % 7 !== 0) {
            const last = cells[cells.length - 1];
            const lastDt = isoToDate(last.iso) ?? new Date(viewY, viewM, 1);
            const dt = new Date(lastDt.getFullYear(), lastDt.getMonth(), lastDt.getDate() + 1);
            const iso = dateToISO(dt);
            cells.push({ iso, day: dt.getDate(), muted: true, disabled: true });
        }

        // chunk into weeks
        const out: typeof cells[] = [];
        for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
        return out;
    }, [viewY, viewM, minISO]);

    const selectedISO = safeValue;

    return (
        <div ref={wrapRef} style={{ position: "relative" }}>
            <button
                type="button"
                className="tf-btn tf-press"
                onClick={() => setOpen((v) => !v)}
                style={pickerBtn(Boolean(selectedISO))}
            >
                <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <span style={calendarIcon} aria-hidden>
                        📅
                    </span>
                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {shown}
                    </span>
                </span>
                <span style={{ opacity: 0.85 }}>▾</span>
            </button>

            {open ? (
                <div style={pop}>
                    <div style={popTop}>
                        <button
                            type="button"
                            className="tf-btn tf-press"
                            style={navBtn}
                            onClick={() => {
                                const dt = new Date(viewY, viewM, 1);
                                dt.setMonth(dt.getMonth() - 1);
                                setViewY(dt.getFullYear());
                                setViewM(dt.getMonth());
                            }}
                            aria-label="Mês anterior"
                        >
                            ‹
                        </button>

                        <div style={{ fontWeight: 980, fontSize: 13.5, letterSpacing: 0.2 }}>
                            {monthLabelPT(viewY, viewM)}
                        </div>

                        <button
                            type="button"
                            className="tf-btn tf-press"
                            style={navBtn}
                            onClick={() => {
                                const dt = new Date(viewY, viewM, 1);
                                dt.setMonth(dt.getMonth() + 1);
                                setViewY(dt.getFullYear());
                                setViewM(dt.getMonth());
                            }}
                            aria-label="Próximo mês"
                        >
                            ›
                        </button>
                    </div>
                    <div style={weekHeader}>
                        {weekdayShortPT().map((w, i) => (
                            <div key={`${w}-${i}`} style={dowCell}>
                                {w}
                            </div>
                        ))}
                    </div>

                    <div style={{ display: "grid", gap: 6 }}>
                        {weeks.map((wk, i) => (
                            <div key={i} style={weekRow}>
                                {wk.map((c) => {
                                    const isSel = c.iso === safeValue; selectedISO && c.iso === selectedISO;
                                    const isToday = c.iso === todayISO();
                                    const disabled = c.disabled;

                                    return (
                                        <button
                                            type="button"
                                            key={c.iso}
                                            className="tf-btn tf-press"
                                            disabled={disabled}
                                            onClick={() => {
                                                if (disabled) return;
                                                onChangeISO(c.iso);
                                                setOpen(false);
                                            }}
                                            style={dayBtn({ muted: c.muted, selected: isSel, today: isToday, disabled })}
                                            title={toBRDate(c.iso)}
                                        >
                                            {c.day}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    <div style={popBottom}>
                        <button
                            type="button"
                            className="tf-btn tf-press"
                            style={miniAction}
                            onClick={() => {
                                onChangeISO(clampMinISO(todayISO(), minISO));
                                setOpen(false);
                            }}
                        >
                            Hoje
                        </button>

                        <button
                            type="button"
                            className="tf-btn tf-press"
                            style={miniActionGhost}
                            onClick={() => {
                                onChangeISO(minISO);
                                setOpen(false);
                            }}
                            title="Volta para o mínimo permitido"
                        >
                            Min
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function SelectPremium({
    value,
    onChange,
    options,
    placeholder,
    searchable,
    searchPlaceholder,
}: {
    value: string;
    onChange: (v: string) => void;
    options: Array<{ value: string; label: string }>;
    placeholder?: string;
    searchable?: boolean;
    searchPlaceholder?: string;
}) {
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState("");

    useOnClickOutside(wrapRef, () => setOpen(false));

    const current = options.find((o) => o.value === value);
    const label = current?.label || (value ? value : placeholder || "Selecionar…");

    const filtered = useMemo(() => {
        const qq = q.trim().toLowerCase();
        if (!qq) return options;
        return options.filter((o) => String(o.label).toLowerCase().includes(qq));
    }, [options, q]);

    useEffect(() => {
        if (!open) setQ("");
    }, [open]);

    return (
        <div ref={wrapRef} style={{ position: "relative" }}>
            <button type="button" className="tf-btn tf-press" style={pickerBtn(Boolean(value))} onClick={() => setOpen((v) => !v)}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                <span style={{ opacity: 0.85 }}>▾</span>
            </button>

            {open ? (
                <div style={pop}>
                    {searchable ? (
                        <div style={{ padding: 10, paddingBottom: 8 }}>
                            <input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder={searchPlaceholder || "Pesquisar…"}
                                style={searchInput}
                            />
                        </div>
                    ) : null}

                    <div style={listScroll}>
                        {filtered.length === 0 ? (
                            <div style={{ padding: 12, opacity: 0.75, fontSize: 12.5 }}>Nada encontrado.</div>
                        ) : (
                            filtered.map((o) => {
                                const active = o.value === value;
                                return (
                                    <button
                                        key={o.value + "|" + o.label}
                                        type="button"
                                        className="tf-btn tf-press"
                                        style={listItem(active)}
                                        onClick={() => {
                                            onChange(o.value);
                                            setOpen(false);
                                        }}
                                    >
                                        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.label}</span>
                                        {active ? <span style={{ fontWeight: 1000 }}>✓</span> : <span />}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

/* =================== styles =================== */

const panel = "rgba(255,255,255,0.06)";
const stroke = "rgba(255,255,255,0.10)";

const bgNoise: React.CSSProperties = {
    position: "absolute",
    inset: -24,
    pointerEvents: "none",
    borderRadius: 24,
    background:
        "radial-gradient(900px 420px at 20% 0%, rgba(34,197,94,0.10), transparent 60%), radial-gradient(900px 520px at 80% 0%, rgba(255,255,255,0.06), transparent 55%), radial-gradient(900px 650px at 70% 95%, rgba(34,197,94,0.06), transparent 60%)",
    filter: "saturate(1.05)",
    zIndex: 0,
};

const hero: React.CSSProperties = {
    borderRadius: 20,
    border: `1px solid ${stroke}`,
    background:
        "radial-gradient(1200px 260px at 20% 0%, rgba(34,197,94,0.18) 0%, rgba(34,197,94,0.06) 35%, rgba(255,255,255,0.05) 72%, rgba(255,255,255,0.03) 100%)",
    padding: 16,
    overflow: "hidden",
    position: "relative",
    zIndex: 1,
    backdropFilter: "blur(14px)",
    boxShadow: "0 20px 46px rgba(0,0,0,0.20)",
};

const miniGlow: React.CSSProperties = {
    width: 12,
    height: 12,
    borderRadius: 999,
    background: "radial-gradient(circle at 30% 30%, rgba(34,197,94,1), rgba(34,197,94,0.25))",
    boxShadow: "0 0 24px rgba(34,197,94,0.35)",
};

const card: React.CSSProperties = {
    borderRadius: 18,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 14,
    backdropFilter: "blur(14px)",
    boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
    position: "relative",
    zIndex: 5,
};

const listBox: React.CSSProperties = {
    borderRadius: 18,
    background: panel,
    border: `1px solid ${stroke}`,
    padding: 14,
    backdropFilter: "blur(14px)",
    boxShadow: "0 18px 40px rgba(0,0,0,0.18)",
    position: "relative",
    zIndex: 1,
};

const field: React.CSSProperties = { display: "grid", gap: 6 };

const label: React.CSSProperties = { fontSize: 13, opacity: 0.82, fontWeight: 950 };

const input: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
};

const errStrip: React.CSSProperties = {
    marginTop: 10,
    borderRadius: 14,
    padding: 10,
    border: "1px solid rgba(248,113,113,0.35)",
    background: "rgba(248,113,113,0.10)",
    fontWeight: 950,
    fontSize: 12.5,
};

function tab(active: boolean): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 999,
        border: active ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
        background: active ? "rgba(34,197,94,0.14)" : "rgba(0,0,0,0.18)",
        color: "white",
        fontWeight: 980,
        cursor: "pointer",
    };
}

function chip(active: boolean): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 999,
        border: active ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
        background: active ? "rgba(34,197,94,0.14)" : "rgba(0,0,0,0.18)",
        color: "white",
        fontWeight: 980,
        cursor: "pointer",
        fontSize: 12.5,
    };
}

const ghostBtn: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    fontWeight: 950,
    cursor: "pointer",
};

const row: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.18)",
    padding: 12,
    display: "grid",
    gridTemplateColumns: "1fr auto",
    gap: 12,
    alignItems: "center",
};

const line1: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

const line2: React.CSSProperties = {
    marginTop: 6,
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

const dim: React.CSSProperties = {
    opacity: 0.85,
    fontSize: 13,
    lineHeight: 1.25,
};

function badge(tone: "paid" | "pend"): React.CSSProperties {
    const paid = tone === "paid";
    return {
        height: 22,
        padding: "0 10px",
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        fontWeight: 1000,
        color: paid ? "#05210f" : "rgba(255,255,255,0.92)",
        background: paid ? "rgba(34,197,94,0.95)" : "rgba(250,204,21,0.14)",
        border: paid ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(250,204,21,0.25)",
    };
}

const pricePill: React.CSSProperties = {
    height: 22,
    padding: "0 10px",
    borderRadius: 999,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    fontWeight: 1000,
    color: "rgba(255,255,255,0.92)",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
};

const actionBtn: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    fontWeight: 980,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const totalBar: React.CSSProperties = {
    marginTop: 14,
    borderTop: "1px solid rgba(255,255,255,0.10)",
    paddingTop: 12,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
};

const overlay: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.55)",
    backdropFilter: "blur(6px)",
    display: "grid",
    placeItems: "center",
    zIndex: 9999,
    padding: 16,
};

const modal: React.CSSProperties = {
    width: "min(760px, 96vw)",
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(12,14,18,0.92)",
    boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
    padding: 14,
};

const closeBtn: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    fontWeight: 950,
    cursor: "pointer",
};

function primaryBtn(enabled: boolean): React.CSSProperties {
    return {
        padding: "12px 14px",
        borderRadius: 14,
        border: enabled ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(255,255,255,0.12)",
        background: enabled
            ? "linear-gradient(180deg, rgba(34,197,94,0.95), rgba(34,197,94,0.55))"
            : "rgba(0,0,0,0.20)",
        color: enabled ? "#05210f" : "rgba(255,255,255,0.75)",
        fontWeight: 1000,
        cursor: enabled ? "pointer" : "not-allowed",
    };
}

/* Premium popover styles */

function pickerBtn(hasValue: boolean): React.CSSProperties {
    return {
        width: "100%",
        padding: "10px 12px",
        borderRadius: 14,
        border: hasValue ? "1px solid rgba(34,197,94,0.25)" : "1px solid rgba(255,255,255,0.14)",
        background: "linear-gradient(180deg, rgba(0,0,0,0.24), rgba(0,0,0,0.16))",
        color: "white",
        outline: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        cursor: "pointer",
        boxShadow: hasValue ? "0 10px 22px rgba(0,0,0,0.22)" : "0 8px 18px rgba(0,0,0,0.18)",
        backdropFilter: "blur(10px)",
    };
}

const calendarIcon: React.CSSProperties = {
    width: 26,
    height: 26,
    borderRadius: 10,
    display: "grid",
    placeItems: "center",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.10)",
    fontSize: 14,
};

const pop: React.CSSProperties = {
    position: "absolute",
    top: "calc(100% + 10px)",
    left: 0,
    width: "min(360px, 92vw)",
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(12,14,18,0.96)",
    boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
    padding: 10,
    zIndex: 50,
    backdropFilter: "blur(14px)",
};

const popTop: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: "6px 4px 10px 4px",
};

const navBtn: React.CSSProperties = {
    width: 34,
    height: 34,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    fontWeight: 1000,
    cursor: "pointer",
};

const weekHeader: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 6,
    padding: "0 2px 8px 2px",
    opacity: 0.85,
};

const dowCell: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 900,
    textAlign: "center",
    opacity: 0.8,
};

const weekRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 6,
};

function dayBtn({
    muted,
    selected,
    today,
    disabled,
}: {
    muted: boolean;
    selected: boolean;
    today: boolean;
    disabled: boolean;
}): React.CSSProperties {
    const baseBg = "rgba(255,255,255,0.06)";
    const selectedBg = "linear-gradient(180deg, rgba(34,197,94,0.95), rgba(34,197,94,0.55))";

    return {
        height: 36,
        borderRadius: 12,
        border: selected
            ? "1px solid rgba(34,197,94,0.35)"
            : today
                ? "1px solid rgba(255,255,255,0.18)"
                : "1px solid rgba(255,255,255,0.10)",
        background: selected ? selectedBg : baseBg,
        color: disabled ? "rgba(255,255,255,0.28)" : selected ? "#05210f" : muted ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.92)",
        fontWeight: selected ? 1000 : 900,
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: selected ? "0 12px 26px rgba(34,197,94,0.18)" : "inset 0 1px 0 rgba(255,255,255,0.08)",
    };
}

const popBottom: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 10,
    borderTop: "1px solid rgba(255,255,255,0.10)",
    marginTop: 10,
};

const miniAction: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(34,197,94,0.25)",
    background: "rgba(34,197,94,0.14)",
    color: "white",
    fontWeight: 980,
    cursor: "pointer",
};

const miniActionGhost: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    color: "white",
    fontWeight: 950,
    cursor: "pointer",
};

const searchInput: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
};

const listScroll: React.CSSProperties = {
    maxHeight: 260,
    overflow: "auto",
    padding: 8,
    paddingTop: 6,
};

function listItem(active: boolean): React.CSSProperties {
    return {
        width: "100%",
        textAlign: "left",
        padding: "10px 10px",
        borderRadius: 14,
        border: active ? "1px solid rgba(34,197,94,0.25)" : "1px solid rgba(255,255,255,0.10)",
        background: active ? "rgba(34,197,94,0.14)" : "rgba(255,255,255,0.06)",
        color: "white",
        fontWeight: active ? 1000 : 900,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        marginBottom: 8,
    };
}