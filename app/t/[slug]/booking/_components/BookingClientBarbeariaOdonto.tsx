
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import BookingClientBase from "./BookingClientBase";
import type { WidgetRegistry, WidgetProps } from "./BookingClientBase";
import BookingCustomerGate from "./BookingCustomerGate";
import BookingProductsWidget, {
    type SelectedBookingProduct,
} from "./BookingProductsWidget";

import BookingBottomNav, { type BookingBottomTab } from "./BookingBottomNav";
import BookingHomeTab from "./BookingHomeTab";
import CartFloatingPremium from "./CartFloatingPremium";
import BookingProductsTab from "./BookingProductsTab";
import BookingProfileTab from "./BookingProfileTab";

/* =========================
Utils
========================= */

function getServiceDurationMinutes(
    serviceId: string | null,
    services: PanelServiceItem[],
    fallback = 60
) {
    if (!serviceId) return fallback;

    const service = services.find((item) => item.id === serviceId);
    if (!service) return fallback;

    const duration = Number(
        service.durationMinutes ??
        service.duration ??
        fallback
    );

    if (!Number.isFinite(duration) || duration <= 0) return fallback;

    return Math.max(15, Math.min(240, Math.floor(duration)));
}

function onlyDigits(v: string) {
    return String(v ?? "").replace(/\D+/g, "");
}

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}

function clampHex(v: any, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function parseNumber(v: any) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function toMoneyLabel(price: any): string {
    const n = Number(price);
    if (!Number.isFinite(n)) return "R$ —";
    return `R$ ${n.toFixed(0)}`;
}

function toMoney(price: any): string {
    const n = Number(price);
    if (!Number.isFinite(n)) return "R$ 0";
    return n.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 2,
    });
}

function normalizeKey(v: string | null | undefined) {
    return String(v ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
}

function normalizeText(v: any) {
    return String(v ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

function includesSome(haystack: string, needles: string[]) {
    return needles.some((needle) => haystack.includes(needle));
}

function toStaffKey(name: string | null) {
    return normalizeKey(name);
}

function isCustomerGateEnabled(siteConfigJson: any) {
    return Boolean(
        siteConfigJson?.customerGate?.enabled ||
        siteConfigJson?.bookingCustomerGate?.enabled ||
        siteConfigJson?.customer_register?.enabled ||
        siteConfigJson?.cliente_cadastro?.enabled
    );
}

async function fetchFirstOk<T = any>(urls: string[]): Promise<T | null> {
    for (const url of urls) {
        try {
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) continue;
            const data = await res.json().catch(() => null);
            if (data) return data as T;
        } catch {
            // silêncio
        }
    }
    return null;
}

function weekdaysMapPt(date: Date) {
    return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][date.getDay()];
}

function parseDateISO(value: string) {
    const m = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

function hhmmToMin(hhmm: string): number | null {
    const m = String(hhmm ?? "").match(/^(\d{2}):(\d{2})$/);
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
    return hh * 60 + mm;
}

function minToHHMM(min: number): string {
    const hh = Math.floor(min / 60);
    const mm = min % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function sameDay(a: Date, b: Date) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function toISODate(d: Date) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function fromISO(dateISO: string, time: string) {
    const [y, m, d] = dateISO.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    return new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, 0);
}

function addMonths(d: Date, delta: number) {
    return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

function buildMonthGrid(monthStart: Date) {
    const year = monthStart.getFullYear();
    const month = monthStart.getMonth();
    const firstDay = new Date(year, month, 1);
    const startDow = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const grid: Array<Date | null> = [];
    for (let i = 0; i < startDow; i++) grid.push(null);
    for (let day = 1; day <= daysInMonth; day++) grid.push(new Date(year, month, day));
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
}

function safeParseSelectedDateTime(v: string): { dateISO: string; time: string } | null {
    const m = v.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
    if (m) return { dateISO: m[1], time: m[2] };

    const m2 = v.match(/^Hoje\s+(\d{2}:\d{2})$/);
    if (m2) return { dateISO: toISODate(new Date()), time: m2[1] };

    return null;
}

/* =========================
Types
========================= */

type BookingUnitItem = {
    id: string;
    name: string;
    address?: string;
    imageUrl?: string | null;
    active?: boolean;
};

type PanelProductItem = {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    imageUrl?: string | null;
    active?: boolean;
    category?: string | null;
    tags?: string[] | null;
};


type BookingCustomerGateRecord = {
    id: string;
    tenantSlug: string;
    fullName: string;
    cpf: string;
    email?: string | null;
    phone?: string | null;
    birthDate?: string | null;
    address?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
};

type TenantPublicResp = {
    tenant?: {
        siteConfigJson?: any;
        themeJson?: any;
        brand?: {
            primaryColor?: string | null;
            logoUrl?: string | null;
            bgUrl?: string | null;
        } | null;
        name?: string;
        slug?: string;
    };
};

type PanelProfessionalCalendar = {
    intervalMinutes?: number;
    gapMinutes?: number;
    leadMinutes?: number;
    morningStart?: string;
    morningEnd?: string;
    afternoonStart?: string;
    afternoonEnd?: string;
};

type PanelTeamAvailability = {
    weekly?: Record<string, { start: string; end: string }[]>;
    blockedDates?: string[];
    blockedDateTimes?: string[];
    blockedTimes?: string[];
    blockedRanges?: Array<{
        dateISO?: string;
        weekday?: string;
        start: string;
        end: string;
    }>;
    lunchBreaks?: Array<{
        weekday?: string;
        start: string;
        end: string;
    }>;
    calendar?: PanelProfessionalCalendar;
};

type PanelTeamItem = {
    id: string;
    name: string;
    photoUrl?: string | null;
    active?: boolean;
    attendant?: boolean;
    type?: string;
    availability?: PanelTeamAvailability;
    calendar?: PanelProfessionalCalendar;
    schedule?: any;
    workingHours?: any;
    blockedDates?: string[];
    blockedDateTimes?: string[];
    blockedTimes?: string[];
    breaks?: Array<{ weekday?: string; start: string; end: string }>;
};

type PanelServiceItem = {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    duration?: number | null;
    durationMinutes?: number | null;
    active?: boolean;
};

type PanelPlanItem = {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    bookingsPerMonth?: number | null;
    active?: boolean;
};

type DbBookingRow = {
    tenant_slug?: string;
    staff_name?: string;
    service_name?: string;
    date_iso?: string;
    time?: string;
    payment_status?: string;

    service_duration_minutes?: number | null;
    gap_minutes?: number | null;
    interval_minutes?: number | null;

    serviceDurationMinutes?: number | null;
    gapMinutes?: number | null;
    intervalMinutes?: number | null;
};

type Slot = { dateISO: string; time: string };

/* =========================
Premium UI bits
========================= */

function Card({
    title,
    children,
    right,
    subtle,
}: {
    title?: string;
    children: React.ReactNode;
    right?: React.ReactNode;
    subtle?: boolean;
}) {
    return (
        <div
            style={{
                borderRadius: 18,
                border: "1px solid rgba(255,255,255,0.10)",
                padding: 14,
                background: subtle ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.06)",
                boxShadow: subtle
                    ? "0 10px 40px rgba(0,0,0,0.25)"
                    : "0 18px 70px rgba(0,0,0,0.35)",
            }}
        >
            {(title || right) && (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        alignItems: "center",
                        marginBottom: 10,
                    }}
                >
                    {title ? (
                        <div style={{ fontWeight: 950, letterSpacing: 0.2 }}>{title}</div>
                    ) : (
                        <div />
                    )}
                    {right ? <div>{right}</div> : null}
                </div>
            )}
            {children}
        </div>
    );
}

function PillTabs({
    tab,
    setTab,
    primary,
    showAssinatura,
    badgeText,
}: {
    tab: "agendamento" | "assinatura";
    setTab: (t: "agendamento" | "assinatura") => void;
    primary: string;
    showAssinatura: boolean;
    badgeText?: string | null;
}) {
    const wrap: React.CSSProperties = {
        position: "sticky",
        top: 12,
        zIndex: 80,
        display: "grid",
        gap: 10,
    };

    const shell: React.CSSProperties = {
        position: "relative",
        display: "grid",
        gridTemplateColumns: showAssinatura ? "1fr 1fr" : "1fr",
        gap: 10,
        padding: 8,
        borderRadius: 28,
        border: "1px solid rgba(255,255,255,0.10)",
        background:
            "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 100%)",
        backdropFilter: "blur(18px)",
        boxShadow:
            "0 20px 60px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.05)",
        overflow: "hidden",
    };

    const activeGlow: React.CSSProperties = {
        position: "absolute",
        top: 8,
        bottom: 8,
        left: tab === "agendamento" ? 8 : "calc(50% + 5px)",
        width: showAssinatura ? "calc(50% - 13px)" : "calc(100% - 16px)",
        borderRadius: 22,
        background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.92) 100%)`,
        boxShadow: `0 14px 34px ${primary}35, inset 0 1px 0 rgba(255,255,255,0.55)`,
        transition: "all .28s ease",
        pointerEvents: "none",
    };

    const btn = (active: boolean): React.CSSProperties => ({
        position: "relative",
        zIndex: 2,
        height: 62,
        borderRadius: 22,
        border: "1px solid transparent",
        background: "transparent",
        color: active ? "#0a0a0a" : "rgba(255,255,255,0.90)",
        cursor: "pointer",
        fontWeight: 1000,
        fontSize: 17,
        letterSpacing: 0.2,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        transition: "transform .12s ease, color .18s ease, opacity .18s ease",
        minWidth: 0,
    });

    const badge: React.CSSProperties = {
        alignSelf: "center",
        justifySelf: "start",
        padding: "8px 12px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.12)",
        background: "rgba(255,255,255,0.05)",
        fontWeight: 900,
        fontSize: 12,
        color: "rgba(255,255,255,0.85)",
        backdropFilter: "blur(12px)",
    };

    return (
        <div style={wrap}>
            <div style={shell}>
                <div style={activeGlow} />

                <button
                    onClick={() => setTab("agendamento")}
                    style={btn(tab === "agendamento")}
                    onMouseEnter={(e) =>
                    ((e.currentTarget as HTMLButtonElement).style.transform =
                        "translateY(-1px)")
                    }
                    onMouseLeave={(e) =>
                    ((e.currentTarget as HTMLButtonElement).style.transform =
                        "translateY(0px)")
                    }
                >
                    <span style={{ opacity: tab === "agendamento" ? 1 : 0.92 }}>
                        Agendamento
                    </span>
                </button>

                {showAssinatura ? (
                    <button
                        onClick={() => setTab("assinatura")}
                        style={btn(tab === "assinatura")}
                        onMouseEnter={(e) =>
                        ((e.currentTarget as HTMLButtonElement).style.transform =
                            "translateY(-1px)")
                        }
                        onMouseLeave={(e) =>
                        ((e.currentTarget as HTMLButtonElement).style.transform =
                            "translateY(0px)")
                        }
                    >
                        <span style={{ opacity: tab === "assinatura" ? 1 : 0.92 }}>
                            Assinatura
                        </span>
                    </button>
                ) : null}
            </div>

            {badgeText ? <div style={badge}>{badgeText}</div> : null}
        </div>
    );
}

const inp: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
}

/* =========================
Calendar helpers
========================= */

function bookedKey(tenantSlug: string, staffKey: string | null) {
    return `timeflow:bookedSlots:${tenantSlug}:${staffKey ?? "no-staff"}`;
}

function loadBookedSlots(tenantSlug: string, staffKey: string | null): Slot[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(bookedKey(tenantSlug, staffKey));
        if (!raw) return [];
        const arr = JSON.parse(raw) as Slot[];
        if (!Array.isArray(arr)) return [];
        return arr.filter(
            (x) => typeof x?.dateISO === "string" && typeof x?.time === "string"
        );
    } catch {
        return [];
    }
}

function isAssinaturaEnabled(siteConfigJson: any) {
    return Boolean(
        siteConfigJson?.assinatura_tabs?.enabled === true ||
        siteConfigJson?.assinatura_tabs?.active === true ||
        siteConfigJson?.assinatura_tabs?.show === true ||
        siteConfigJson?.subscriptions?.enabled === true ||
        siteConfigJson?.subscriptions?.active === true ||
        siteConfigJson?.assinatura?.enabled === true ||
        siteConfigJson?.assinatura?.active === true ||
        siteConfigJson?.widget_assinatura?.enabled === true
    );
}

function getAvailabilityBag(staff: PanelTeamItem | null | undefined): PanelTeamAvailability {
    if (!staff) return {};

    const availability =
        staff.availability && typeof staff.availability === "object"
            ? staff.availability
            : {};
    return {
        ...availability,
        weekly:
            availability.weekly ??
            staff.schedule?.weekly ??
            staff.workingHours?.weekly ??
            {},
        blockedDates:
            Array.isArray(availability.blockedDates)
                ? availability.blockedDates
                : Array.isArray(staff.blockedDates)
                    ? staff.blockedDates
                    : Array.isArray(staff.schedule?.blockedDates)
                        ? staff.schedule.blockedDates
                        : [],
        blockedDateTimes:
            Array.isArray(availability.blockedDateTimes)
                ? availability.blockedDateTimes
                : Array.isArray(staff.blockedDateTimes)
                    ? staff.blockedDateTimes
                    : Array.isArray(staff.schedule?.blockedDateTimes)
                        ? staff.schedule.blockedDateTimes
                        : [],
        blockedTimes:
            Array.isArray(availability.blockedTimes)
                ? availability.blockedTimes
                : Array.isArray(staff.blockedTimes)
                    ? staff.blockedTimes
                    : Array.isArray(staff.schedule?.blockedTimes)
                        ? staff.schedule.blockedTimes
                        : [],
        blockedRanges:
            Array.isArray(availability.blockedRanges)
                ? availability.blockedRanges
                : Array.isArray(staff.schedule?.blockedRanges)
                    ? staff.schedule.blockedRanges
                    : [],
        lunchBreaks:
            Array.isArray(availability.lunchBreaks)
                ? availability.lunchBreaks
                : Array.isArray(staff.breaks)
                    ? staff.breaks
                    : Array.isArray(staff.schedule?.lunchBreaks)
                        ? staff.schedule.lunchBreaks
                        : [],
        calendar:
            availability.calendar ??
            staff.calendar ??
            staff.schedule?.calendar ??
            staff.workingHours?.calendar ??
            {},
    };

}

function clampBookingMinutes(value: any, fallback: number, min = 0, max = 240) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
}

function getProfessionalCalendar(staff: PanelTeamItem | null | undefined): PanelProfessionalCalendar {
    if (!staff) return {};

    const availabilityCalendar =
        staff.availability?.calendar && typeof staff.availability.calendar === "object"
            ? staff.availability.calendar
            : {};

    const directCalendar =
        staff.calendar && typeof staff.calendar === "object"
            ? staff.calendar
            : {};

    const scheduleCalendar =
        staff.schedule?.calendar && typeof staff.schedule.calendar === "object"
            ? staff.schedule.calendar
            : {};

    const workingHoursCalendar =
        staff.workingHours?.calendar && typeof staff.workingHours.calendar === "object"
            ? staff.workingHours.calendar
            : {};

    return {
        ...workingHoursCalendar,
        ...scheduleCalendar,
        ...availabilityCalendar,
        ...directCalendar,
    };
}

function getRowDurationMinutes(row: DbBookingRow, fallback: number) {
    return clampBookingMinutes(
        row?.service_duration_minutes ??
        row?.serviceDurationMinutes,
        fallback,
        15,
        240
    );
}

function getRowGapMinutes(row: DbBookingRow, fallback: number) {
    return clampBookingMinutes(
        row?.gap_minutes ??
        row?.gapMinutes,
        fallback,
        0,
        120
    );
}

function isInRange(
    timeMin: number,
    start: string,
    end: string,
    durationMin: number,
    gapMin = 0
) {
    const startMin = hhmmToMin(start);
    const endMin = hhmmToMin(end);

    if (startMin == null || endMin == null) return false;

    const bookingStart = timeMin;
    const bookingEnd = timeMin + durationMin + gapMin;

    return bookingStart < endMin && bookingEnd > startMin;
}

function buildAllowedTimesForDay(args: {
    staff: PanelTeamItem | null | undefined;
    dateISO: string;
    stepMinutes: number;
    serviceDurationMinutes: number;
    gapMinutes: number;
    morningStart: string;
    morningEnd: string;
    afternoonStart: string;
    afternoonEnd: string;
}) {
    const {
        staff,
        dateISO,
        stepMinutes,
        serviceDurationMinutes,
        gapMinutes,
        morningStart,
        morningEnd,
        afternoonStart,
        afternoonEnd,
    } = args;

    const step = Math.max(15, Math.min(60, Math.floor(stepMinutes || 15)));
    const duration = Math.max(15, Math.min(240, Math.floor(serviceDurationMinutes || 60)));
    const gap = Math.max(0, Math.min(120, Math.floor(gapMinutes || 0)));


    const bag = getAvailabilityBag(staff);
    const d = parseDateISO(dateISO);
    const weekday = d ? weekdaysMapPt(d) : "mon";

    const weekly = bag.weekly ?? {};
    const hasWeeklyConfig =
        weekly && typeof weekly === "object" && Object.prototype.hasOwnProperty.call(weekly, weekday);

    const customRangesRaw = hasWeeklyConfig ? weekly[weekday] : undefined;
    const customRanges = Array.isArray(customRangesRaw) ? customRangesRaw : null;

    const sourceRanges =
        customRanges !== null
            ? customRanges
            : [
                { start: morningStart || "09:00", end: morningEnd || "12:00" },
                { start: afternoonStart || "13:00", end: afternoonEnd || "18:00" },
            ];

    if (!Array.isArray(sourceRanges) || sourceRanges.length === 0) {
        return [];
    }

    const blocks = new Set<string>();
    const blockedTimes = Array.isArray(bag.blockedTimes) ? bag.blockedTimes : [];
    blockedTimes.forEach((t) => {
        const v = safeStr(t);
        if (v) blocks.add(v);
    });

    const lunchBreaks = Array.isArray(bag.lunchBreaks) ? bag.lunchBreaks : [];
    const blockedRanges = Array.isArray(bag.blockedRanges) ? bag.blockedRanges : [];

    const output: string[] = [];

    for (const range of sourceRanges) {
        const startMin = hhmmToMin(range?.start);
        const endMin = hhmmToMin(range?.end);
        if (startMin == null || endMin == null) continue;

        for (let t = startMin; t + duration <= endMin; t += step) {
            const hhmm = minToHHMM(t);

            if (blocks.has(hhmm)) continue;

            const lunchBlocked = lunchBreaks.some((b: any) => {
                const blockWeekday = safeStr(b?.weekday || "").toLowerCase();
                if (blockWeekday && blockWeekday !== weekday) return false;
                return isInRange(t, safeStr(b?.start), safeStr(b?.end), duration, gap);
            });
            if (lunchBlocked) continue;

            const explicitRangeBlocked = blockedRanges.some((b: any) => {
                const blockDate = safeStr(b?.dateISO || "");
                const blockWeekday = safeStr(b?.weekday || "").toLowerCase();

                if (blockDate && blockDate !== dateISO) return false;
                if (!blockDate && blockWeekday && blockWeekday !== weekday) return false;

                return isInRange(t, safeStr(b?.start), safeStr(b?.end), duration, gap);
            });
            if (explicitRangeBlocked) continue;

            output.push(hhmm);
        }
    }

    return Array.from(new Set(output));
}

function dayHasFixedBlock(staff: PanelTeamItem | null | undefined, dateISO: string) {
    const bag = getAvailabilityBag(staff);
    const blockedDates = Array.isArray(bag.blockedDates) ? bag.blockedDates : [];
    return blockedDates.includes(dateISO);
}

function dateTimeIsBlocked(
    staff: PanelTeamItem | null | undefined,
    dateISO: string,
    time: string
) {
    const bag = getAvailabilityBag(staff);
    const list = Array.isArray(bag.blockedDateTimes) ? bag.blockedDateTimes : [];
    return list.includes(`${dateISO} ${time}`);
}

/* =========================
Calendar widget
========================= */

const calNavBtn: React.CSSProperties = {
    padding: "8px 10px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.2)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
    minWidth: 44,
};

const dowRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 8,
};

const dowCell: React.CSSProperties = {
    fontSize: 12,
    opacity: 0.75,
    fontWeight: 900,
    textAlign: "center",
};

const grid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 8,
};

const dayCellEmpty: React.CSSProperties = {
    height: 42,
    borderRadius: 12,
    background: "transparent",
};

function dayCell(selected: boolean, today: boolean, past: boolean, selectedColor: string): React.CSSProperties {
    return {
        height: 42,
        borderRadius: 12,
        border: selected
            ? `1px solid ${selectedColor}`
            : today
                ? "1px solid rgba(255,255,255,0.22)"
                : "1px solid rgba(255,255,255,0.12)",
        background: past
            ? "rgba(255,255,255,0.06)"
            : selected
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.18)",
        color: past ? "rgba(255,255,255,0.35)" : "white",
        cursor: past ? "not-allowed" : "pointer",
        fontWeight: today ? 950 : 900,
        textAlign: "center",
        boxShadow: selected ? `0 0 0 2px rgba(0,0,0,0.18) inset` : "none",
    };
}

function timeChip(active: boolean, blocked: boolean, selectedColor: string): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 999,
        border: active
            ? `1px solid ${selectedColor}`
            : "1px solid rgba(255,255,255,0.12)",
        background: blocked
            ? "rgba(255,255,255,0.08)"
            : active
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.18)",
        color: blocked ? "rgba(255,255,255,0.35)" : "white",
        cursor: blocked ? "not-allowed" : "pointer",
        fontWeight: 950,
    };
}

function CalendarWidget({
    tenantSlug,
    selectedStaffId,
    staffItems,
    value,
    onChange,
    stepMinutes,
    serviceDurationMinutes,
    leadMinutes,
    gapMinutes,
    morningStart,
    morningEnd,
    afternoonStart,
    afternoonEnd,
    calNumber,
    calSelected,
}: {
    tenantSlug: string;
    selectedStaffId: string | null;
    staffItems: PanelTeamItem[];
    value: string | null;
    onChange: (v: string) => void;
    stepMinutes: number;
    serviceDurationMinutes: number;
    leadMinutes: number;
    gapMinutes: number;
    morningStart: string;
    morningEnd: string;
    afternoonStart: string;
    afternoonEnd: string;
    calNumber: string;
    calSelected: string;
}) {
    const today = new Date();
    const [month, setMonth] = useState(
        () => new Date(today.getFullYear(), today.getMonth(), 1)
    );
    const [selectedDateISO, setSelectedDateISO] = useState<string>(() =>
        toISODate(today)
    );



    const [dbBookings, setDbBookings] = useState<DbBookingRow[]>([]);
    const [loadingDb, setLoadingDb] = useState(false);

    const selectedStaff = useMemo(() => {
        return staffItems.find((s) => s.id === selectedStaffId) ?? null;
    }, [staffItems, selectedStaffId]);

    const staffKey = useMemo(() => {
        return selectedStaff ? toStaffKey(selectedStaff.name) : null;
    }, [selectedStaff]);

    useEffect(() => {
        if (!value) return;
        const parsed = safeParseSelectedDateTime(value);
        if (!parsed) return;
        setSelectedDateISO(parsed.dateISO);
        setMonth(
            new Date(
                Number(parsed.dateISO.slice(0, 4)),
                Number(parsed.dateISO.slice(5, 7)) - 1,
                1
            )
        );
    }, [value]);

    useEffect(() => {
        let alive = true;

        async function loadBookings() {
            if (!tenantSlug || !selectedStaff?.name || !selectedDateISO) {
                if (alive) setDbBookings([]);
                return;
            }

            setLoadingDb(true);
            try {
                const url =
                    `/api/public/booking?tenant=${encodeURIComponent(tenantSlug)}` +
                    `&dateISO=${encodeURIComponent(selectedDateISO)}` +
                    `&staffName=${encodeURIComponent(selectedStaff.name)}`;

                const res = await fetch(url, { cache: "no-store" });
                const data = await res.json().catch(() => ({} as any));

                const rows = Array.isArray(data?.bookings)
                    ? (data.bookings as DbBookingRow[])
                    : [];

                if (alive) setDbBookings(rows);
            } catch {
                if (alive) setDbBookings([]);
            } finally {
                if (alive) setLoadingDb(false);
            }
        }

        loadBookings();

        return () => {
            alive = false;
        };
    }, [tenantSlug, selectedStaff?.name, selectedDateISO]);

    const monthLabel = month.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
    });
    const days = useMemo(() => buildMonthGrid(month), [month]);

    const times = useMemo(() => {
        return buildAllowedTimesForDay({
            staff: selectedStaff,
            dateISO: selectedDateISO,
            stepMinutes,
            serviceDurationMinutes,
            gapMinutes,
            morningStart,
            morningEnd,
            afternoonStart,
            afternoonEnd,
        });
    }, [
        selectedStaff,
        selectedDateISO,
        stepMinutes,
        serviceDurationMinutes,
        gapMinutes,
        morningStart,
        morningEnd,
        afternoonStart,
        afternoonEnd,
    ]);

    const bookedLocal = useMemo(
        () => loadBookedSlots(tenantSlug, staffKey),
        [tenantSlug, staffKey]
    );

    function getDbBookingsForStaffAndDay(dateISO: string) {
        return dbBookings.filter((b) => {
            const d =
                safeStr((b as any)?.date_iso) ||
                safeStr((b as any)?.dateISO);

            if (d !== dateISO) return false;

            const sn =
                safeStr((b as any)?.staff_name) ||
                safeStr((b as any)?.staffName);

            const bk = toStaffKey(sn);
            return !!staffKey && bk === staffKey;
        });
    }

    function isBlocked(dateISO: string, time: string) {
        if (!staffKey) return true;
        if (!selectedStaff) return true;

        if (dayHasFixedBlock(selectedStaff, dateISO)) return true;
        if (dateTimeIsBlocked(selectedStaff, dateISO, time)) return true;

        if (bookedLocal.some((s) => s.dateISO === dateISO && s.time === time)) return true;

        const dayBookings = getDbBookingsForStaffAndDay(dateISO);

        const candidateStart = hhmmToMin(time);
        if (candidateStart == null) return true;

        const candidateDuration = Math.max(
            15,
            Math.min(240, Math.floor(serviceDurationMinutes || stepMinutes || 15))
        );

        const candidateGap = Math.max(
            0,
            Math.min(120, Math.floor(gapMinutes || 0))
        );

        const candidateEnd = candidateStart + candidateDuration + candidateGap;

        for (const b of dayBookings) {
            const bookedTime = safeStr((b as any)?.time);
            const existingStart = hhmmToMin(bookedTime);
            if (existingStart == null) continue;

            const existingDuration = getRowDurationMinutes(
                b,
                Math.max(15, Math.min(240, Math.floor(stepMinutes || 15)))
            );

            const existingGap = getRowGapMinutes(
                b,
                Math.max(0, Math.min(120, Math.floor(gapMinutes || 0)))
            );

            const existingEnd = existingStart + existingDuration + existingGap;

            const overlaps =
                candidateStart < existingEnd &&
                candidateEnd > existingStart;

            if (overlaps) return true;
        }
        const now = new Date();
        const dt = fromISO(dateISO, time);
        const lead = Math.max(0, Math.min(240, Math.floor(leadMinutes || 10)));

        if (sameDay(now, dt) && dt.getTime() < now.getTime() + lead * 60000) {
            return true;
        }

        return false;
    }

    function dayHasAnyAvailableTime(dateISO: string) {
        if (!selectedStaff) return false;
        if (dayHasFixedBlock(selectedStaff, dateISO)) return false;

        const allowed = buildAllowedTimesForDay({
            staff: selectedStaff,
            dateISO,
            stepMinutes,
            serviceDurationMinutes,
            gapMinutes,
            morningStart,
            morningEnd,
            afternoonStart,
            afternoonEnd,
        });

        if (!allowed.length) return false;

        return allowed.some((time) => !isBlocked(dateISO, time));
    }
    const selectedTime = useMemo(() => {
        if (!value) return null;
        const parsed = safeParseSelectedDateTime(value);
        return parsed?.time ?? null;
    }, [value]);

    return (
        <div style={{ display: "grid", gap: 12 }}>
            {!staffKey ? (
                <div style={{ fontSize: 12, opacity: 0.75 }}>
                    Escolha um <b>profissional</b> primeiro para liberar os horários.
                </div>
            ) : null}

            {loadingDb ? (
                <div style={{ fontSize: 12, opacity: 0.7 }}>
                    Sincronizando horários...
                </div>
            ) : null}

            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                }}
            >
                <button onClick={() => setMonth(addMonths(month, -1))} style={calNavBtn}>
                    ←
                </button>

                <div style={{ fontWeight: 950, textTransform: "capitalize" }}>
                    {monthLabel}
                </div>

                <button onClick={() => setMonth(addMonths(month, 1))} style={calNavBtn}>
                    →
                </button>
            </div>

            <div style={dowRow}>
                {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"].map((d, idx) => (
                    <div key={`${d}-${idx}`} style={{ ...dowCell, color: calNumber }}>
                        {d}
                    </div>
                ))}
            </div>

            <div style={grid}>
                {days.map((d, idx) => {
                    if (!d) return <div key={idx} style={dayCellEmpty} />;

                    const dateISO = toISODate(d);
                    const isToday = toISODate(today) === dateISO;
                    const isSelected = selectedDateISO === dateISO;
                    const isPastDay =
                        d.getTime() <
                        new Date(
                            today.getFullYear(),
                            today.getMonth(),
                            today.getDate()
                        ).getTime();

                    const blockedDay =
                        !!selectedStaff && !dayHasAnyAvailableTime(dateISO);
                    return (
                        <button
                            key={idx}
                            onClick={() => !isPastDay && !blockedDay && setSelectedDateISO(dateISO)}
                            disabled={isPastDay || blockedDay}
                            style={dayCell(
                                isSelected,
                                isToday,
                                isPastDay || blockedDay,
                                calSelected
                            )}
                            title={
                                blockedDay
                                    ? "Dia bloqueado"
                                    : isPastDay
                                        ? "Dia passado"
                                        : dateISO
                            }
                        >
                            {d.getDate()}
                        </button>
                    );
                })}
            </div>

            <div style={{ fontWeight: 900, opacity: 0.85 }}>
                Horários disponíveis
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {times.map((t) => {
                    const blocked = isBlocked(selectedDateISO, t);
                    const active =
                        selectedTime === t &&
                        safeParseSelectedDateTime(value || "")?.dateISO ===
                        selectedDateISO;

                    return (
                        <button
                            key={t}
                            onClick={() => !blocked && onChange(`${selectedDateISO} ${t}`)}
                            disabled={blocked}
                            style={timeChip(active, blocked, calSelected)}
                            title={
                                !staffKey
                                    ? "Escolha um profissional"
                                    : blocked
                                        ? "Indisponível"
                                        : "Selecionar"
                            }
                        >
                            {t}
                        </button>
                    );
                })}
            </div>

            <div style={{ fontSize: 12, opacity: 0.65 }}>
                Grade: <b>{stepMinutes}min</b> • Serviço: <b>{serviceDurationMinutes}min</b> • Gap: <b>{gapMinutes}min</b> • Lead: <b>{leadMinutes}min</b>
            </div>
        </div>
    );
}

/* =========================
Assinatura tab
========================= */

function AssinaturaTab({
    slug,
    primary,
    initialCpf,
    plans,
    onStatus,
}: {
    slug: string;
    primary: string;
    initialCpf?: string;
    plans: PanelPlanItem[];
    onStatus?: (s: { active: boolean; remaining: number | null; cpf?: string }) => void;
}) {
    const [tenant, setTenant] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const [cpf, setCpf] = useState(initialCpf ?? "");
    const cpfDigits = useMemo(() => onlyDigits(cpf), [cpf]);

    const [subInfo, setSubInfo] = useState<{
        active: boolean;
        remaining: number | null;
    } | null>(null);

    const [checking, setChecking] = useState(false);

    useEffect(() => {
        let alive = true;

        async function loadTenant() {
            setLoading(true);
            try {
                const res = await fetch(`/api/public/tenant/${slug}`, {
                    cache: "no-store",
                });
                const data = (await res.json().catch(() => null)) as
                    | TenantPublicResp
                    | null;
                if (alive) setTenant(data?.tenant ?? null);
            } catch {
                if (alive) setTenant(null);
            } finally {
                if (alive) setLoading(false);
            }
        }

        loadTenant();
        return () => {
            alive = false;
        };
    }, [slug]);

    async function assinar(plan: PanelPlanItem) {
        const digits = cpfDigits;
        if (!digits || digits.length < 11) {
            alert("CPF obrigatório para assinatura.");
            return;
        }

        const email =
            safeStr(
                tenant?.siteConfigJson?.notifications?.ownerEmail ||
                tenant?.siteConfigJson?.ownerEmail ||
                tenant?.siteConfigJson?.email
            ) || "";

        if (!email || !email.includes("@")) {
            alert(
                "Configure um e-mail válido no estabelecimento para criar a assinatura."
            );
            return;
        }

        const res = await fetch("/api/subscriptions/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                tenantSlug: slug,
                cpf: digits,
                email,
                planId: String(plan?.id ?? plan?.name ?? "plan"),
                planName: String(plan?.name ?? "Plano"),
                amount: Number(plan?.price ?? 0),
                bookingsPerMonth: Number(plan?.bookingsPerMonth ?? 1),
            }),
        });

        const data = await res.json().catch(() => ({} as any));

        if (!res.ok) {
            alert(data?.error || "Falha ao criar assinatura.");
            console.error("subscription create fail:", data);
            return;
        }

        if (data?.init_point) {
            window.location.href = data.init_point;
            return;
        }

        alert("Assinatura criada. Verifique no Mercado Pago.");
    }

    async function checarAssinatura() {
        const digits = cpfDigits;
        if (!digits || digits.length < 11) {
            setSubInfo(null);
            onStatus?.({ active: false, remaining: null });
            return;
        }

        setChecking(true);
        try {
            const res = await fetch(
                `/api/subscriptions/status?tenant=${encodeURIComponent(
                    slug
                )}&cpf=${encodeURIComponent(digits)}`,
                { cache: "no-store" }
            );

            if (!res.ok) {
                setSubInfo(null);
                onStatus?.({ active: false, remaining: null });
                return;
            }

            const data = await res.json().catch(() => null);
            const active = !!data?.active;
            const remaining =
                typeof data?.remaining === "number" && Number.isFinite(data.remaining)
                    ? data.remaining
                    : null;

            setSubInfo({ active, remaining });
            onStatus?.({ active, remaining, cpf: digits });
        } catch {
            setSubInfo(null);
            onStatus?.({ active: false, remaining: null });
        } finally {
            setChecking(false);
        }
    }

    useEffect(() => {
        if (cpfDigits.length >= 11) checarAssinatura();
        else {
            setSubInfo(null);
            onStatus?.({ active: false, remaining: null });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cpfDigits]);

    if (loading) return <div style={{ opacity: 0.85 }}>Carregando assinatura…</div>;

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card title="Assinatura mensal">
                <div style={{ display: "grid", gap: 10 }}>
                    <div style={{ fontSize: 13, opacity: 0.85 }}>
                        Use seu CPF para assinar e liberar agendamento sem pagar.
                    </div>

                    <input
                        placeholder="Digite seu CPF"
                        value={cpf}
                        onChange={(e) => setCpf(e.target.value)}
                        style={inp}
                    />

                    <div style={{ fontSize: 12, opacity: 0.72 }}>
                        A assinatura será criada usando o e-mail configurado no
                        estabelecimento.
                    </div>

                    <div
                        style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                            flexWrap: "wrap",
                        }}
                    >
                        <button
                            onClick={checarAssinatura}
                            disabled={checking || cpfDigits.length < 11}
                            style={{
                                padding: "10px 12px",
                                borderRadius: 14,
                                border: "1px solid rgba(255,255,255,0.12)",
                                background: checking
                                    ? "rgba(255,255,255,0.08)"
                                    : "rgba(0,0,0,0.25)",
                                color: "white",
                                cursor: checking ? "not-allowed" : "pointer",
                                fontWeight: 900,
                            }}
                        >
                            {checking ? "Verificando…" : "Verificar assinatura"}
                        </button>

                        {subInfo?.active ? (
                            <div
                                style={{
                                    padding: "8px 10px",
                                    borderRadius: 999,
                                    background: "rgba(34,197,94,0.18)",
                                    border: "1px solid rgba(34,197,94,0.35)",
                                    color: "rgba(255,255,255,0.92)",
                                    fontWeight: 900,
                                    fontSize: 12,
                                }}
                            >
                                ✨ Assinatura ativa
                                {typeof subInfo.remaining === "number"
                                    ? ` • ${subInfo.remaining} restante(s) este mês`
                                    : ""}
                            </div>
                        ) : cpfDigits.length >= 11 ? (
                            <div
                                style={{
                                    padding: "8px 10px",
                                    borderRadius: 999,
                                    background: "rgba(248,113,113,0.12)",
                                    border: "1px solid rgba(248,113,113,0.28)",
                                    color: "rgba(255,255,255,0.90)",
                                    fontWeight: 900,
                                    fontSize: 12,
                                }}
                            >
                                Sem assinatura ativa
                            </div>
                        ) : null}
                    </div>
                </div>
            </Card>

            <Card title="Planos disponíveis">
                {plans.length === 0 ? (
                    <div style={{ opacity: 0.8 }}>
                        Nenhum plano cadastrado no painel.
                    </div>
                ) : (
                    <div style={{ display: "grid", gap: 10 }}>
                        {plans.map((plan, idx) => (
                            <div
                                key={plan.id ?? idx}
                                style={{
                                    borderRadius: 16,
                                    border: "1px solid rgba(255,255,255,0.10)",
                                    background: "rgba(0,0,0,0.16)",
                                    padding: 14,
                                    display: "grid",
                                    gap: 8,
                                }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        gap: 10,
                                    }}
                                >
                                    <div style={{ fontWeight: 950 }}>
                                        {plan.name ?? "Plano"}
                                    </div>
                                    <div style={{ fontWeight: 950 }}>
                                        {`${toMoney(plan.price)}/mês`}
                                    </div>
                                </div>

                                <div style={{ fontSize: 13, opacity: 0.8 }}>
                                    {plan.description ?? ""}
                                </div>

                                <div style={{ fontSize: 13, opacity: 0.9 }}>
                                    Inclui{" "}
                                    <b>{Number(plan.bookingsPerMonth ?? 1)}</b>{" "}
                                    agendamento(s) por mês.
                                </div>

                                <button
                                    onClick={() => assinar(plan)}
                                    style={{
                                        marginTop: 4,
                                        padding: "12px 14px",
                                        borderRadius: 14,
                                        border: "none",
                                        background: primary,
                                        color: "#07120c",
                                        fontWeight: 950,
                                        cursor: "pointer",
                                    }}
                                >
                                    Assinar agora
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
}

/* =========================
Main
========================= */

export default function BookingClientBarbeariaOdonto({
    slug,
    customer,
}: {
    slug: string;
    customer?: BookingCustomerGateRecord | null;
}) {

    const [tenant, setTenant] = useState<any>(null);
    const [loadingTenant, setLoadingTenant] = useState(true);

    const [identifiedCustomer, setIdentifiedCustomer] =
        useState<BookingCustomerGateRecord | null>(customer ?? null);

    const [subState, setSubState] = useState<{
        active: boolean;
        remaining: number | null;
        cpf?: string;
    }>({
        active: false,
        remaining: null,
    });


    const [liveProducts, setLiveProducts] = useState<PanelProductItem[]>([]);

    const [subBadge, setSubBadge] = useState<string | null>(null);

    const [liveStaff, setLiveStaff] = useState<PanelTeamItem[]>([]);
    const [liveServices, setLiveServices] = useState<PanelServiceItem[]>([]);
    const [livePlans, setLivePlans] = useState<PanelPlanItem[]>([]);

    const [activeTab, setActiveTab] = useState<BookingBottomTab>("home");
    const [selectedProducts, setSelectedProducts] = useState<SelectedBookingProduct[]>([]);
    const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
    const [cartOpen, setCartOpen] = useState(false);
    const [buyProductsOnly, setBuyProductsOnly] = useState(false);


    const [forceCheckoutOnlyProducts, setForceCheckoutOnlyProducts] = useState(false);

    const [units, setUnits] = useState<BookingUnitItem[]>([]);
    const [unitsEnabled, setUnitsEnabled] = useState(false);

    const [selectedServiceIdsForSuggestions, setSelectedServiceIdsForSuggestions] = useState<string[]>([]);


    const [productsEnabled, setProductsEnabled] = useState(false);

    const cartItemsCount = useMemo(() => {
        return selectedProducts.reduce((acc, item) => {
            return acc + Number(item.quantity || 0);
        }, 0);
    }, [selectedProducts]);

    const cartTotal = useMemo(() => {
        return selectedProducts.reduce((acc, item) => {
            const unitPrice =
                Number(item.price || 0) > 0
                    ? Number(item.price || 0)
                    : Number((item as any).lineTotal || 0) > 0 && Number(item.quantity || 0) > 0
                        ? Number((item as any).lineTotal || 0) / Number(item.quantity || 0)
                        : 0;

            return acc + unitPrice * Number(item.quantity || 0);
        }, 0);
    }, [selectedProducts]);

    const hasCartItems = cartItemsCount > 0;

    const cartDrawerItems = useMemo(() => {
        return selectedProducts
            .filter((item) => Number(item.quantity || 0) > 0)
            .map((item) => {
                const quantity = Number(item.quantity || 0);
                const unitPrice =
                    Number(item.price || 0) > 0
                        ? Number(item.price || 0)
                        : Number((item as any).lineTotal || 0) > 0 && quantity > 0
                            ? Number((item as any).lineTotal || 0) / quantity
                            : 0;

                return {
                    id: String(item.id),
                    name: String(item.name || "Produto"),
                    quantity,
                    price: unitPrice,
                    imageUrl:
                        (item as any).imageUrl ||
                        (item as any).image ||
                        (item as any).photoUrl ||
                        null,
                };
            });
    }, [selectedProducts]);

    const cartSelectedServiceName = useMemo(() => {
        if (!liveServices.length) return null;
        if (!selectedServiceIdsForSuggestions.length) return null;

        const names = liveServices
            .filter((service) => selectedServiceIdsForSuggestions.includes(service.id))
            .map((service) => safeStr(service.name))
            .filter(Boolean);

        if (!names.length) return null;

        return names.join(" + ");
    }, [liveServices, selectedServiceIdsForSuggestions]);

    useEffect(() => {
        let alive = true;

        async function load() {
            setLoadingTenant(true);

            try {
                const tenantData = await fetchFirstOk<TenantPublicResp>([
                    `/api/public/tenant/${slug}`,
                ]);

                const tenantResp = tenantData?.tenant ?? null;
                if (!alive) return;

                setTenant(tenantResp);

                const rawUnitsEnabled = Boolean(
                    tenantResp?.siteConfigJson?.units?.enabled === true ||
                    tenantResp?.siteConfigJson?.unidades?.enabled === true
                );

                setUnitsEnabled(rawUnitsEnabled);

                const rawUnits = Array.isArray(tenantResp?.siteConfigJson?.units?.items)
                    ? tenantResp.siteConfigJson.units.items
                    : Array.isArray(tenantResp?.siteConfigJson?.unidades?.items)
                        ? tenantResp.siteConfigJson.unidades.items
                        : [];

                const normalizedUnits: BookingUnitItem[] = rawUnits
                    .map((item: any) => ({
                        id: safeStr(item?.id),
                        name: safeStr(item?.name) || "Unidade",
                        address: safeStr(item?.address || item?.endereco) || undefined,
                        imageUrl:
                            safeStr(item?.imageUrl) ||
                            safeStr(item?.image_url) ||
                            undefined,
                        active: item?.active === false ? false : true,
                    }))
                    .filter((item: BookingUnitItem) => item.id && item.name && item.active !== false);
                setUnits(normalizedUnits);

                if (rawUnitsEnabled && normalizedUnits.length === 1) {
                    setSelectedUnitId(normalizedUnits[0].id);
                }

                const rawProductsEnabled = Boolean(
                    tenantResp?.siteConfigJson?.products?.enabled ||
                    tenantResp?.siteConfigJson?.loja?.enabled ||
                    tenantResp?.siteConfigJson?.store?.enabled
                );
                setProductsEnabled(rawProductsEnabled);

                const teamData = await fetchFirstOk<any>([
                    `/api/painel/${encodeURIComponent(slug)}/team?onlyAttendants=true`,
                    `/api/painel/${encodeURIComponent(slug)}/equipe?onlyAttendants=true`,
                    `/api/painel/${encodeURIComponent(slug)}/staff?onlyAttendants=true`,
                ]);



                const servicesData = await fetchFirstOk<any>([
                    `/api/painel/${encodeURIComponent(slug)}/services`,
                    `/api/painel/${encodeURIComponent(slug)}/servicos`,
                ]);

                const productsData = await fetchFirstOk<any>([
                    `/api/admin/products?tenantSlug=${encodeURIComponent(slug)}`,
                    `/api/painel/${encodeURIComponent(slug)}/products`,
                    `/api/painel/${encodeURIComponent(slug)}/produtos`,
                ]);

                const plansData = await fetchFirstOk<any>([
                    `/api/painel/${encodeURIComponent(slug)}/plans`,
                    `/api/painel/${encodeURIComponent(slug)}/subscriptions/plans`,
                    `/api/painel/${encodeURIComponent(slug)}/assinaturas/planos`,
                ]);

                if (!alive) return;

                const teamRows = Array.isArray(teamData?.members)
                    ? teamData.members
                    : Array.isArray(teamData?.team)
                        ? teamData.team
                        : Array.isArray(teamData?.staff)
                            ? teamData.staff
                            : Array.isArray(teamData?.items)
                                ? teamData.items
                                : Array.isArray(tenantResp?.siteConfigJson?.staff)
                                    ? tenantResp.siteConfigJson.staff
                                    : [];

                const normalizedStaff: PanelTeamItem[] = teamRows
                    .map((item: any) => ({
                        id: safeStr(item?.id),
                        name: safeStr(item?.name),
                        photoUrl:
                            safeStr(item?.photoUrl) ||
                            safeStr(item?.photo_url) ||
                            safeStr(item?.imageUrl) ||
                            null,
                        active: item?.active === false ? false : true,
                        attendant: item?.attendant === true,
                        type: safeStr(item?.type).toLowerCase(),

                        availability:
                            item?.availability && typeof item.availability === "object"
                                ? item.availability
                                : undefined,

                        calendar:
                            item?.calendar && typeof item.calendar === "object"
                                ? item.calendar
                                : item?.availability?.calendar && typeof item.availability.calendar === "object"
                                    ? item.availability.calendar
                                    : item?.schedule?.calendar && typeof item.schedule.calendar === "object"
                                        ? item.schedule.calendar
                                        : item?.workingHours?.calendar && typeof item.workingHours.calendar === "object"
                                            ? item.workingHours.calendar
                                            : undefined,

                        schedule:
                            item?.schedule && typeof item.schedule === "object"
                                ? item.schedule
                                : undefined,

                        workingHours:
                            item?.workingHours && typeof item.workingHours === "object"
                                ? item.workingHours
                                : undefined,

                        blockedDates: Array.isArray(item?.blockedDates)
                            ? item.blockedDates
                            : [],
                        blockedDateTimes: Array.isArray(item?.blockedDateTimes)
                            ? item.blockedDateTimes
                            : [],
                        blockedTimes: Array.isArray(item?.blockedTimes)
                            ? item.blockedTimes
                            : [],
                        breaks: Array.isArray(item?.breaks) ? item.breaks : [],
                    }))
                setLiveStaff(normalizedStaff);
                console.log("TEAM RAW:", teamRows);
                console.log("TEAM NORMALIZED:", normalizedStaff);

                const serviceRows = Array.isArray(servicesData?.services)
                    ? servicesData.services
                    : Array.isArray(servicesData?.items)
                        ? servicesData.items
                        : Array.isArray(tenantResp?.siteConfigJson?.services)
                            ? tenantResp.siteConfigJson.services
                            : [];

                const normalizedServices: PanelServiceItem[] = serviceRows
                    .map((item: any) => ({
                        id: safeStr(item?.id),
                        name: safeStr(item?.name),
                        description: safeStr(item?.description) || null,
                        price: parseNumber(item?.price),
                        duration:
                            parseNumber(
                                item?.duration ??
                                item?.durationMin ??
                                item?.durationMinutes ??
                                item?.minutes
                            ) || null,
                        durationMinutes:
                            parseNumber(
                                item?.durationMinutes ??
                                item?.duration ??
                                item?.durationMin ??
                                item?.minutes
                            ) || null,
                        active: item?.active === false ? false : true,
                    }))
                    .filter(
                        (item: PanelServiceItem) =>
                            item.id && item.name && item.active !== false
                    );

                setLiveServices(normalizedServices);

                const productRows = Array.isArray(productsData?.products)
                    ? productsData.products
                    : Array.isArray(productsData?.items)
                        ? productsData.items
                        : Array.isArray(productsData)
                            ? productsData
                            : Array.isArray(tenantResp?.siteConfigJson?.products?.items)
                                ? tenantResp.siteConfigJson.products.items
                                : Array.isArray(tenantResp?.siteConfigJson?.loja?.items)
                                    ? tenantResp.siteConfigJson.loja.items
                                    : [];

                const normalizedProducts: PanelProductItem[] = productRows
                    .map((item: any) => ({
                        id: safeStr(item?.id),
                        name: safeStr(item?.name),
                        description: safeStr(item?.description) || null,
                        price: parseNumber(item?.price),
                        imageUrl:
                            safeStr(item?.imageUrl) ||
                            safeStr(item?.image_url) ||
                            safeStr(item?.photoUrl) ||
                            safeStr(item?.thumbUrl) ||
                            null,
                        active: item?.active === false ? false : true,
                        category: safeStr(item?.category) || null,
                        tags: Array.isArray(item?.tags)
                            ? item.tags.map((tag: any) => safeStr(tag)).filter(Boolean)
                            : null,
                    }))
                    .filter(
                        (item: PanelProductItem) =>
                            item.id &&
                            item.name &&
                            item.active !== false &&
                            Number(item.price || 0) > 0
                    );

                setLiveProducts(normalizedProducts);

                const planRows = Array.isArray(plansData?.plans)
                    ? plansData.plans
                    : Array.isArray(plansData?.items)
                        ? plansData.items
                        : Array.isArray(tenantResp?.siteConfigJson?.assinatura_tabs?.plans)
                            ? tenantResp.siteConfigJson.assinatura_tabs.plans
                            : Array.isArray(tenantResp?.siteConfigJson?.subscriptions?.plans)
                                ? tenantResp.siteConfigJson.subscriptions.plans
                                : [];

                const normalizedPlans: PanelPlanItem[] = planRows
                    .map((item: any) => ({
                        id: safeStr(item?.id || item?.planId || item?.name),
                        name: safeStr(item?.name) || "Plano",
                        description: safeStr(item?.description) || null,
                        price: parseNumber(item?.price),
                        bookingsPerMonth:
                            parseNumber(
                                item?.bookingsPerMonth ?? item?.bookings_per_month
                            ) || null,
                        active: item?.active === false ? false : true,
                    }))
                    .filter(
                        (item: PanelPlanItem) =>
                            item.id && item.name && item.active !== false
                    );

                setLivePlans(normalizedPlans);
            } finally {
                if (alive) setLoadingTenant(false);
            }
        }

        load();

        return () => {
            alive = false;
        };
    }, [slug]);

    useEffect(() => {
        if (!unitsEnabled) {
            setSelectedUnitId(null);
            return;
        }

        if (units.length === 0) {
            setSelectedUnitId(null);
            return;
        }

        const exists = units.some((unit) => unit.id === selectedUnitId);
        if (!exists) {
            setSelectedUnitId(units.length === 1 ? units[0].id : null);
        }
    }, [unitsEnabled, units, selectedUnitId]);

    useEffect(() => {
        if (customer) {
            setIdentifiedCustomer(customer);
            return;
        }

        try {
            const raw = localStorage.getItem(`timeflow:customer:${slug}`);
            if (!raw) return;

            const parsed = JSON.parse(raw);
            if (parsed?.cpf) setIdentifiedCustomer(parsed);
        } catch {
            // silêncio
        }
    }, [slug, customer]);

    useEffect(() => {
        const customerCpf = safeStr(identifiedCustomer?.cpf);
        if (!customerCpf) return;

        setSubState((prev) => {
            if (prev.cpf === customerCpf) return prev;
            return { ...prev, cpf: customerCpf };
        });
    }, [identifiedCustomer]);




    const primary = useMemo(() => {
        const fromBrand = tenant?.brand?.primaryColor;
        const fromTheme = tenant?.themeJson?.primary;
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.primary;
        return clampHex(fromBrand || fromThemeColors || fromTheme, "#22c55e");
    }, [tenant]);

    const secondary = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.secondary;
        const fromTheme = tenant?.themeJson?.secondary;
        return clampHex(fromThemeColors || fromTheme, "#0f1115");
    }, [tenant]);

    const textColor = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.text;
        return safeStr(fromThemeColors) || "#F3F4F6";
    }, [tenant]);

    const titleColor = useMemo(() => {
        const fromThemeColors = tenant?.siteConfigJson?.themeColors?.title;
        return safeStr(fromThemeColors) || "#FFFFFF";
    }, [tenant]);

    const customerGateEnabled = useMemo(() => {
        return isCustomerGateEnabled(tenant?.siteConfigJson ?? {});
    }, [tenant]);

    const assinaturaEnabled = useMemo(() => {
        return isAssinaturaEnabled(tenant?.siteConfigJson ?? {});
    }, [tenant]);

    const showAssinaturaTab = useMemo(() => {
        return assinaturaEnabled && livePlans.length > 0;
    }, [assinaturaEnabled, livePlans]);

    useEffect(() => {
        if (activeTab === "assinatura" && !showAssinaturaTab) {
            setActiveTab("home");
        }
    }, [activeTab, showAssinaturaTab]);

    useEffect(() => {
        if (activeTab === "produtos" && !productsEnabled) {
            setActiveTab("home");
        }
    }, [activeTab, productsEnabled]);

    useEffect(() => {
        if (!hasCartItems) {
            setCartOpen(false);
            setBuyProductsOnly(false);
            setForceCheckoutOnlyProducts(false);
        }
    }, [hasCartItems]);

    useEffect(() => {
        if (activeTab !== "produtos") {
            setCartOpen(false);
        }
    }, [activeTab]);

    useEffect(() => {
        console.log("siteConfigJson assinatura:", tenant?.siteConfigJson?.assinatura_tabs);
        console.log("assinaturaEnabled:", assinaturaEnabled);
    }, [tenant, assinaturaEnabled]);



    const logoUrl = tenant?.brand?.logoUrl ?? null;
    const bgUrl = tenant?.brand?.bgUrl ?? null;
    const tenantName = String(tenant?.name ?? "Agendamento")
        .replace(/^cliente[-\s_]*/i, "")
        .replace(/^cliente\s+/i, "")
        .trim();

    const customerName = safeStr(identifiedCustomer?.fullName);
    const customerCpf = safeStr(identifiedCustomer?.cpf);
    const customerRecord = identifiedCustomer;

    const suggestedProducts = useMemo(() => {
        if (!productsEnabled || liveProducts.length === 0) return [];

        const selectedServiceNames = liveServices
            .filter((service) => selectedServiceIdsForSuggestions.includes(service.id))
            .map((service) => normalizeText(service.name))
            .filter(Boolean);

        if (selectedServiceNames.length === 0) return [];

        const selectedProductIds = new Set(
            selectedProducts.map((product) => String(product.id))
        );

        const scoredProducts = liveProducts
            .filter((product) => !selectedProductIds.has(String(product.id)))
            .map((product) => {
                const haystack = normalizeText(
                    [
                        product.name,
                        product.description,
                        product.category,
                        Array.isArray(product.tags) ? product.tags.join(" ") : "",
                    ].join(" ")
                );

                let score = 0;
                let reason = "";

                for (const serviceName of selectedServiceNames) {
                    if (includesSome(serviceName, ["barba"])) {
                        if (includesSome(haystack, ["barba", "pomada", "oleo", "óleo", "balm", "shampoo"])) {
                            score += 5;
                            reason = reason || "Combina com barba";
                        }
                    }

                    if (includesSome(serviceName, ["corte", "cabelo", "pezinho", "degrade", "degradê"])) {
                        if (includesSome(haystack, ["pomada", "modelador", "spray", "finalizador", "shampoo"])) {
                            score += 5;
                            reason = reason || "Combina com corte";
                        }
                    }

                    if (includesSome(serviceName, ["hidratacao", "hidratação", "reconstrucao", "reconstrução", "tratamento"])) {
                        if (includesSome(haystack, ["mascara", "máscara", "ampola", "tratamento", "hidratante", "shampoo"])) {
                            score += 5;
                            reason = reason || "Continua o tratamento em casa";
                        }
                    }

                    if (includesSome(serviceName, ["sobrancelha", "limpeza"])) {
                        if (includesSome(haystack, ["serum", "sérum", "gel", "limpeza", "skincare"])) {
                            score += 4;
                            reason = reason || "Boa combinação com esse cuidado";
                        }
                    }
                }

                if (includesSome(haystack, ["kit", "combo"])) {
                    score += 1;
                    reason = reason || "Leve mais resultado pra casa";
                }

                return {
                    id: String(product.id),
                    name: product.name,
                    price: Number(product.price || 0),
                    imageUrl: product.imageUrl ?? null,
                    reason: reason || "Produto recomendado para seu atendimento",
                    score,
                };
            })
            .filter((product) => product.score > 0)
            .sort((a, b) => b.score - a.score || a.price - b.price)
            .slice(0, 4);

        return scoredProducts;
    }, [
        productsEnabled,
        liveProducts,
        liveServices,
        selectedProducts,
        selectedServiceIdsForSuggestions,
    ]);

    const handleAddSuggestedProduct = (product: PanelProductItem) => {
        setSelectedProducts((prev) => {
            const existing = prev.find(
                (item) => String(item.id) === String(product.id)
            );

            if (existing) {
                return prev.map((item) => {
                    if (String(item.id) !== String(product.id)) return item;

                    const nextQty = Number(item.quantity || 0) + 1;
                    const unitPrice = Number(item.price || product.price || 0);

                    return {
                        ...item,
                        quantity: nextQty,
                        price: unitPrice,
                        lineTotal: unitPrice * nextQty,
                        imageUrl:
                            item.imageUrl ??
                            product.imageUrl ??
                            null,
                    };
                });
            }

            const unitPrice = Number(product.price || 0);

            return [
                ...prev,
                {
                    id: String(product.id),
                    name: product.name,
                    quantity: 1,
                    price: unitPrice,
                    lineTotal: unitPrice,
                    imageUrl: product.imageUrl ?? null,
                } as SelectedBookingProduct,
            ];
        });
    };

    const registry = useMemo<WidgetRegistry>(() => {
        return {
            profissional_com_foto: (p: WidgetProps) => {
                const staff = liveStaff;

                return (
                    <Card
                        title="Escolha o profissional"
                        right={
                            <span style={{ fontSize: 12, opacity: 0.75 }}>
                                Seleção premium ✨
                            </span>
                        }
                    >
                        {staff.length === 0 ? (
                            <div style={{ opacity: 0.8 }}>
                                Nenhum atendente ativo foi encontrado para este estabelecimento.
                            </div>
                        ) : (
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                        "repeat(auto-fit, minmax(220px, 1fr))",
                                    gap: 12,
                                }}
                            >
                                {staff.map((s) => {
                                    const active = p.state.selectedStaff === s.id;
                                    const photoUrl = safeStr(
                                        s.photoUrl || ""
                                    );

                                    return (
                                        <button
                                            key={s.id || s.name}
                                            onClick={() =>
                                                p.state.setSelectedStaff(s.id)
                                            }


                                            style={{
                                                textAlign: "left",
                                                padding: 12,
                                                borderRadius: 16,
                                                border: active
                                                    ? `1px solid ${p.primary}`
                                                    : "1px solid rgba(255,255,255,0.12)",
                                                background: active
                                                    ? `linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.30) 100%)`
                                                    : "rgba(0,0,0,0.22)",
                                                color: "white",
                                                cursor: "pointer",
                                                boxShadow: active
                                                    ? `0 0 0 3px rgba(0,0,0,0.18), 0 14px 50px rgba(0,0,0,0.45)`
                                                    : "none",
                                                transform: "translateY(0px)",
                                                transition:
                                                    "transform .12s ease, box-shadow .12s ease, border-color .12s ease",
                                                display: "flex",
                                                gap: 12,
                                                alignItems: "center",
                                                minWidth: 0,
                                            }}
                                        >
                                            <div
                                                style={{
                                                    width: 72,
                                                    height: 72,
                                                    borderRadius: 16,
                                                    overflow: "hidden",
                                                    border: active
                                                        ? `1px solid rgba(255,255,255,0.22)`
                                                        : "1px solid rgba(255,255,255,0.12)",
                                                    background:
                                                        "rgba(255,255,255,0.08)",
                                                    flexShrink: 0,
                                                    position: "relative",
                                                    boxShadow: active
                                                        ? `0 0 0 6px rgba(34,197,94,0.10)`
                                                        : "none",
                                                }}
                                            >
                                                {photoUrl ? (
                                                    <img
                                                        src={photoUrl}
                                                        alt={s.name}
                                                        style={{
                                                            width: "100%",
                                                            height: "100%",
                                                            objectFit: "cover",
                                                        }}
                                                    />
                                                ) : (
                                                    <div
                                                        style={{
                                                            width: "100%",
                                                            height: "100%",
                                                            display: "grid",
                                                            placeItems: "center",
                                                            fontWeight: 950,
                                                            opacity: 0.85,
                                                        }}
                                                    >
                                                        {String(s.name || "?")
                                                            .slice(0, 1)
                                                            .toUpperCase()}
                                                    </div>
                                                )}
                                                {active ? (
                                                    <div
                                                        style={{
                                                            position: "absolute",
                                                            right: 6,
                                                            bottom: 6,
                                                            width: 12,
                                                            height: 12,
                                                            borderRadius: 999,
                                                            background: p.primary,
                                                            border:
                                                                "2px solid rgba(0,0,0,0.65)",
                                                            boxShadow:
                                                                "0 10px 18px rgba(0,0,0,0.35)",
                                                        }}
                                                    />
                                                ) : null}
                                            </div>

                                            <div style={{ minWidth: 0 }}>
                                                <div
                                                    style={{
                                                        fontWeight: 1000,
                                                        lineHeight: 1.05,
                                                        fontSize: 15,
                                                        whiteSpace: "nowrap",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                    }}
                                                >
                                                    {s.name}
                                                </div>
                                                <div
                                                    style={{
                                                        marginTop: 6,
                                                        fontSize: 12,
                                                        opacity: 0.78,
                                                    }}
                                                >
                                                    {active
                                                        ? "Selecionado"
                                                        : "Toque para escolher"}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                );
            },
            servico_com_valor: (p: WidgetProps) => {
                const services = liveServices;

                const selectedServices: string[] = Array.isArray(p.state.selectedServices)
                    ? p.state.selectedServices
                    : [];

                const selectedIds = selectedServices;

                const selectedServiceObjects = services.filter((item) =>
                    selectedIds.includes(item.id)
                );

                const comboDuration = selectedServiceObjects.reduce((acc, item) => {
                    return acc + Number(item.durationMinutes ?? item.duration ?? 0);
                }, 0);

                const comboPrice = selectedServiceObjects.reduce((acc, item) => {
                    return acc + Number(item.price || 0);
                }, 0);

                const toggleService = (serviceId: string) => {
                    const currentSelected: string[] = Array.isArray(p.state.selectedServices)
                        ? p.state.selectedServices
                        : [];

                    const alreadySelected = currentSelected.includes(serviceId);

                    const nextSelected = alreadySelected
                        ? currentSelected.filter((id) => id !== serviceId)
                        : [...currentSelected, serviceId];

                    if (typeof p.state.setSelectedServices === "function") {
                        p.state.setSelectedServices(nextSelected);
                    }

                    if (
                        typeof p.state.setSelectedServiceSilently === "function"
                    ) {
                        p.state.setSelectedServiceSilently(
                            nextSelected.length === 1 ? nextSelected[0] : null
                        );
                    }
                };

                return (
                    <Card
                        title="Escolha o serviço"
                        right={
                            <span style={{ fontSize: 12, opacity: 0.75 }}>
                                Combo + duração
                            </span>
                        }
                    >
                        <div style={{ display: "grid", gap: 14 }}>
                            {services.length === 0 ? (
                                <div style={{ opacity: 0.8 }}>
                                    Nenhum serviço cadastrado no painel.
                                </div>
                            ) : (
                                <>
                                    <div style={{ display: "grid", gap: 10 }}>
                                        {services.map((s) => {
                                            const active = selectedIds.includes(s.id);

                                            const duration = Number(
                                                s?.durationMinutes ??
                                                s?.duration ??
                                                0
                                            );

                                            const durationLabel =
                                                Number.isFinite(duration) && duration > 0
                                                    ? `${duration} min`
                                                    : null;

                                            return (
                                                <button
                                                    key={s.id || s.name}
                                                    type="button"
                                                    onClick={() => toggleService(s.id)}
                                                    style={{
                                                        padding: 12,
                                                        borderRadius: 16,
                                                        border: active
                                                            ? `1px solid ${p.primary}`
                                                            : "1px solid rgba(255,255,255,0.12)",
                                                        background: active
                                                            ? "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.30) 100%)"
                                                            : "rgba(0,0,0,0.22)",
                                                        color: "white",
                                                        cursor: "pointer",
                                                        textAlign: "left",
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        gap: 12,
                                                        alignItems: "flex-start",
                                                        boxShadow: active
                                                            ? "0 14px 50px rgba(0,0,0,0.40)"
                                                            : "none",
                                                        transition:
                                                            "border-color .12s ease, transform .12s ease",
                                                    }}
                                                >
                                                    <div style={{ minWidth: 0 }}>
                                                        <div
                                                            style={{
                                                                fontWeight: 1000,
                                                                fontSize: 14,
                                                            }}
                                                        >
                                                            {s.name}
                                                        </div>

                                                        <div
                                                            style={{
                                                                opacity: 0.78,
                                                                fontSize: 13,
                                                                marginTop: 6,
                                                            }}
                                                        >
                                                            {s.description
                                                                ? s.description
                                                                : "Sem descrição"}
                                                        </div>

                                                        <div
                                                            style={{
                                                                display: "flex",
                                                                gap: 8,
                                                                flexWrap: "wrap",
                                                                marginTop: 10,
                                                            }}
                                                        >
                                                            {durationLabel ? (
                                                                <span
                                                                    style={{
                                                                        padding: "7px 10px",
                                                                        borderRadius: 999,
                                                                        border: "1px solid rgba(255,255,255,0.12)",
                                                                        background: "rgba(255,255,255,0.06)",
                                                                        fontWeight: 900,
                                                                        fontSize: 12,
                                                                        opacity: 0.92,
                                                                    }}
                                                                >
                                                                    ⏱ {durationLabel}
                                                                </span>
                                                            ) : null}

                                                            {active ? (
                                                                <span
                                                                    style={{
                                                                        padding: "7px 10px",
                                                                        borderRadius: 999,
                                                                        border: "1px solid rgba(255,255,255,0.18)",
                                                                        background: "rgba(34,197,94,0.14)",
                                                                        fontWeight: 900,
                                                                        fontSize: 12,
                                                                    }}
                                                                >
                                                                    ✅ No combo
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                    </div>

                                                    <div
                                                        style={{
                                                            textAlign: "right",
                                                            whiteSpace: "nowrap",
                                                        }}
                                                    >
                                                        <div
                                                            style={{
                                                                fontWeight: 1000,
                                                                fontSize: 14,
                                                            }}
                                                        >
                                                            {toMoneyLabel(s.price || 0)}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {selectedIds.length > 0 ? (
                                        <div
                                            style={{
                                                borderRadius: 16,
                                                border: `1px solid ${p.primary}55`,
                                                background: "rgba(255,255,255,0.05)",
                                                padding: 12,
                                                display: "grid",
                                                gap: 8,
                                            }}
                                        >
                                            <div
                                                style={{
                                                    fontSize: 13,
                                                    fontWeight: 1000,
                                                    opacity: 0.92,
                                                }}
                                            >
                                                Combo selecionado
                                            </div>

                                            <div
                                                style={{
                                                    fontSize: 13,
                                                    opacity: 0.82,
                                                    lineHeight: 1.5,
                                                }}
                                            >
                                                {selectedServiceObjects.map((item) => item.name).join(" + ")}
                                            </div>

                                            <div
                                                style={{
                                                    display: "flex",
                                                    gap: 8,
                                                    flexWrap: "wrap",
                                                    marginTop: 2,
                                                }}
                                            >
                                                <span
                                                    style={{
                                                        padding: "7px 10px",
                                                        borderRadius: 999,
                                                        border: "1px solid rgba(255,255,255,0.12)",
                                                        background: "rgba(255,255,255,0.06)",
                                                        fontWeight: 900,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {selectedIds.length} serviço(s)
                                                </span>

                                                <span
                                                    style={{
                                                        padding: "7px 10px",
                                                        borderRadius: 999,
                                                        border: "1px solid rgba(255,255,255,0.12)",
                                                        background: "rgba(255,255,255,0.06)",
                                                        fontWeight: 900,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    ⏱ {comboDuration} min
                                                </span>

                                                <span
                                                    style={{
                                                        padding: "7px 10px",
                                                        borderRadius: 999,
                                                        border: `1px solid ${p.primary}55`,
                                                        background: "rgba(34,197,94,0.14)",
                                                        fontWeight: 900,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {toMoney(comboPrice)}
                                                </span>
                                            </div>
                                        </div>
                                    ) : null}
                                </>
                            )}
                        </div>
                    </Card>
                );
            },
            calendario: (p: WidgetProps) => {
                const cal = p.premium?.calendar ?? {};

                const selectedProfessional =
                    liveStaff.find((item) => item.id === p.state.selectedStaff) ?? null;

                const professionalCalendar = getProfessionalCalendar(selectedProfessional);

                const stepMinutes = Number.isFinite(Number(professionalCalendar?.intervalMinutes))
                    ? Number(professionalCalendar.intervalMinutes)
                    : Number.isFinite(Number(cal?.intervalMinutes))
                        ? Number(cal.intervalMinutes)
                        : 15;

                const leadMinutes = Number.isFinite(Number(professionalCalendar?.leadMinutes))
                    ? Number(professionalCalendar.leadMinutes)
                    : Number.isFinite(Number(cal?.leadMinutes))
                        ? Number(cal.leadMinutes)
                        : 10;

                const gapMinutes = Number.isFinite(Number(professionalCalendar?.gapMinutes))
                    ? Number(professionalCalendar.gapMinutes)
                    : Number.isFinite(Number(cal?.gapMinutes))
                        ? Number(cal.gapMinutes)
                        : 0;

                const selectedServiceIds: string[] = Array.isArray(p.state.selectedServices)
                    ? p.state.selectedServices
                    : [];

                const serviceDurationMinutes =
                    selectedServiceIds.length > 0
                        ? selectedServiceIds.reduce((acc, serviceId) => {
                            return acc + getServiceDurationMinutes(serviceId, liveServices, 0);
                        }, 0)
                        : getServiceDurationMinutes(
                            p.state.selectedService,
                            liveServices,
                            stepMinutes || 60
                        );

                const finalServiceDurationMinutes =
                    serviceDurationMinutes > 0 ? serviceDurationMinutes : stepMinutes;

                const morningStart =
                    safeStr(professionalCalendar?.morningStart) ||
                    safeStr(cal?.morningStart) ||
                    "09:00";

                const morningEnd =
                    safeStr(professionalCalendar?.morningEnd) ||
                    safeStr(cal?.morningEnd) ||
                    "12:00";

                const afternoonStart =
                    safeStr(professionalCalendar?.afternoonStart) ||
                    safeStr(cal?.afternoonStart) ||
                    "13:00";

                const afternoonEnd =
                    safeStr(professionalCalendar?.afternoonEnd) ||
                    safeStr(cal?.afternoonEnd) ||
                    "18:00";

                const calNumber =
                    safeStr(cal?.calNumber) || "rgba(229,231,235,0.95)";
                const calSelected = safeStr(cal?.calSelected) || p.primary;

                return (
                    <Card title="Escolha o dia e horário">
                        <CalendarWidget
                            tenantSlug={slug}
                            selectedStaffId={p.state.selectedStaff}
                            staffItems={liveStaff}
                            value={p.state.selectedDateTime}
                            onChange={(v) => p.state.setSelectedDateTime(v)}
                            stepMinutes={stepMinutes}
                            serviceDurationMinutes={finalServiceDurationMinutes}
                            leadMinutes={leadMinutes}
                            gapMinutes={gapMinutes}
                            morningStart={morningStart}
                            morningEnd={morningEnd}
                            afternoonStart={afternoonStart}
                            afternoonEnd={afternoonEnd}
                            calNumber={calNumber}
                            calSelected={calSelected}
                        />
                    </Card>
                );
            },
            dados_pessoais: (p: WidgetProps) => {
                const c = p.state.customer;
                return (
                    <Card title="Seus dados">
                        <div style={{ display: "grid", gap: 10 }}>
                            <input
                                placeholder="Nome completo"
                                value={c.nome}
                                onChange={(e) =>
                                    p.state.setCustomer({
                                        ...c,
                                        nome: e.target.value,
                                    })
                                }
                                style={inp}
                            />
                            <input
                                placeholder="Telefone"
                                value={c.telefone}
                                onChange={(e) =>
                                    p.state.setCustomer({
                                        ...c,
                                        telefone: e.target.value,
                                    })
                                }
                                style={inp}
                            />
                            <input
                                placeholder="CPF"
                                value={c.cpf}
                                onChange={(e) =>
                                    p.state.setCustomer({
                                        ...c,
                                        cpf: e.target.value,
                                    })
                                }
                                style={inp}
                            />
                            <input
                                placeholder="E-mail (opcional)"
                                value={c.email}
                                onChange={(e) =>
                                    p.state.setCustomer({
                                        ...c,
                                        email: e.target.value,
                                    })
                                }
                                style={inp}
                            />
                        </div>
                    </Card>
                );
            },

            termo: (p: WidgetProps) => {
                return (
                    <Card title="Termos">
                        <label
                            style={{
                                display: "flex",
                                gap: 10,
                                alignItems: "center",
                                cursor: "pointer",
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={!!p.state.acceptedTerms}
                                onChange={(e) =>
                                    p.state.setAcceptedTerms(e.target.checked)
                                }
                            />
                            <span style={{ opacity: 0.9 }}>
                                Eu li e aceito os termos.
                            </span>
                        </label>
                    </Card>
                );
            },

            pagamento: (p: WidgetProps) => {
                const sub = p.premium?.subscription as
                    | {
                        active?: boolean;
                        remaining?: number | null;
                        cpf?: string;
                    }
                    | undefined;

                const canSub = !!sub?.active && !!sub?.cpf;

                return (
                    <Card title="Finalizar">
                        <div style={{ fontSize: 13, opacity: 0.85 }}>
                            {canSub ? (
                                <>
                                    ✅ Você tem assinatura ativa. Você pode
                                    agendar sem pagar agora.
                                    {typeof sub?.remaining === "number"
                                        ? ` (${sub.remaining} restante(s) este mês)`
                                        : ""}
                                </>
                            ) : (
                                <>
                                    Pagamento via Mercado Pago. Se você tiver
                                    assinatura ativa, ela será usada
                                    automaticamente.
                                </>
                            )}
                        </div>

                        <div
                            style={{
                                display: "flex",
                                gap: 10,
                                flexWrap: "wrap",
                                marginTop: 12,
                            }}
                        >
                            {canSub ? (
                                <button
                                    onClick={() =>
                                        p.state.onPaid?.({
                                            paymentMode: "SUBSCRIPTION",
                                            subscriptionCpf: sub!.cpf!,
                                        })
                                    }
                                    style={{
                                        padding: "12px 14px",
                                        borderRadius: 14,
                                        border: "none",
                                        background: p.primary,
                                        color: "#07120c",
                                        fontWeight: 950,
                                        cursor: "pointer",
                                    }}
                                >
                                    Agendar com assinatura ✨
                                </button>
                            ) : null}

                            <button
                                onClick={() =>
                                    p.state.onPaid?.({ paymentMode: "MP" })
                                }
                                style={{
                                    padding: "12px 14px",
                                    borderRadius: 14,
                                    border: "1px solid rgba(255,255,255,0.14)",
                                    background: "rgba(0,0,0,0.25)",
                                    color: "white",
                                    fontWeight: 950,
                                    cursor: "pointer",
                                }}
                            >
                                Ir para pagamento
                            </button>
                        </div>
                    </Card>
                );
            },

            slider_imagens: () => null,
            redes_sociais: () => null,
            localizacao: () => null,
            texto: () => null,
        };
    }, [
        liveStaff,
        liveServices,
        livePlans,
        productsEnabled,
        slug,
        primary,
        titleColor,
        textColor,
        customerRecord,
    ]);
    if (!loadingTenant && customerGateEnabled && !identifiedCustomer) {
        return (
            <BookingCustomerGate
                slug={slug}
                onSuccess={(nextCustomer) => {
                    setIdentifiedCustomer(nextCustomer);
                }}
            />
        );
    }

    const shell: React.CSSProperties = {
        minHeight: "100vh",
        backgroundColor: secondary,
        backgroundImage: `
radial-gradient(900px 500px at 10% 0%, ${primary}18 0%, transparent 60%),
radial-gradient(700px 400px at 90% 10%, rgba(255,255,255,0.05) 0%, transparent 60%)
`,
        color: textColor,
    };

    const hero: React.CSSProperties = {
        borderRadius: 28,
        border: "1px solid rgba(255,255,255,0.10)",
        background: bgUrl
            ? `linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.62) 100%), url(${bgUrl}) center/cover`
            : `linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)`,
        overflow: "hidden",
        position: "relative",
        boxShadow: "0 28px 100px rgba(0,0,0,0.42)",
    };

    const heroOverlay: React.CSSProperties = {
        position: "absolute",
        inset: 0,
        background: `
linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.58) 100%),
radial-gradient(600px 220px at 0% 0%, ${primary}14 0%, transparent 65%)
`,
    };

    const heroGlow: React.CSSProperties = {
        position: "absolute",
        top: -80,
        right: -80,
        width: 220,
        height: 220,
        borderRadius: "50%",
        background: `${primary}22`,
        filter: "blur(80px)",
        pointerEvents: "none",
    };

    const container: React.CSSProperties = {
        width: "100%",
        maxWidth: 1200,
        margin: "0 auto",
        padding: "24px",
        display: "grid",
        gap: 14,
    };

    return (
        <div style={shell}>
            <div style={container}>
                <div style={hero}>
                    <div style={heroOverlay} />
                    <div style={heroGlow} />

                    <div
                        style={{
                            position: "relative",
                            zIndex: 2,
                            padding: 22,
                            display: "flex",
                            gap: 16,
                            alignItems: "center",
                        }}
                    >
                        {logoUrl ? (
                            <img
                                src={logoUrl}
                                alt="logo"
                                style={{
                                    width: 76,
                                    height: 76,
                                    borderRadius: 22,
                                    objectFit: "cover",
                                    border: "1px solid rgba(255,255,255,0.16)",
                                    background: "rgba(0,0,0,0.25)",
                                    boxShadow:
                                        "0 18px 36px rgba(0,0,0,0.24)",
                                }}
                            />
                        ) : (
                            <div
                                style={{
                                    width: 76,
                                    height: 76,
                                    borderRadius: 22,
                                    border: "1px solid rgba(255,255,255,0.12)",
                                    background: "rgba(255,255,255,0.06)",
                                }}
                            />
                        )}

                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                                style={{
                                    fontWeight: 1000,
                                    fontSize: 30,
                                    lineHeight: 1.05,
                                    color: titleColor,
                                }}
                            >
                                {tenantName}
                            </div>

                            <div
                                style={{
                                    opacity: 0.86,
                                    fontSize: 16,
                                    marginTop: 8,
                                    color: textColor,
                                    maxWidth: 760,
                                }}
                            >
                                {customerName
                                    ? `Olá, ${customerName}. Escolha profissional, serviço e horário para confirmar seu agendamento.`
                                    : "Escolha profissional, serviço e horário para confirmar seu agendamento."}
                            </div>

                            {customerCpf ? (
                                <div
                                    style={{
                                        marginTop: 10,
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 8,
                                        padding: "8px 12px",
                                        borderRadius: 999,
                                        border:
                                            "1px solid rgba(255,255,255,0.12)",
                                        background:
                                            "rgba(255,255,255,0.06)",
                                        fontSize: 12,
                                        fontWeight: 900,
                                        color: textColor,
                                    }}
                                >
                                    Cliente identificado por CPF ✅
                                </div>
                            ) : null}
                        </div>

                        <div
                            style={{
                                marginLeft: "auto",
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                            }}
                        >
                            <div
                                title="Cor do estabelecimento"
                                style={{
                                    width: 16,
                                    height: 16,
                                    borderRadius: 999,
                                    background: primary,
                                    boxShadow: `0 0 0 6px ${primary}18`,
                                    border:
                                        "1px solid rgba(255,255,255,0.18)",
                                }}
                            />
                        </div>
                    </div>
                </div>



                <div style={{ display: "grid", gap: 12, paddingBottom: 110 }}>
                    {activeTab === "home" ? (
                        <BookingHomeTab
                            tenantName={tenantName}
                            primary={primary}
                            titleColor={titleColor}
                            textColor={textColor}
                            unitsEnabled={unitsEnabled}
                            units={units}
                            selectedUnitId={selectedUnitId}
                            setSelectedUnitId={setSelectedUnitId}
                            onGoToAgendamento={() => setActiveTab("agendamento")}
                        />
                    ) : null}

                    {activeTab === "agendamento" ? (
                        <div style={{ display: "grid", gap: 12 }}>
                            <div
                                style={{
                                    fontSize: 13,
                                    opacity: 0.72,
                                    color: textColor,
                                    paddingLeft: 6,
                                    letterSpacing: 0.2,
                                }}
                            >
                                {loadingTenant
                                    ? "Carregando configuração do estabelecimento..."
                                    : "Uma experiência rápida e premium para você."}
                            </div>

                            <BookingClientBase
                                schema={{ slug, segmento: "barbearia-odonto", businessType: "BARBEARIA" }}
                                widgetRegistry={registry}
                                subscription={subState}
                                customerRecord={identifiedCustomer ?? null}
                                selectedUnitId={selectedUnitId}
                                buyProductsOnly={buyProductsOnly}
                                forceCheckoutOnlyProducts={forceCheckoutOnlyProducts}
                                externalSelectedProducts={selectedProducts}
                                onExternalSelectedProductsChange={setSelectedProducts}
                                onSelectedServicesChange={setSelectedServiceIdsForSuggestions}
                                premium={{
                                    staff: liveStaff,
                                    services: liveServices,
                                    subscriptionPlans: livePlans,
                                }}
                            />
                        </div>
                    ) : null}

                    {activeTab === "produtos" && productsEnabled ? (
                        <BookingProductsTab
                            slug={slug}
                            primary={primary}
                            titleColor={titleColor}
                            textColor={textColor}
                            selectedProducts={selectedProducts}
                            setSelectedProducts={setSelectedProducts}
                            onGoToAgendamento={() => {
                                setForceCheckoutOnlyProducts(false);
                                setBuyProductsOnly(false);
                                setCartOpen(false)
                                setActiveTab("agendamento");
                            }}
                            onBuyOnlyProducts={() => {
                                setBuyProductsOnly(true);
                                setForceCheckoutOnlyProducts(true);
                                setActiveTab("agendamento");
                            }}
                        />
                    ) : null}
                    {activeTab === "assinatura" ? (
                        <AssinaturaTab
                            slug={slug}
                            primary={primary}
                            initialCpf={customerCpf || subState.cpf}
                            plans={livePlans}
                            onStatus={(s) => {
                                setSubState({
                                    active: !!s.active,
                                    remaining: s.remaining ?? null,
                                    cpf: s.cpf || customerCpf,
                                });

                                if (s.active) {
                                    const rest =
                                        typeof s.remaining === "number"
                                            ? `${s.remaining} restante(s)`
                                            : "ativa";
                                    setSubBadge(`Assinatura ativa • ${rest} este mês`);
                                } else {
                                    setSubBadge(null);
                                }
                            }}
                        />
                    ) : null}



                    {activeTab === "perfil" ? (
                        <BookingProfileTab
                            customer={identifiedCustomer ?? null}
                            subscription={subState}
                            onLogout={() => {
                                try {
                                    localStorage.removeItem(`timeflow:customer:${slug}`);
                                } catch { }
                                window.location.reload();
                            }}
                        />
                    ) : null}



                </div>

                {hasCartItems ? (
                    <CartFloatingPremium
                        open={cartOpen}
                        items={cartDrawerItems}
                        primaryColor={primary}
                        selectedServiceName={cartSelectedServiceName}
                        subscriptionActive={!!subState.active}
                        subscriptionLabel={
                            subState.active
                                ? typeof subState.remaining === "number"
                                    ? `Assinatura ativa • ${subState.remaining} restante(s) no mês`
                                    : "Assinatura ativa"
                                : null
                        }
                        suggestedProducts={suggestedProducts}
                        onAddSuggestedProduct={(productId: string) => {
                            const found = liveProducts.find(
                                (product) => String(product.id) === String(productId)
                            );

                            if (!found) return;

                            setSelectedProducts((prev) => {
                                const existing = prev.find((item) => String(item.id) === String(found.id));

                                if (existing) {
                                    return prev.map((item) =>
                                        String(item.id) === String(found.id)
                                            ? {
                                                ...item,
                                                quantity: Number(item.quantity || 0) + 1,
                                                price: Number(found.price || item.price || 0),
                                            }
                                            : item
                                    );
                                }

                                return [
                                    ...prev,
                                    {
                                        id: String(found.id),
                                        name: found.name,
                                        price: Number(found.price || 0),
                                        quantity: 1,
                                        imageUrl: found.imageUrl ?? null,
                                    } as SelectedBookingProduct,
                                ];
                            });
                        }}
                        onClose={() => setCartOpen(false)}
                        onGoBooking={() => {
                            setForceCheckoutOnlyProducts(false);
                            setBuyProductsOnly(false);
                            setCartOpen(false);
                            setActiveTab("agendamento");
                        }}
                        onCheckoutOnlyProducts={() => {
                            setBuyProductsOnly(true);
                            setForceCheckoutOnlyProducts(true);
                            setCartOpen(false);
                            setActiveTab("agendamento");
                        }}
                        onUpdateItem={(id, qty) => {
                            setSelectedProducts((prev) =>
                                prev
                                    .map((p) => {
                                        if (String(p.id) !== String(id)) return p;

                                        const nextQty = Math.max(0, Number(qty || 0));
                                        const unitPrice = Number((p as any).price || 0);

                                        return {
                                            ...p,
                                            quantity: nextQty,
                                            price: unitPrice,
                                            lineTotal: unitPrice * nextQty,
                                        };
                                    })
                                    .filter((p) => Number(p.quantity || 0) > 0)
                            );
                        }}
                        onRemoveItem={(id) => {
                            setSelectedProducts((prev) =>
                                prev.filter((p) => String(p.id) !== String(id))
                            );
                        }}
                    />
                ) : null}

                {hasCartItems ? (
                    <button
                        type="button"
                        onClick={() => {
                            setForceCheckoutOnlyProducts(false);
                            setCartOpen(true);
                        }}
                        style={{
                            position: "fixed",
                            right: 20,
                            bottom: 96,
                            zIndex: 139,
                            width: 66,
                            height: 66,
                            borderRadius: 999,
                            border: "1px solid rgba(255,255,255,0.14)",
                            background: `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.96) 100%)`,
                            color: "#07120c",
                            cursor: "pointer",
                            display: "grid",
                            placeItems: "center",
                            boxShadow: `0 18px 42px rgba(0,0,0,0.34), 0 0 0 6px ${primary}14`,
                            transition: "transform .18s ease, box-shadow .18s ease",
                            backdropFilter: "blur(10px)",
                        }}
                        title="Abrir carrinho"
                    >
                        <div style={{ position: "relative", lineHeight: 1 }}>
                            <span style={{ fontSize: 24, filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.18))" }}>
                                🛒
                            </span>

                            <span
                                style={{
                                    position: "absolute",
                                    top: -10,
                                    right: -14,
                                    minWidth: 24,
                                    height: 24,
                                    padding: "0 7px",
                                    borderRadius: 999,
                                    background: "#07120c",
                                    color: "white",
                                    fontSize: 11,
                                    fontWeight: 1000,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    boxShadow: "0 10px 20px rgba(0,0,0,0.25)",
                                    border: "1px solid rgba(255,255,255,0.10)",
                                }}
                            >
                                {cartItemsCount}
                            </span>
                        </div>
                    </button>
                ) : null}

            </div>


            <BookingBottomNav
                activeTab={activeTab}
                onChangeTab={(nextTab) => {
                    if (nextTab === "agendamento" && unitsEnabled && !selectedUnitId) {
                        setActiveTab("home");
                        return;
                    }

                    if (nextTab === "produtos" && !productsEnabled) {
                        setActiveTab("home");
                        return;
                    }

                    if (nextTab === "assinatura" && !showAssinaturaTab) {
                        setActiveTab("home");
                        return;
                    }

                    setActiveTab(nextTab);
                }}
                primary={primary}
                textColor={textColor}
                titleColor={titleColor}
                showProducts={productsEnabled}
                showSubscription={showAssinaturaTab}
            />
        </div>


    );
}