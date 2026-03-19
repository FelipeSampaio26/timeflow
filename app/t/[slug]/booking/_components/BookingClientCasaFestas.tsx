"use client";

import React, { useEffect, useMemo, useState } from "react";
import BookingClientBaseCasaFestas from "./BookingClientBaseCasaFestas";
import type { WidgetRegistry, WidgetProps } from "./BookingClientBaseCasaFestas";

/* =========================
TIPOS LOCAIS
========================= */

type GalleryConfig = { images?: any[] };

type HeroTextStyle = {
    text?: string;
    color?: string;
    align?: "left" | "center" | "right";
    fontSize?: number;
};

type LocationConfig = {
    address?: string;
    mapsUrl?: string;
    imageUrl?: string;
};

type HeroTextValue = string | HeroTextStyle | undefined;

type HeroConfig = {
    eyebrow?: HeroTextValue;
    headline?: HeroTextValue;
    subheadline?: HeroTextValue;
};

type PricingDiscount = {
    nights?: number;
    percent?: number;
};

type PricingConfig = {
    basePricePerNight?: number;
    checkInFrom?: string;
    checkOutUntil?: string;
    discounts?: PricingDiscount[];
};

type AmenityItem = {
    id?: string;
    name?: string;
    icon?: string;
    enabled?: boolean;
};

type FestiveSpaceConfig = {
    enabled?: boolean;
    title?: string;
    description?: string;
    hero?: HeroConfig;
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];
    location?: LocationConfig;
};
type CalendarTheme = {
    popupBg?: string;
    headerText?: string;
    dayText?: string;
    outsideMonthText?: string;
    blockedDayText?: string;
    selectedDayBg?: string;
    selectedDayText?: string;
    selectedDayBorder?: string;
    navButtonBg?: string;
    navButtonText?: string;
};

type AccommodationUnit = {
    id: string;
    name?: string;
    active?: boolean;
    description?: string;
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];
};

type AccommodationsConfig = {
    enabled?: boolean;
    title?: string;
    hero?: HeroConfig;
    units?: AccommodationUnit[];
    location?: LocationConfig;
};

type StayBlockedRange = {
    checkInISO: string;
    checkOutISO: string;
    unitId?: string;
    stayType?: string;
};
/* =========================
HELPERS
========================= */

function normalizeISOFromAny(value: any): string {
    if (!value) return "";

    if (typeof value === "string") {
        const clean = value.trim();

        if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

        const parsed = new Date(clean);
        if (!Number.isNaN(parsed.getTime())) {
            return toISODate(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0));
        }
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return toISODate(new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0));
    }

    return "";
}

function rangesOverlap(startA: string, endA: string, startB: string, endB: string) {
    const a1 = isoToDate(startA);
    const a2 = isoToDate(endA);
    const b1 = isoToDate(startB);
    const b2 = isoToDate(endB);

    if (!a1 || !a2 || !b1 || !b2) return false;

    return a1.getTime() < b2.getTime() && b1.getTime() < a2.getTime();
}

function isOccupiedNight(dayISO: string, range: StayBlockedRange) {
    const day = isoToDate(dayISO);
    const start = isoToDate(range.checkInISO);
    const end = isoToDate(range.checkOutISO);

    if (!day || !start || !end) return false;

    return day.getTime() >= start.getTime() && day.getTime() < end.getTime();
}


function collectRawBookingArrays(state: any) {
    const possibleArrays = [
        state?.bookings,
        state?.existingBookings,
        state?.publicBookings,
        state?.calendarBookings,
        state?.stayBookings,
        state?.blockedStayRanges,
        state?.reservations,
    ];

    return possibleArrays.filter(Array.isArray).flat();
}

function normalizeStateBlockedRanges(state: any): StayBlockedRange[] {
    const rawItems = collectRawBookingArrays(state);

    return rawItems
        .map((item: any) => {
            const checkInISO = normalizeISOFromAny(
                item?.checkInISO ??
                item?.stayCheckInISO ??
                item?.startISO ??
                item?.startDate ??
                item?.checkIn ??
                item?.dateFrom
            );

            const checkOutISO = normalizeISOFromAny(
                item?.checkOutISO ??
                item?.stayCheckOutISO ??
                item?.endISO ??
                item?.endDate ??
                item?.checkOut ??
                item?.dateTo
            );

            const unitId = safeStr(
                item?.unitId ??
                item?.stayUnitId ??
                item?.accommodationUnitId ??
                item?.roomId ??
                item?.resourceId
            );

            const stayType = safeStr(
                item?.stayType ??
                item?.type ??
                item?.bookingType ??
                item?.category
            ).toLowerCase();

            return {
                checkInISO,
                checkOutISO,
                unitId: unitId || undefined,
                stayType: stayType || undefined,
            };
        })
        .filter(
            (range) =>
                range.checkInISO &&
                range.checkOutISO &&
                nightsBetween(range.checkInISO, range.checkOutISO) > 0
        );
}
function getFestiveBlockedRanges(state: any) {
    const all = normalizeStateBlockedRanges(state);

    return all.filter((range) => {
        const type = safeStr(range.stayType).toLowerCase();

        return (
            !range.unitId ||
            type.includes("festive") ||
            type.includes("espaco") ||
            type.includes("espaço")
        );
    });
}

function getAccommodationBlockedRanges(state: any) {
    const all = normalizeStateBlockedRanges(state);

    return all.filter((range) => {
        const type = safeStr(range.stayType).toLowerCase();

        return !!range.unitId || type.includes("accommodation") || type.includes("acomod");
    });
}

function isDayBlockedByRanges(dayISO: string, ranges: StayBlockedRange[]) {
    return ranges.some((range) => isOccupiedNight(dayISO, range));
}

function isCheckoutBlockedByRanges(checkInISO: string, checkOutISO: string, ranges: StayBlockedRange[]) {
    if (!checkInISO || !checkOutISO) return false;
    if (nightsBetween(checkInISO, checkOutISO) <= 0) return true;

    return ranges.some((range) =>
        rangesOverlap(checkInISO, checkOutISO, range.checkInISO, range.checkOutISO)
    );
}

function findNextAvailableCheckout(
    checkInISO: string,
    ranges: StayBlockedRange[],
    maxDays = 365
) {
    for (let i = 1; i <= maxDays; i++) {
        const candidate = addDaysISO(checkInISO, i);
        if (!isCheckoutBlockedByRanges(checkInISO, candidate, ranges)) {
            return candidate;
        }
    }

    return addDaysISO(checkInISO, 1);
}

function isUnitAvailableForRange(
    unitId: string,
    startISO: string,
    endISO: string,
    ranges: StayBlockedRange[]
) {
    if (!unitId || !startISO || !endISO) return true;

    const unitRanges = ranges.filter((range) => safeStr(range.unitId) === safeStr(unitId));

    return !unitRanges.some((range) =>
        rangesOverlap(startISO, endISO, range.checkInISO, range.checkOutISO)
    );
}

function getFilteredAccommodationUnits(
    units: AccommodationUnit[],
    ranges: StayBlockedRange[],
    checkInISO: string,
    checkOutISO: string
) {
    if (!checkInISO) return units;

    const effectiveEnd = checkOutISO && nightsBetween(checkInISO, checkOutISO) > 0
        ? checkOutISO
        : addDaysISO(checkInISO, 1);

    return units.filter((unit) =>
        isUnitAvailableForRange(safeStr(unit.id), checkInISO, effectiveEnd, ranges)
    );
}


function safeStr(v: any) {
    return String(v ?? "").trim();
}

function GallerySideThumbs({
    images,
    activeIndex,
    onSelect,
    accent,
}: {
    images: string[];
    activeIndex: number;
    onSelect: (index: number) => void;
    accent: string;
}) {
    const safeImages = (Array.isArray(images) ? images : []).filter(Boolean).slice(0, 3);

    if (!safeImages.length) return null;

    return (
        <div
            style={{
                display: "grid",
                gap: 10,
                alignContent: "start",
            }}
        >
            {safeImages.map((img, i) => {
                const active = i === activeIndex;

                return (
                    <button
                        key={`${img}_${i}`}
                        type="button"
                        onClick={() => onSelect(i)}
                        style={{
                            width: 68,
                            height: 68,
                            borderRadius: 16,
                            border: active ? `1px solid ${accent}` : "1px solid rgba(255,255,255,0.10)",
                            background: `url(${img}) center/cover`,
                            boxShadow: active
                                ? `0 0 0 3px ${accent}22, 0 12px 24px rgba(0,0,0,0.18)`
                                : "0 10px 18px rgba(0,0,0,0.12)",
                            cursor: "pointer",
                            opacity: active ? 1 : 0.78,
                            transition: "all .18s ease",
                        }}
                    />
                );
            })}
        </div>
    );
}

function festiveSurfaceCard(isDark = true): React.CSSProperties {
    return {
        borderRadius: 30,
        border: "1px solid rgba(255,255,255,0.08)",
        background: isDark
            ? "linear-gradient(180deg, rgba(10,14,22,0.96) 0%, rgba(7,10,16,0.96) 100%)"
            : "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)",
        boxShadow: "0 24px 60px rgba(0,0,0,0.22)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
    };
}

function useIsMobile(breakpoint = 860) {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        function onResize() {
            setIsMobile(window.innerWidth <= breakpoint);
        }

        onResize();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, [breakpoint]);

    return isMobile;
}

function getCalendarTheme(premium: any, titleColor: string, textColor: string): CalendarTheme {
    return {
        popupBg: safeStr(premium?.calendarTheme?.popupBg) || "#111111",
        headerText: safeStr(premium?.calendarTheme?.headerText) || titleColor,
        dayText: safeStr(premium?.calendarTheme?.dayText) || titleColor,
        outsideMonthText: safeStr(premium?.calendarTheme?.outsideMonthText) || `${textColor}99`,
        blockedDayText: safeStr(premium?.calendarTheme?.blockedDayText) || "#9e9e9e",
        selectedDayBg:
            safeStr(premium?.calendarTheme?.selectedDayBg) ||
            premium?.calendar?.calSelected ||
            premium?.choicePay ||
            "#22c55e",
        selectedDayText: safeStr(premium?.calendarTheme?.selectedDayText) || "#08110c",
        selectedDayBorder:
            safeStr(premium?.calendarTheme?.selectedDayBorder) ||
            premium?.calendar?.calSelected ||
            premium?.choicePay ||
            "#22c55e",
        navButtonBg: safeStr(premium?.calendarTheme?.navButtonBg) || "#282828",
        navButtonText: safeStr(premium?.calendarTheme?.navButtonText) || titleColor,
    };
}

function getHeroText(value: HeroTextValue, fallback = "") {
    if (typeof value === "string") return safeStr(value) || fallback;
    if (value && typeof value === "object") return safeStr(value.text) || fallback;
    return fallback;
}

function moneyBR(value: number) {
    const safe = Number.isFinite(value) ? value : 0;
    return safe.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function getStayDiscount(pricing: any, nights: number) {
    const discounts = Array.isArray(pricing?.discounts) ? pricing.discounts : [];

    const validDiscounts = discounts
        .map((d: any) => ({
            nights: Number(d?.nights ?? 0),
            percent: Number(d?.percent ?? 0),
        }))
        .filter((d: any) => d.nights > 0 && d.percent > 0);

    let bestPercent = 0;

    for (const d of validDiscounts) {
        if (nights >= d.nights) {
            bestPercent = Math.max(bestPercent, d.percent);
        }
    }

    return bestPercent;
}

function isoToDate(iso: string) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    return new Date(y, mm - 1, dd, 12, 0, 0);
}

function toISODate(d: Date) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function addDaysISO(iso: string, days: number) {
    const base = isoToDate(iso);
    if (!base) return iso;
    const next = new Date(base);
    next.setDate(next.getDate() + days);
    return toISODate(next);
}



function nightsBetween(checkInISO: string, checkOutISO: string) {
    const a = isoToDate(checkInISO);
    const b = isoToDate(checkOutISO);
    if (!a || !b) return 0;
    const diff = b.getTime() - a.getTime();
    const n = Math.round(diff / 86400000);
    return Math.max(0, n);
}

function formatDateBR(iso: string) {
    const d = isoToDate(iso);
    if (!d) return "—";
    return d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
    });
}

function formatMonthYear(d: Date) {
    return d.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
    });
}

function sameDay(a: Date, b: Date) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function isBeforeDay(a: Date, b: Date) {
    return (
        new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() <
        new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()
    );
}

function getCalendarDays(viewDate: Date) {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const startWeekDay = firstDay.getDay();

    const gridStart = new Date(year, month, 1 - startWeekDay);
    const days: Date[] = [];

    for (let i = 0; i < 42; i++) {
        const d = new Date(gridStart);
        d.setDate(gridStart.getDate() + i);
        days.push(d);
    }

    return days;
}

function normalizeDiscounts(list?: PricingDiscount[]) {
    return Array.isArray(list)
        ? list
            .map((d) => ({
                nights: Number(d?.nights ?? 0),
                percent: Number(d?.percent ?? 0),
            }))
            .filter((d) => d.nights > 0 && d.percent > 0)
            .sort((a, b) => a.nights - b.nights)
        : [];
}

function getBestDiscount(nights: number, discounts?: PricingDiscount[]) {
    const valid = normalizeDiscounts(discounts).filter((d) => nights >= d.nights);
    if (!valid.length) return null;
    return valid[valid.length - 1];
}

function calcStayPreviewTotal(
    nights: number,
    basePricePerNight: number,
    discounts?: PricingDiscount[]
) {
    const subtotal = Math.max(0, nights) * Math.max(0, Number(basePricePerNight || 0));
    const best = getBestDiscount(nights, discounts);

    if (!best) {
        return {
            subtotal,
            discountPercent: 0,
            total: subtotal,
        };
    }

    const total = subtotal * (1 - best.percent / 100);

    return {
        subtotal,
        discountPercent: best.percent,
        total,
    };
}

function normalizeAmenities(list?: AmenityItem[]) {
    return (Array.isArray(list) ? list : [])
        .filter((item) => item?.enabled !== false && safeStr(item?.name))
        .map((item, index) => ({
            id: safeStr(item?.id) || `amenity_${index}`,
            name: safeStr(item?.name),
            icon: safeStr(item?.icon) || "✦",
        }));
}

function normalizeImages(list?: any[]) {
    return (Array.isArray(list) ? list : [])
        .map((x) => {
            if (typeof x === "string") return safeStr(x);

            if (x && typeof x === "object") {
                return (
                    safeStr(x.url) ||
                    safeStr(x.src) ||
                    safeStr(x.imageUrl) ||
                    safeStr(x.value) ||
                    safeStr(x.fileUrl) ||
                    ""
                );
            }

            return "";
        })
        .filter(Boolean);
}

function clampIndex(index: number, total: number) {
    if (total <= 0) return 0;
    if (index < 0) return total - 1;
    if (index >= total) return 0;
    return index;
}

function useGalleryPreload(images: string[], activeIndex: number) {
    const safeImages = (Array.isArray(images) ? images : []).filter(Boolean);
    const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!safeImages.length) return;

        const indexesToPreload = Array.from(
            new Set([
                activeIndex,
                activeIndex + 1,
                activeIndex + 2,
                activeIndex - 1,
            ].map((i) => clampIndex(i, safeImages.length)))
        );

        indexesToPreload.forEach((idx) => {
            const src = safeImages[idx];
            if (!src || loadedMap[src]) return;

            const img = new Image();
            img.src = src;

            const markLoaded = () => {
                setLoadedMap((prev) => ({ ...prev, [src]: true }));
            };

            if (img.complete) {
                markLoaded();
                return;
            }

            img.onload = markLoaded;
            img.onerror = markLoaded;
        });
    }, [safeImages, activeIndex, loadedMap]);

    return loadedMap;
}

/* =========================
LIGHTBOX
========================= */

function ImageLightbox({
    images,
    initialIndex,
    onClose,
}: {
    images: string[];
    initialIndex: number;
    onClose: () => void;
}) {

    const safeImages = (Array.isArray(images) ? images : []).filter(Boolean)

    const [idx, setIdx] = useState(clampIndex(initialIndex, safeImages.length))
    const [zoom, setZoom] = useState(1)

    const current = safeImages[idx] || ""

    useEffect(() => {
        function onKey(e: KeyboardEvent) {

            if (e.key === "Escape") onClose()

            if (e.key === "ArrowLeft") {
                setIdx((v) => clampIndex(v - 1, safeImages.length))
                setZoom(1)
            }

            if (e.key === "ArrowRight") {
                setIdx((v) => clampIndex(v + 1, safeImages.length))
                setZoom(1)
            }

        }

        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)

    }, [safeImages.length, onClose])


    if (!current) return null


    return (
        <div
            onClick={onClose}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 500,
                background: "rgba(0,0,0,0.92)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                display: "grid",
                placeItems: "center",
                padding: 24,
            }}
        >

            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "min(1280px, 96vw)",
                    maxHeight: "94vh",
                    display: "grid",
                    gap: 14,
                }}
            >

                {/* HEADER */}

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        color: "white",
                    }}
                >

                    <div style={{ fontWeight: 900 }}>
                        Foto {idx + 1} de {safeImages.length}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            ...lightboxBtn,
                            width: 42,
                            height: 42,
                            padding: 0,
                        }}
                    >
                        ✕
                    </button>

                </div>


                {/* IMAGEM */}

                <div
                    style={{
                        position: "relative",
                        minHeight: "70vh",
                        borderRadius: 24,
                        overflow: "hidden",
                        border: "1px solid rgba(255,255,255,0.12)",
                        display: "grid",
                        placeItems: "center",
                        background: "rgba(255,255,255,0.04)",
                    }}
                >

                    <img
                        src={current}
                        alt={`Foto ${idx + 1}`}
                        style={{
                            maxWidth: "100%",
                            maxHeight: "100%",
                            objectFit: "contain",
                            display: "block",
                            transform: `scale(${zoom})`,
                            transition: "transform .18s ease",
                            cursor: zoom > 1 ? "zoom-out" : "zoom-in",
                        }}
                        onClick={() => setZoom((z) => (z > 1 ? 1 : 1.8))}
                    />


                    {safeImages.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={() =>
                                    setIdx((v) => clampIndex(v - 1, safeImages.length))
                                }
                                style={{
                                    ...lightboxBtn,
                                    position: "absolute",
                                    left: 16,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                }}
                            >
                                ‹
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    setIdx((v) => clampIndex(v + 1, safeImages.length))
                                }
                                style={{
                                    ...lightboxBtn,
                                    position: "absolute",
                                    right: 16,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                }}
                            >
                                ›
                            </button>
                        </>
                    )}

                </div>


                {/* MINIATURAS */}

                {safeImages.length > 1 && (
                    <div
                        style={{
                            display: "flex",
                            gap: 10,
                            overflowX: "auto",
                            paddingBottom: 4,
                        }}
                    >
                        {safeImages.map((img, i) => (
                            <button
                                key={`${img}_${i}`}
                                type="button"
                                onClick={() => setIdx(i)}
                                style={{
                                    width: 110,
                                    height: 80,
                                    flexShrink: 0,
                                    borderRadius: 16,
                                    border:
                                        i === idx
                                            ? "2px solid white"
                                            : "1px solid rgba(255,255,255,0.16)",
                                    background: `url(${img}) center/cover`,
                                    opacity: i === idx ? 1 : 0.6,
                                    cursor: "pointer",
                                }}
                            />
                        ))}
                    </div>
                )}

            </div>
        </div>
    )
}
/* =========================
PEÇAS VISUAIS
========================= */

function PremiumWidgetShell({
    eyebrow,
    title,
    subtitle,
    accent,
    titleColor,
    textColor,
    secondaryBg,
    children,
    highlight,
    shakeKey,
}: {
    eyebrow?: string;
    title: string;
    subtitle?: string;
    accent: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    children: React.ReactNode;
    highlight?: boolean;
    shakeKey?: number;
}) {
    return (
        <div
            key={shakeKey ?? 0}
            className={highlight ? "tf-shake" : ""}
            style={{
                borderRadius: 30,
                border: highlight
                    ? "1px solid rgba(248,113,113,0.92)"
                    : "1px solid rgba(255,255,255,0.10)",
                background: secondaryBg,
                boxShadow: highlight
                    ? "0 0 0 3px rgba(248,113,113,0.15), 0 18px 48px rgba(0,0,0,0.22)"
                    : "0 18px 48px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.04)",
                overflow: "visible",
            }}
        >
            <div style={{ padding: 18 }}>
                {eyebrow || title || subtitle ? (
                    <div style={{ display: "grid", gap: 6, marginBottom: 16 }}>
                        {eyebrow ? (
                            <div
                                style={{
                                    fontSize: 11,
                                    fontWeight: 1000,
                                    letterSpacing: 0.8,
                                    color: accent,
                                    textTransform: "uppercase",
                                }}
                            >
                                {eyebrow}
                            </div>
                        ) : null}

                        <div
                            style={{
                                fontSize: 14,
                                lineHeight: 1.35,
                                fontWeight: 900,
                                color: titleColor,
                                opacity: 0.96,
                            }}
                        >
                            {title}
                        </div>

                        {subtitle ? (
                            <div
                                style={{
                                    fontSize: 13,
                                    opacity: 0.86,
                                    color: textColor,
                                    maxWidth: 760,
                                }}
                            >
                                {subtitle}
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {children}
            </div>
        </div>
    );
}

function GalleryShowcase({
    images,
    accent,
    badge,
    title,
    subtitle,
    badgeTextColor,
    overlayTitleColor,
    overlaySubtitleColor,
    arrowBg,
    arrowTextColor,
    index,
    onChangeIndex,
}: {
    images: string[];
    accent: string;
    badge?: string;
    title: string;
    subtitle?: string;
    badgeTextColor: string;
    overlayTitleColor: string;
    overlaySubtitleColor: string;
    arrowBg: string;
    arrowTextColor: string;
    index: number;
    onChangeIndex: (next: number) => void;
}) {
    const isMobile = useIsMobile(920);

    const safeImages = (Array.isArray(images) ? images : []).filter(Boolean);
    const safeIndex = clampIndex(index, safeImages.length);
    const current = safeImages[safeIndex] || "";

    const [zoomIndex, setZoomIndex] = useState<number | null>(null);
    const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (!safeImages.length) return;

        const indexesToPreload = Array.from(
            new Set([
                safeIndex,
                safeIndex + 1,
                safeIndex - 1,
            ].map((i) => clampIndex(i, safeImages.length)))
        );

        indexesToPreload.forEach((idx) => {
            const src = safeImages[idx];
            if (!src || loadedMap[src]) return;

            const img = new Image();
            img.src = src;

            const markLoaded = () => {
                setLoadedMap((prev) => ({ ...prev, [src]: true }));
            };

            if (img.complete) {
                markLoaded();
                return;
            }

            img.onload = markLoaded;
            img.onerror = markLoaded;
        });
    }, [safeImages, safeIndex, loadedMap]);

    const next = () => {
        onChangeIndex(clampIndex(safeIndex + 1, safeImages.length));
    };

    const prev = () => {
        onChangeIndex(clampIndex(safeIndex - 1, safeImages.length));
    };

    return (
        <>
            <div
                style={{
                    position: "relative",
                    width: "100%",
                    minHeight: isMobile ? 340 : 455,
                    borderRadius: 26,
                    overflow: "hidden",
                    border: "1px solid rgba(255,255,255,0.08)",
                    boxShadow: "0 18px 42px rgba(0,0,0,0.18)",
                    cursor: current ? "zoom-in" : "default",
                    background: "linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.18) 100%)",
                }}
                onClick={() => {
                    if (current) setZoomIndex(safeIndex);
                }}
            >
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        transform: `translateX(-${safeIndex * 100}%)`,
                        transition: "transform 0.48s cubic-bezier(.22,.61,.36,1)",
                        willChange: "transform",
                    }}
                >
                    {safeImages.map((img, i) => (
                        <div
                            key={`${img}_${i}`}
                            style={{
                                minWidth: "100%",
                                minHeight: "100%",
                                position: "relative",
                                overflow: "hidden",
                                background: "linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.14) 100%)",
                            }}
                        >
                            <img
                                src={img}
                                alt={`Imagem ${i + 1}`}
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    display: "block",
                                    opacity: loadedMap[img] ? 1 : 0.02,
                                    transition: "opacity .22s ease, transform .45s ease",
                                    transform: i === safeIndex ? "scale(1.01)" : "scale(1)",
                                    pointerEvents: "none",
                                    userSelect: "none",
                                }}
                            />
                        </div>
                    ))}
                </div>

                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        background:
                            "linear-gradient(180deg, rgba(0,0,0,0.00) 0%, rgba(0,0,0,0.08) 40%, rgba(0,0,0,0.82) 100%)",
                    }}
                />

                <div
                    style={{
                        position: "absolute",
                        left: 22,
                        right: 22,
                        bottom: 20,
                        display: "grid",
                        gap: 8,
                        zIndex: 2,
                        maxWidth: isMobile ? "100%" : "72%",
                    }}
                >
                    {badge ? (
                        <div
                            style={{
                                display: "inline-flex",
                                width: "fit-content",
                                alignItems: "center",
                                gap: 8,
                                minHeight: 36,
                                padding: "0 14px",
                                borderRadius: 999,
                                border: "1px solid rgba(255,255,255,0.12)",
                                background: "rgba(0,0,0,0.24)",
                                color: badgeTextColor,
                                fontSize: 12,
                                fontWeight: 900,
                                backdropFilter: "blur(10px)",
                                WebkitBackdropFilter: "blur(10px)",
                            }}
                        >
                            <span
                                style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 999,
                                    background: accent,
                                    boxShadow: `0 0 0 6px ${accent}22`,
                                    flexShrink: 0,
                                }}
                            />
                            {badge}
                        </div>
                    ) : null}

                    <div
                        style={{
                            fontSize: isMobile ? 34 : 42,
                            fontWeight: 1000,
                            color: overlayTitleColor,
                            lineHeight: 1.02,
                            letterSpacing: -0.8,
                            textShadow: "0 10px 24px rgba(0,0,0,0.30)",
                        }}
                    >
                        {title}
                    </div>

                    {subtitle ? (
                        <div
                            style={{
                                color: overlaySubtitleColor,
                                fontSize: 14,
                                lineHeight: 1.45,
                                maxWidth: 620,
                                textShadow: "0 8px 16px rgba(0,0,0,0.24)",
                            }}
                        >
                            {subtitle}
                        </div>
                    ) : null}
                </div>

                {safeImages.length > 1 ? (
                    <>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                prev();
                            }}
                            style={galleryArrow("left", arrowBg, arrowTextColor)}
                        >
                            ‹
                        </button>

                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                next();
                            }}
                            style={galleryArrow("right", arrowBg, arrowTextColor)}
                        >
                            ›
                        </button>
                    </>
                ) : null}
            </div>

            {zoomIndex !== null ? (
                <ImageLightbox
                    images={safeImages}
                    initialIndex={zoomIndex}
                    onClose={() => setZoomIndex(null)}
                />
            ) : null}
        </>
    );
}

function resolveImageValue(value: any) {
    if (typeof value === "string") return safeStr(value);

    if (value && typeof value === "object") {
        return (
            safeStr(value.url) ||
            safeStr(value.src) ||
            safeStr(value.imageUrl) ||
            safeStr(value.value) ||
            safeStr(value.fileUrl) ||
            ""
        );
    }

    return "";
}

function FestiveMapPanel({
    titleColor,
    textColor,
    secondaryBg,
    primary,
    address,
    mapsUrl,
    imageUrl,
    compact = false,
}: {
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    primary: string;
    address?: string;
    mapsUrl?: string;
    imageUrl?: string;
    compact?: boolean;
}) {
    const safeAddress = safeStr(address);
    const safeMapsUrl = safeStr(mapsUrl);
    const safeImageUrl = resolveImageValue(imageUrl);
    const mapHeight = compact ? 190 : 230;

    const content = (
        <div
            style={{
                display: "grid",
                gap: 12,
                minWidth: 0,
                alignContent: "start",
            }}
        >
            <div style={{ display: "grid", gap: 4 }}>
                <div
                    style={{
                        fontSize: 11,
                        fontWeight: 1000,
                        letterSpacing: 0.8,
                        color: titleColor,
                        textTransform: "uppercase",
                        opacity: 0.92,
                    }}
                >
                    localização
                </div>

                <div
                    style={{
                        fontSize: compact ? 16 : 18,
                        lineHeight: 1.1,
                        fontWeight: 1000,
                        color: titleColor,
                    }}
                >
                    Veja onde fica o espaço
                </div>

                <div
                    style={{
                        fontSize: 12,
                        lineHeight: 1.4,
                        color: textColor,
                        opacity: 0.84,
                    }}
                >
                    Mapa rápido da localização.
                </div>
            </div>

            <div
                style={{
                    position: "relative",
                    minHeight: mapHeight,
                    borderRadius: 20,
                    overflow: "hidden",
                    border: "1px solid rgba(255,255,255,0.08)",
                    background: "rgba(255,255,255,0.03)",
                }}
            >
                {safeImageUrl ? (
                    <>
                        <img
                            src={safeImageUrl}
                            alt="Mapa do local"
                            style={{
                                width: "100%",
                                height: mapHeight,
                                objectFit: "cover",
                                display: "block",
                            }}
                        />

                        <div
                            style={{
                                position: "absolute",
                                inset: 0,
                                background:
                                    "linear-gradient(180deg, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0.18) 44%, rgba(0,0,0,0.76) 100%)",
                            }}
                        />

                        <div
                            style={{
                                position: "absolute",
                                left: 12,
                                right: 12,
                                bottom: 12,
                                display: "grid",
                                gap: 8,
                            }}
                        >
                            {safeAddress ? (
                                <div
                                    style={{
                                        color: "#FFFFFF",
                                        fontSize: 11,
                                        lineHeight: 1.4,
                                        fontWeight: 800,
                                        textShadow: "0 6px 14px rgba(0,0,0,0.35)",
                                    }}
                                >
                                    {safeAddress}
                                </div>
                            ) : null}

                            {safeMapsUrl ? (
                                <div
                                    style={{
                                        display: "inline-flex",
                                        width: "fit-content",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 8,
                                        minHeight: 38,
                                        padding: "0 14px",
                                        borderRadius: 999,
                                        border: "1px solid rgba(255,255,255,0.14)",
                                        background: "rgba(255,255,255,0.12)",
                                        color: "#FFFFFF",
                                        fontWeight: 900,
                                        fontSize: 12,
                                        textDecoration: "none",
                                        backdropFilter: "blur(10px)",
                                        WebkitBackdropFilter: "blur(10px)",
                                    }}
                                >
                                    Abrir localização
                                    <span style={{ fontSize: 15, lineHeight: 1 }}>→</span>
                                </div>
                            ) : null}
                        </div>
                    </>
                ) : (
                    <div
                        style={{
                            minHeight: mapHeight,
                            display: "grid",
                            placeItems: "center",
                            textAlign: "center",
                            color: textColor,
                            fontSize: 13,
                            padding: 16,
                        }}
                    >
                        Imagem da localização não cadastrada.
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div
            style={{
                borderRadius: 26,
                border: "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.06) 100%), ${secondaryBg}`,
                boxShadow: "0 18px 40px rgba(0,0,0,0.14)",
                padding: compact ? 14 : 16,
                overflow: "hidden",
            }}
        >
            {safeMapsUrl ? (
                <a
                    href={safeMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: "none", display: "block" }}
                >
                    {content}
                </a>
            ) : (
                content
            )}
        </div>
    );
}

function getUnitCoverImage(unit?: AccommodationUnit | null) {
    if (!unit) return "";

    const galleryImagesRaw = Array.isArray(unit?.gallery?.images) ? unit.gallery.images : [];

    const galleryImages = galleryImagesRaw
        .map((img: any) => {
            if (typeof img === "string") return safeStr(img);
            if (img && typeof img === "object") {
                return (
                    safeStr(img.url) ||
                    safeStr(img.src) ||
                    safeStr(img.imageUrl) ||
                    safeStr(img.value)
                );
            }
            return "";
        })
        .filter(Boolean);

    return (
        galleryImages[0] ||
        safeStr((unit as any)?.imageUrl) ||
        safeStr((unit as any)?.photoUrl) ||
        safeStr((unit as any)?.heroImageUrl) ||
        safeStr((unit as any)?.cover) ||
        ""
    );
}

function AccommodationSelectorRail({
    units,
    selectedUnitId,
    onPickUnit,
    titleColor,
    textColor,
    primary,
}: {
    units: AccommodationUnit[];
    selectedUnitId: string;
    onPickUnit: (id: string) => void;
    titleColor: string;
    textColor: string;
    primary: string;
}) {
    return (
        <div
            style={{
                borderRadius: 26,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.04)",
                padding: 14,
                display: "grid",
                gap: 12,
                alignContent: "start",
                maxHeight: 420,
                overflowY: "auto",
                boxShadow: "0 16px 34px rgba(0,0,0,0.10)",
            }}
        >
            <div style={{ display: "grid", gap: 4 }}>
                <div
                    style={{
                        fontSize: 11,
                        fontWeight: 1000,
                        letterSpacing: 0.8,
                        color: titleColor,
                        textTransform: "uppercase",
                    }}
                >
                    acomodações
                </div>

                <div
                    style={{
                        fontSize: 18,
                        fontWeight: 1000,
                        color: titleColor,
                        lineHeight: 1.08,
                    }}
                >
                    Escolha sua acomodação
                </div>

                <div
                    style={{
                        fontSize: 13,
                        color: textColor,
                        lineHeight: 1.4,
                        opacity: 0.84,
                    }}
                >
                    Lista compacta com as opções cadastradas.
                </div>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
                {units.map((unit) => {
                    const selected = safeStr(unit.id) === selectedUnitId;
                    const cover = getUnitCoverImage(unit);
                    const name = safeStr(unit.name) || "Acomodação";
                    const price = Number(unit?.pricing?.basePricePerNight ?? 0);

                    return (
                        <button
                            key={unit.id}
                            type="button"
                            onClick={() => onPickUnit(unit.id)}
                            style={{
                                display: "grid",
                                gridTemplateColumns: "72px 1fr",
                                gap: 12,
                                alignItems: "center",
                                padding: 10,
                                borderRadius: 18,
                                border: selected
                                    ? `1px solid ${primary}`
                                    : "1px solid rgba(255,255,255,0.08)",
                                background: selected ? `${primary}12` : "rgba(255,255,255,0.025)",
                                boxShadow: selected
                                    ? `0 0 0 3px ${primary}18`
                                    : "0 8px 18px rgba(0,0,0,0.08)",
                                cursor: "pointer",
                                textAlign: "left",
                                transition: "all .18s ease",
                            }}
                        >
                            <div
                                style={{
                                    width: 72,
                                    height: 72,
                                    borderRadius: 14,
                                    background: cover
                                        ? `url(${cover}) center/cover`
                                        : "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.20) 100%)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    flexShrink: 0,
                                }}
                            />

                            <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: 8,
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 14,
                                            fontWeight: 1000,
                                            color: titleColor,
                                            lineHeight: 1.15,
                                        }}
                                    >
                                        {name}
                                    </div>

                                    <div
                                        style={{
                                            padding: "5px 9px",
                                            borderRadius: 999,
                                            fontSize: 10,
                                            fontWeight: 1000,
                                            color: selected ? titleColor : titleColor,
                                            background: selected ? "#00ff152a" : "rgba(255, 255, 255, 0.06)",
                                            flexShrink: 0,
                                        }}
                                    >
                                        {selected ? "Atual" : "Ver"}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        fontSize: 12,
                                        color: textColor,
                                        opacity: 0.88,
                                    }}
                                >
                                    {price > 0 ? `${moneyBR(price)}/noite` : "Preço sob consulta"}
                                </div>

                                {safeStr(unit.description) ? (
                                    <div
                                        style={{
                                            fontSize: 12,
                                            color: textColor,
                                            lineHeight: 1.35,
                                            opacity: 0.82,
                                        }}
                                    >
                                        {safeStr(unit.description).slice(0, 62)}
                                        {safeStr(unit.description).length > 62 ? "…" : ""}
                                    </div>
                                ) : null}
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function PriceRow({
    label,
    value,
    highlight = false,
    titleColor,
    textColor,
    accentColor,
}: {
    label: string;
    value: string;
    highlight?: boolean;
    titleColor: string;
    textColor: string;
    accentColor?: string;
}) {
    return (
        <div
            style={{
                display: "flex",
                justifyContent: "space-between",
                fontWeight: 700,
                fontSize: 14,
                color: highlight ? accentColor || titleColor : titleColor,
            }}
        >
            <span style={{ opacity: 0.78, color: textColor }}>{label}</span>
            <span>{value}</span>
        </div>
    );
}

function StayPriceEstimate({
    basePricePerNight,
    nights,
    grossTotal,
    discountAmount,
    discountPercent,
    finalTotal,
    primary,
    titleColor,
    textColor,
    secondaryBg,
    footerAction,
}: {
    basePricePerNight: number;
    nights: number;
    grossTotal: number;
    discountAmount: number;
    discountPercent: number;
    finalTotal: number;
    primary: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    footerAction?: React.ReactNode;
}) {
    return (
        <div
            style={{
                borderRadius: 26,
                border: "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.05) 100%), ${secondaryBg}`,
                boxShadow: "0 16px 34px rgba(0,0,0,0.10)",
                padding: 16,
                display: "grid",
                gap: 14,
                alignContent: "start",
            }}
        >
            <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "grid", gap: 3 }}>
                    <div
                        style={{
                            fontSize: 15,
                            fontWeight: 1000,
                            color: titleColor,
                            lineHeight: 1.08,
                        }}
                    >
                        Estimativa da estadia
                    </div>

                    <div
                        style={{
                            fontSize: 13,
                            lineHeight: 1.42,
                            color: textColor,
                            opacity: 0.82,
                        }}
                    >
                        Confirme o valor total da sua reserva.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 10 }}>
                    <PriceRow
                        label="Diária"
                        value={moneyBR(basePricePerNight)}
                        titleColor={titleColor}
                        textColor={textColor}
                    />

                    <PriceRow
                        label="Noites"
                        value={String(nights)}
                        titleColor={titleColor}
                        textColor={textColor}
                    />

                    <PriceRow
                        label="Subtotal"
                        value={moneyBR(grossTotal)}
                        titleColor={titleColor}
                        textColor={textColor}
                    />

                    {discountPercent > 0 ? (
                        <PriceRow
                            label={`Desconto (${discountPercent}%)`}
                            value={`- ${moneyBR(discountAmount)}`}
                            highlight
                            titleColor={titleColor}
                            textColor={textColor}
                            accentColor={primary}
                        />
                    ) : null}

                    <div
                        style={{
                            height: 1,
                            background: "rgba(255,255,255,0.08)",
                            margin: "2px 0",
                        }}
                    />

                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            paddingTop: 2,
                        }}
                    >
                        <span style={{ fontSize: 15, fontWeight: 1000, color: titleColor }}>
                            Total
                        </span>
                        <span style={{ fontSize: 18, fontWeight: 1000, color: titleColor }}>
                            {moneyBR(finalTotal)}
                        </span>
                    </div>
                </div>
            </div>

            {footerAction ? (
                <div style={{ display: "flex", marginTop: 4 }}>
                    <div style={{ width: "100%" }}>{footerAction}</div>
                </div>
            ) : null}
        </div>
    );
}

function PremiumDateField({
    label,
    value,
    minISO,
    accent,
    titleColor,
    textColor,
    secondaryBg,
    calendarTheme,
    onChange,
    isDayBlocked,
}: {
    label: string;
    value: string;
    minISO?: string;
    accent: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    calendarTheme: CalendarTheme;
    onChange: (v: string) => void;
    isDayBlocked?: (dayISO: string) => boolean;
}) {
    const [open, setOpen] = useState(false);
    const today = new Date();
    const minDate = minISO ? isoToDate(minISO) : null;

    const initialView = value ? isoToDate(value) ?? today : minDate ?? today;
    const [viewDate, setViewDate] = useState(initialView);

    const selectedDate = value ? isoToDate(value) : null;
    const days = getCalendarDays(viewDate);

    const popupBg = calendarTheme.popupBg || "#111111";
    const headerText = calendarTheme.headerText || titleColor;
    const dayText = calendarTheme.dayText || titleColor;
    const outsideMonthText = calendarTheme.outsideMonthText || `${textColor}99`;
    const blockedDayText = calendarTheme.blockedDayText || "#9e9e9e";
    const selectedDayBg = calendarTheme.selectedDayBg ?? accent;
    const selectedDayText = calendarTheme.selectedDayText ?? "#08110c";
    const selectedDayBorder = calendarTheme.selectedDayBorder ?? accent;
    const navButtonBg = calendarTheme.navButtonBg || "#282828";
    const navButtonText = calendarTheme.navButtonText || titleColor;

    function pickDate(d: Date) {
        const iso = toISODate(d);
        const blockedByMin = minDate ? isBeforeDay(d, minDate) : false;
        const blockedByCustom = isDayBlocked ? isDayBlocked(iso) : false;

        if (blockedByMin || blockedByCustom) return;

        onChange(iso);
        setOpen(false);
    }

    return (
        <div style={{ position: "relative", display: "grid", gap: 8 }}>
            <span
                style={{
                    fontSize: 13,
                    fontWeight: 900,
                    color: textColor,
                    opacity: 0.88,
                }}
            >
                {label}
            </span>

            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                style={{
                    width: "100%",
                    minHeight: 78,
                    padding: "16px 18px",
                    borderRadius: 20,
                    border: "1px solid rgba(255,255,255,0.10)",
                    background: "rgba(255,255,255,0.04)",
                    color: titleColor,
                    outline: "none",
                    cursor: "pointer",
                    textAlign: "left",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
                }}
            >
                <span
                    style={{
                        fontSize: 18,
                        fontWeight: 1000,
                        color: value ? titleColor : `${textColor}99`,
                    }}
                >
                    {value ? formatDateBR(value) : "Selecionar data"}
                </span>

                <span style={{ fontSize: 18, opacity: 0.82, color: titleColor }}>📅</span>
            </button>

            {open ? (
                <div
                    style={{
                        position: "absolute",
                        top: "calc(100% + 8px)",
                        left: 0,
                        zIndex: 40,
                        width: 320,
                        borderRadius: 22,
                        border: "1px solid rgba(255,255,255,0.12)",
                        background: popupBg,
                        backdropFilter: "blur(18px)",
                        boxShadow: "0 24px 70px rgba(0,0,0,0.35)",
                        padding: 14,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 12,
                        }}
                    >
                        <button
                            type="button"
                            onClick={() =>
                                setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
                            }
                            style={calendarNavBtn(navButtonBg, navButtonText)}
                        >
                            ‹
                        </button>

                        <div
                            style={{
                                fontWeight: 1000,
                                color: headerText,
                                textTransform: "capitalize",
                            }}
                        >
                            {formatMonthYear(viewDate)}
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
                            }
                            style={calendarNavBtn(navButtonBg, navButtonText)}
                        >
                            ›
                        </button>
                    </div>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(7, 1fr)",
                            gap: 6,
                            marginBottom: 8,
                        }}
                    >
                        {["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => (
                            <div
                                key={`${day}_${index}`}
                                style={{
                                    textAlign: "center",
                                    fontSize: 12,
                                    fontWeight: 900,
                                    color: headerText,
                                    opacity: 0.72,
                                    padding: "6px 0",
                                }}
                            >
                                {day}
                            </div>
                        ))}
                    </div>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(7, 1fr)",
                            gap: 6,
                        }}
                    >
                        {days.map((day, i) => {
                            const iso = toISODate(day);
                            const inMonth = day.getMonth() === viewDate.getMonth();
                            const isSelected = selectedDate ? sameDay(day, selectedDate) : false;
                            const blockedByMin = minDate ? isBeforeDay(day, minDate) : false;
                            const blockedByCustom = isDayBlocked ? isDayBlocked(iso) : false;
                            const blocked = blockedByMin || blockedByCustom;

                            return (
                                <button
                                    key={`${day.toISOString()}_${i}`}
                                    type="button"
                                    onClick={() => pickDate(day)}
                                    disabled={blocked}
                                    style={{
                                        height: 40,
                                        borderRadius: 14,
                                        border: isSelected
                                            ? `1px solid ${selectedDayBorder}`
                                            : "1px solid rgba(255,255,255,0.06)",
                                        background: isSelected
                                            ? selectedDayBg
                                            : inMonth
                                                ? "rgba(255,255,255,0.04)"
                                                : "rgba(255,255,255,0.02)",
                                        color: blocked
                                            ? blockedDayText
                                            : isSelected
                                                ? selectedDayText
                                                : inMonth
                                                    ? dayText
                                                    : outsideMonthText,
                                        fontWeight: 900,
                                        cursor: blocked ? "not-allowed" : "pointer",
                                        opacity: blocked ? 0.55 : 1,
                                    }}
                                >
                                    {day.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 10,
                            marginTop: 12,
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => onChange("")}
                            style={calendarFooterBtn(navButtonBg, navButtonText)}
                        >
                            Limpar
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                const base = minDate && isBeforeDay(today, minDate) ? minDate : today;
                                if (base) {
                                    const iso = toISODate(base);
                                    if (!isDayBlocked || !isDayBlocked(iso)) {
                                        onChange(iso);
                                        setOpen(false);
                                    }
                                }
                            }}
                            style={calendarFooterBtn(navButtonBg, navButtonText)}
                        >
                            Hoje
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function StayDatesCard({
    accent,
    checkInISO,
    checkOutISO,
    onChangeCheckIn,
    onChangeCheckOut,
    checkInLabel,
    checkOutLabel,
    titleColor,
    textColor,
    secondaryBg,
    calendarTheme,
    footerAction,
    checkInDayBlocked,
    checkOutDayBlocked,
}: {
    accent: string;
    checkInISO: string;
    checkOutISO: string;
    onChangeCheckIn: (v: string) => void;
    onChangeCheckOut: (v: string) => void;
    checkInLabel: string;
    checkOutLabel: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    calendarTheme: CalendarTheme;
    footerAction?: React.ReactNode;
    checkInDayBlocked?: (dayISO: string) => boolean;
    checkOutDayBlocked?: (dayISO: string) => boolean;
}) {
    const isMobile = useIsMobile(760);

    return (
        <div
            style={{
                borderRadius: 26,
                border: "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.05) 100%), ${secondaryBg}`,
                boxShadow: "0 16px 34px rgba(0,0,0,0.10)",
                padding: 16,
                display: "grid",
                gap: 14,
                alignContent: "start",
            }}
        >
            <div style={{ display: "grid", gap: 3 }}>
                <div
                    style={{
                        fontSize: 15,
                        fontWeight: 1000,
                        color: titleColor,
                        lineHeight: 1.08,
                    }}
                >
                    Período da estadia
                </div>

                <div
                    style={{
                        fontSize: 13,
                        color: textColor,
                        lineHeight: 1.42,
                        opacity: 0.82,
                    }}
                >
                    Escolha a entrada e a saída. O sistema considera quantidade de noites.
                </div>
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                    gap: 12,
                }}
            >
                <PremiumDateField
                    label={checkInLabel}
                    value={checkInISO}
                    minISO={toISODate(new Date())}
                    accent={accent}
                    titleColor={titleColor}
                    textColor={textColor}
                    secondaryBg={"rgba(255,255,255,0.03)"}
                    calendarTheme={calendarTheme}
                    onChange={onChangeCheckIn}
                    isDayBlocked={checkInDayBlocked}
                />

                <PremiumDateField
                    label={checkOutLabel}
                    value={checkOutISO}
                    minISO={checkInISO || toISODate(new Date())}
                    accent={accent}
                    titleColor={titleColor}
                    textColor={textColor}
                    secondaryBg={"rgba(255,255,255,0.03)"}
                    calendarTheme={calendarTheme}
                    onChange={onChangeCheckOut}
                    isDayBlocked={checkOutDayBlocked}
                />
            </div>

            {footerAction ? (
                <div style={{ display: "flex", justifyContent: "flex-start" }}>
                    {footerAction}
                </div>
            ) : null}
        </div>
    );
}

function PricePreview({
    title,
    accent,
    nights,
    basePricePerNight,
    discounts,
    timeInfo,
    titleColor,
    textColor,
    secondaryBg,
    footerAction,
}: {
    title: string;
    accent: string;
    nights: number;
    basePricePerNight: number;
    discounts?: PricingDiscount[];
    timeInfo?: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    footerAction?: React.ReactNode;
}) {
    const calc = calcStayPreviewTotal(nights, basePricePerNight, discounts);
    const best = getBestDiscount(nights, discounts);

    return (
        <div style={pricePreviewShell(secondaryBg)}>
            <div style={{ display: "grid", gap: 4 }}>
                <div style={sectionMiniTitle(titleColor)}>{title}</div>
                <div style={sectionMiniText(textColor)}>
                    Visual premium do valor da estadia.
                    {timeInfo ? ` ${timeInfo}` : ""}
                </div>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
                <div style={priceLine}>
                    <span style={priceLabel(textColor)}>Diária</span>
                    <span style={priceValue(titleColor)}>{moneyBR(basePricePerNight)}</span>
                </div>

                <div style={priceLine}>
                    <span style={priceLabel(textColor)}>Noites</span>
                    <span style={priceValue(titleColor)}>{Math.max(0, nights)}</span>
                </div>

                <div style={priceLine}>
                    <span style={priceLabel(textColor)}>Subtotal</span>
                    <span style={priceValue(titleColor)}>{moneyBR(calc.subtotal)}</span>
                </div>

                {best ? (
                    <div style={priceLine}>
                        <span style={{ ...priceLabel(textColor), color: accent }}>
                            Desconto aplicado
                        </span>
                        <span style={{ ...priceValue(titleColor), color: accent }}>
                            -{best.percent}%
                        </span>
                    </div>
                ) : null}

                <div
                    style={{
                        height: 1,
                        background: "rgba(255,255,255,0.08)",
                        margin: "2px 0",
                    }}
                />

                <div style={priceLine}>
                    <span style={{ ...priceLabel(textColor), fontWeight: 1000, fontSize: 14 }}>
                        Estimativa
                    </span>
                    <span style={{ ...priceValue(titleColor), fontWeight: 1000, fontSize: 18 }}>
                        {moneyBR(calc.total)}
                    </span>
                </div>

                {normalizeDiscounts(discounts).length > 0 ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                        {normalizeDiscounts(discounts).map((d, i) => (
                            <div key={`${d.nights}_${d.percent}_${i}`} style={discountChip(accent, titleColor)}>
                                {d.nights}+ noites • {d.percent}% OFF
                            </div>
                        ))}
                    </div>
                ) : null}

                {footerAction ? (
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            marginTop: 6,
                        }}
                    >
                        {footerAction}
                    </div>
                ) : null}

            </div>
        </div>
    );
}

function AmenitiesBlock({
    items,
    accent,
    title = "O que o lugar oferece",
    titleColor,
    textColor,
    secondaryBg,
}: {
    items: AmenityItem[];
    accent: string;
    title?: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
}) {
    const amenities = normalizeAmenities(items);

    if (!amenities.length) return null;

    return (
        <div
            style={{
                borderRadius: 24,
                border: "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.04) 100%), ${secondaryBg}`,
                padding: 18,
                display: "grid",
                gap: 14,
            }}
        >
            <div style={{ display: "grid", gap: 4 }}>
                <div style={{ fontSize: 15, fontWeight: 1000, color: titleColor }}>{title}</div>
                <div style={{ fontSize: 13, lineHeight: 1.45, color: textColor, opacity: 0.88 }}>
                    Estrutura e comodidades disponíveis para a experiência.
                </div>
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: 10,
                }}
            >
                {amenities.map((item) => (
                    <div
                        key={item.id}
                        style={{
                            minHeight: 48,
                            borderRadius: 16,
                            border: "1px solid rgba(255,255,255,0.08)",
                            background: `linear-gradient(180deg, ${accent}10 0%, rgba(255,255,255,0.02) 100%)`,
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "0 14px",
                            color: titleColor,
                            fontWeight: 800,
                            fontSize: 13,
                        }}
                    >
                        <span style={{ fontSize: 17, lineHeight: 1 }}>{item.icon || "✦"}</span>
                        <span>{item.name}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
function DescriptionBlock({
    text,
    title = "Descrição do local",
    titleColor,
    textColor,
    secondaryBg,
}: {
    text?: string;
    title?: string;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
}) {
    if (!safeStr(text)) return null;

    return (
        <div
            style={{
                borderRadius: 24,
                border: "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.04) 100%), ${secondaryBg}`,
                padding: 18,
                display: "grid",
                gap: 12,
            }}
        >
            <div style={{ fontSize: 15, fontWeight: 1000, color: titleColor }}>{title}</div>

            <div
                style={{
                    color: textColor,
                    lineHeight: 1.7,
                    whiteSpace: "pre-wrap",
                    fontSize: 14,
                    opacity: 0.92,
                }}
            >
                {text}
            </div>
        </div>
    );
}
function SelectionBadge({
    text,
    accent,
    titleColor,
}: {
    text: string;
    accent: string;
    titleColor: string;
}) {
    return (
        <div
            style={{
                display: "inline-flex",
                width: "fit-content",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 999,
                background: `${accent}16`,
                border: `1px solid ${accent}44`,
                color: titleColor,
                fontWeight: 900,
                fontSize: 12,
            }}
        >
            <span
                style={{
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    background: accent,
                }}
            />
            {text}
        </div>
    );
}

function InternalNextStepButton({
    label,
    onClick,
    bg,
    text,
    border,
    disabledBg,
    disabledText,
    disabled = false,
    fullWidth = false,
}: {
    label: string;
    onClick: () => void;
    bg: string;
    text: string;
    border: string;
    disabledBg: string;
    disabledText: string;
    disabled?: boolean;
    fullWidth?: Boolean;
}) {
    const buttonBg = disabled ? disabledBg : bg;
    const buttonText = disabled ? disabledText : text;
    const buttonBorder = disabled ? disabledBg : border;

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            style={{
                minHeight: 56,
                width: fullWidth ? "100%" : "auto",
                padding: "0 20px",
                borderRadius: 18,
                border: `1px solid ${buttonBorder}`,
                background: buttonBg,
                color: buttonText,
                fontWeight: 1000,
                fontSize: 15,
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.82 : 1,
                boxShadow: disabled ? "none" : `0 18px 40px ${buttonBg}30`,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                whiteSpace: "nowrap",
                transition: "transform .18s ease, box-shadow .18s ease, opacity .18s ease",
            }}
            onMouseEnter={(e) => {
                if (disabled) return;
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = `0 22px 44px ${buttonBg}35`;
            }}
            onMouseLeave={(e) => {
                if (disabled) return;
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = `0 18px 40px ${buttonBg}30`;
            }}
        >
            <span>{label}</span>
            <span style={{ opacity: 0.86, fontSize: 16 }}>→</span>
        </button>
    );
}

/* =========================
WIDGET: ESPAÇO FESTIVO
========================= */

function FestiveSpaceWidget({
    primary,
    titleColor,
    textColor,
    premium,
    state,
    highlight,
    shakeKey,
}: WidgetProps) {
    const festive = (premium?.festiveSpace ?? {}) as FestiveSpaceConfig;
    const secondaryBg = premium?.secondaryBg || "rgba(255,255,255,0.06)";
    const isMobile = useIsMobile(920);

    const overlayBadgeTextColor = premium?.widgetOverlayBadgeText || titleColor;
    const overlayTitleColor = premium?.widgetOverlayTitle || "#FFFFFF";
    const overlaySubtitleColor = premium?.widgetOverlaySubtitle || "#E5E7EB";
    const overlayArrowBg = premium?.widgetOverlayArrowBg || "rgba(0,0,0,0.30)";
    const overlayArrowText = premium?.widgetOverlayArrowText || "#FFFFFF";
    const calendarTheme = getCalendarTheme(premium, titleColor, textColor);

    if (festive?.enabled !== true) return null;

    const festiveRanges = Array.isArray(premium?.festiveBlockedRanges)
        ? premium.festiveBlockedRanges
        : [];

    const images = normalizeImages(festive?.gallery?.images);
    const title = safeStr(festive?.title) || "Espaço Festivo";
    const description = safeStr(festive?.description);

    const basePricePerNight = Number(festive?.pricing?.basePricePerNight ?? 0);
    const checkInFrom = safeStr(festive?.pricing?.checkInFrom) || "14:00";
    const checkOutUntil = safeStr(festive?.pricing?.checkOutUntil) || "12:00";

    const checkInISO = state?.stayType === "festiveSpace" ? state?.stayCheckInISO : "";
    const checkOutISO = state?.stayType === "festiveSpace" ? state?.stayCheckOutISO : "";
    const nights = nightsBetween(checkInISO, checkOutISO);

    const grossTotal = basePricePerNight * nights;
    const discountPercent = getStayDiscount(festive?.pricing, nights);
    const discountAmount = grossTotal * (discountPercent / 100);
    const finalTotal = grossTotal - discountAmount;

    const [galleryIndex, setGalleryIndex] = useState(0);

    useEffect(() => {
        if (!images.length) {
            setGalleryIndex(0);
            return;
        }

        if (galleryIndex > images.length - 1) {
            setGalleryIndex(0);
        }
    }, [images.length, galleryIndex]);

    function activateFestiveMode() {
        if (state?.stayType !== "festiveSpace") {
            state?.setStayType?.("festiveSpace");
        }
    }

    function onChangeCheckIn(v: string) {
        activateFestiveMode();
        state?.setStayCheckInISO?.(v);

        if (!v) {
            state?.setStayCheckOutISO?.("");
            return;
        }

        const nextCheckout = findNextAvailableCheckout(v, festiveRanges);
        state?.setStayCheckOutISO?.(nextCheckout);
    }

    function onChangeCheckOut(v: string) {
        activateFestiveMode();

        if (!checkInISO) {
            state?.setStayCheckOutISO?.(v);
            return;
        }

        if (isCheckoutBlockedByRanges(checkInISO, v, festiveRanges)) {
            return;
        }

        state?.setStayCheckOutISO?.(v);
    }

    return (
        <div
            key={shakeKey ?? 0}
            className={highlight ? "tf-shake" : ""}
            style={{
                borderRadius: 32,
                border: highlight
                    ? "1px solid rgba(248,113,113,0.92)"
                    : "1px solid rgba(255,255,255,0.08)",
                background: `linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(0,0,0,0.06) 100%), ${secondaryBg}`,
                boxShadow: highlight
                    ? "0 0 0 3px rgba(248,113,113,0.15), 0 24px 54px rgba(0,0,0,0.20)"
                    : "0 24px 54px rgba(0,0,0,0.14)",
                padding: isMobile ? 14 : 18,
                display: "grid",
                gap: 16,
                overflow: "visible",
            }}
        >
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: isMobile ? "1fr" : "minmax(0,1.62fr) minmax(320px,0.78fr)",
                    gap: 16,
                    alignItems: "start",
                }}
            >
                <div
                    style={{
                        display: "grid",
                        gap: 16,
                        alignContent: "start",
                    }}
                >
                    <GalleryShowcase
                        images={images}
                        accent={primary}
                        badge={
                            basePricePerNight > 0
                                ? `A partir de ${moneyBR(basePricePerNight)}/noite`
                                : "Estadia premium"
                        }
                        title={title}
                        subtitle={description || "Ambiente pensado para receber momentos memoráveis."}
                        badgeTextColor={overlayBadgeTextColor}
                        overlayTitleColor={overlayTitleColor}
                        overlaySubtitleColor={overlaySubtitleColor}
                        arrowBg={overlayArrowBg}
                        arrowTextColor={overlayArrowText}
                        index={galleryIndex}
                        onChangeIndex={setGalleryIndex}
                    />

                    <StayDatesCard
                        accent={primary}
                        checkInISO={checkInISO}
                        checkOutISO={checkOutISO}
                        onChangeCheckIn={onChangeCheckIn}
                        onChangeCheckOut={onChangeCheckOut}
                        checkInLabel={`Check-in • ${checkInFrom}`}
                        checkOutLabel={`Check-out • ${checkOutUntil}`}
                        titleColor={titleColor}
                        textColor={textColor}
                        secondaryBg={secondaryBg}
                        calendarTheme={calendarTheme}
                        checkInDayBlocked={(dayISO) => isDayBlockedByRanges(dayISO, festiveRanges)}
                        checkOutDayBlocked={(dayISO) =>
                            !!checkInISO && isCheckoutBlockedByRanges(checkInISO, dayISO, festiveRanges)
                        }
                    />
                </div>

                <div
                    style={{
                        display: "grid",
                        gap: 16,
                        alignContent: "start",
                    }}
                >
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "68px minmax(0,1fr)",
                            gap: 12,
                            alignItems: "start",
                        }}
                    >
                        <GallerySideThumbs
                            images={images}
                            activeIndex={galleryIndex}
                            onSelect={setGalleryIndex}
                            accent={primary}
                        />

                        <FestiveMapPanel
                            titleColor={titleColor}
                            textColor={textColor}
                            secondaryBg={secondaryBg}
                            primary={primary}
                            address={festive?.location?.address}
                            mapsUrl={festive?.location?.mapsUrl}
                            imageUrl={festive?.location?.imageUrl}
                        />
                    </div>

                    {nights > 0 && basePricePerNight > 0 ? (
                        <StayPriceEstimate
                            basePricePerNight={basePricePerNight}
                            nights={nights}
                            grossTotal={grossTotal}
                            discountPercent={discountPercent}
                            discountAmount={discountAmount}
                            finalTotal={finalTotal}
                            primary={primary}
                            titleColor={titleColor}
                            textColor={textColor}
                            secondaryBg={secondaryBg}
                            footerAction={
                                state?.goNextStep ? (
                                    <InternalNextStepButton
                                        label="Ir para pagamento"
                                        onClick={() => state.goNextStep()}
                                        bg={safeStr(premium?.continueButtonBg) || primary}
                                        text={safeStr(premium?.continueButtonText) || "#111111"}
                                        border={safeStr(premium?.continueButtonBorder) || "#FFFFFF"}
                                        disabledBg={safeStr(premium?.continueButtonDisabledBg) || "#4B5563"}
                                        disabledText={safeStr(premium?.continueButtonDisabledText) || "#D1D5DB"}
                                        fullWidth
                                    />
                                ) : null
                            }
                        />
                    ) : (
                        <div
                            style={{
                                borderRadius: 26,
                                border: "1px solid rgba(255,255,255,0.08)",
                                background: `linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.05) 100%), ${secondaryBg}`,
                                boxShadow: "0 16px 34px rgba(0,0,0,0.10)",
                                padding: 16,
                                display: "grid",
                                gap: 8,
                                alignContent: "start",
                            }}
                        >
                            <div style={{ fontSize: 15, fontWeight: 1000, color: titleColor }}>
                                Estimativa da estadia
                            </div>
                            <div style={{ fontSize: 13, lineHeight: 1.42, color: textColor, opacity: 0.82 }}>
                                Escolha check-in e check-out para visualizar o total da reserva.
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <AmenitiesBlock
                items={festive?.amenities ?? []}
                accent={primary}
                title="O que o lugar oferece"
                titleColor={titleColor}
                textColor={textColor}
                secondaryBg={secondaryBg}
            />

            <DescriptionBlock
                text={description}
                title="Sobre o espaço"
                titleColor={titleColor}
                textColor={textColor}
                secondaryBg={secondaryBg}
            />
        </div>
    );
}
/* =========================
WIDGET: ACOMODAÇÕES
========================= */

function AccommodationAvailabilityGrid({
    units,
    selectedUnitId,
    onPickUnit,
    titleColor,
    textColor,
    primary,
}: {
    units: AccommodationUnit[];
    selectedUnitId: string;
    onPickUnit: (id: string) => void;
    titleColor: string;
    textColor: string;
    primary: string;
}) {
    if (!units.length) return null;

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "grid", gap: 4 }}>
                <div
                    style={{
                        fontSize: 12,
                        fontWeight: 1000,
                        letterSpacing: 0.7,
                        color: primary,
                        textTransform: "uppercase",
                    }}
                >
                    acomodações
                </div>

                <div
                    style={{
                        fontSize: 20,
                        fontWeight: 1000,
                        color: titleColor,
                        lineHeight: 1.08,
                    }}
                >
                    Escolha a acomodação ideal
                </div>

                <div
                    style={{
                        fontSize: 13,
                        color: textColor,
                        lineHeight: 1.45,
                        opacity: 0.86,
                    }}
                >
                    Visualize as opções e toque em uma acomodação para ver os detalhes completos.
                </div>
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                }}
            >
                {units.map((unit) => {
                    const selected = safeStr(unit.id) === selectedUnitId;
                    const cover = getUnitCoverImage(unit);
                    const name = safeStr(unit.name) || "Acomodação";
                    const price = Number(unit?.pricing?.basePricePerNight ?? 0);

                    return (
                        <button
                            key={unit.id}
                            type="button"
                            onClick={() => onPickUnit(unit.id)}
                            style={{
                                borderRadius: 20,
                                border: selected
                                    ? `1px solid ${primary}`
                                    : "1px solid rgba(255,255,255,0.10)",
                                background: selected
                                    ? `linear-gradient(180deg, ${primary}12 0%, rgba(255,255,255,0.03) 100%)`
                                    : "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.04) 100%)",
                                boxShadow: selected
                                    ? `0 0 0 3px ${primary}22, 0 16px 30px rgba(0,0,0,0.12)`
                                    : "0 12px 24px rgba(0,0,0,0.10)",
                                padding: 10,
                                display: "grid",
                                gridTemplateColumns: "84px 1fr",
                                gap: 12,
                                alignItems: "center",
                                cursor: "pointer",
                                textAlign: "left",
                                transition: "all .18s ease",
                                minHeight: 104,
                            }}
                        >
                            <div
                                style={{
                                    width: 84,
                                    height: 84,
                                    borderRadius: 14,
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    background: cover
                                        ? `url(${cover}) center/cover`
                                        : "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.20) 100%)",
                                    flexShrink: 0,
                                }}
                            />

                            <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        gap: 8,
                                        alignItems: "center",
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 14,
                                            fontWeight: 1000,
                                            color: titleColor,
                                            lineHeight: 1.15,
                                        }}
                                    >
                                        {name}
                                    </div>

                                    <div
                                        style={{
                                            padding: "5px 8px",
                                            borderRadius: 999,
                                            fontSize: 10,
                                            fontWeight: 1000,
                                            color: selected ? "#ffffff" : titleColor,
                                            background: selected ? primary : "rgba(255,255,255,0.06)",
                                            flexShrink: 0,
                                        }}
                                    >
                                        {selected ? "Atual" : "Ver"}
                                    </div>
                                </div>

                                <div
                                    style={{
                                        fontSize: 12,
                                        color: textColor,
                                        opacity: 0.9,
                                        fontWeight: 800,
                                    }}
                                >
                                    {price > 0 ? `${moneyBR(price)}/noite` : "Preço sob consulta"}
                                </div>

                                {safeStr(unit.description) ? (
                                    <div
                                        style={{
                                            fontSize: 11,
                                            color: textColor,
                                            lineHeight: 1.4,
                                            opacity: 0.78,
                                        }}
                                    >
                                        {safeStr(unit.description).slice(0, 72)}
                                        {safeStr(unit.description).length > 72 ? "…" : ""}
                                    </div>
                                ) : null}
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function AccommodationDetails({
    unit,
    accent,
    nights,
    titleColor,
    textColor,
    secondaryBg,
    action,
}: {
    unit: AccommodationUnit;
    accent: string;
    nights: number;
    titleColor: string;
    textColor: string;
    secondaryBg: string;
    action?: React.ReactNode;
}) {
    return (
        <div style={{ display: "grid", gap: 16 }}>
            <DescriptionBlock
                text={unit?.description}
                title="Descrição da acomodação"
                titleColor={titleColor}
                textColor={textColor}
                secondaryBg={secondaryBg}
            />
        </div>
    );
}

function AccommodationsWidget({
    primary,
    titleColor,
    textColor,
    premium,
    state,
    highlight,
    shakeKey,
}: WidgetProps) {
    const accommodations = (premium?.accommodations ?? {}) as AccommodationsConfig;
    const secondaryBg = premium?.secondaryBg || "rgba(255,255,255,0.06)";
    const isMobile = useIsMobile(980);

    const overlayBadgeTextColor = premium?.widgetOverlayBadgeText || titleColor;
    const overlayTitleColor = premium?.widgetOverlayTitle || "#FFFFFF";
    const overlaySubtitleColor = premium?.widgetOverlaySubtitle || "#E5E7EB";
    const overlayArrowBg = premium?.widgetOverlayArrowBg || "rgba(0,0,0,0.30)";
    const overlayArrowText = premium?.widgetOverlayArrowText || "#FFFFFF";
    const calendarTheme = getCalendarTheme(premium, titleColor, textColor);

    if (accommodations?.enabled !== true) return null;

    const units = (Array.isArray(accommodations?.units) ? accommodations.units : []).filter(
        (u) => u?.active !== false
    );

    const title = safeStr(accommodations?.title) || "Acomodações";
    const heroEyebrow = getHeroText(accommodations?.hero?.eyebrow, "hospedagem premium");
    const heroHeadline = getHeroText(accommodations?.hero?.headline, title);
    const heroSubheadline = getHeroText(
        accommodations?.hero?.subheadline,
        "Escolha a unidade ideal para sua estadia."
    );

    const stayType = state?.stayType;
    const selectedUnitId = safeStr(state?.stayUnitId);
    const checkInISO = stayType === "accommodations" ? state?.stayCheckInISO : "";
    const checkOutISO = stayType === "accommodations" ? state?.stayCheckOutISO : "";
    const nights = nightsBetween(checkInISO, checkOutISO);

    const availableUnitIds = Array.isArray(premium?.accommodationAvailableUnitIds)
        ? premium.accommodationAvailableUnitIds.map((id: any) => safeStr(id))
        : [];

    const blockedUnitIds = Array.isArray(premium?.accommodationBlockedUnitIds)
        ? premium.accommodationBlockedUnitIds.map((id: any) => safeStr(id))
        : [];

    const hasRequestedRange =
        !!premium?.stayAvailability?.requestedRange?.checkInISO &&
        !!premium?.stayAvailability?.requestedRange?.checkOutISO;

    const filteredUnits =
        hasRequestedRange && availableUnitIds.length > 0
            ? units.filter((unit) => availableUnitIds.includes(safeStr(unit.id)))
            : units;

    const noUnitsAvailableForDates =
        hasRequestedRange &&
        availableUnitIds.length === 0 &&
        blockedUnitIds.length > 0;

    const displayUnits = noUnitsAvailableForDates ? units : filteredUnits;

    const selectedUnit =
        displayUnits.find((u) => safeStr(u?.id) === selectedUnitId) ||
        displayUnits[0] ||
        units[0] ||
        null;

    const [galleryIndex, setGalleryIndex] = useState(0);

    useEffect(() => {
        if (selectedUnit && safeStr(selectedUnit.id) !== selectedUnitId && state?.setStayUnitId) {
            state.setStayUnitId(selectedUnit.id);
        }
    }, [selectedUnit, selectedUnitId, state]);

    useEffect(() => {
        setGalleryIndex(0);
    }, [selectedUnitId]);

    function activateAccommodationMode() {
        if (state?.stayType !== "accommodations") {
            state?.setStayType?.("accommodations");
        }
    }

    function onPickUnit(unitId: string) {
        activateAccommodationMode();
        state?.setStayUnitId?.(unitId);
    }

    function onChangeCheckIn(v: string) {
        activateAccommodationMode();
        state?.setStayCheckInISO?.(v);

        if (!v) {
            state?.setStayCheckOutISO?.("");
            return;
        }

        state?.setStayCheckOutISO?.(addDaysISO(v, 1));
    }

    function onChangeCheckOut(v: string) {
        activateAccommodationMode();

        if (!checkInISO) {
            state?.setStayCheckOutISO?.(v);
            return;
        }

        if (nightsBetween(checkInISO, v) <= 0) {
            return;
        }

        state?.setStayCheckOutISO?.(v);
    }

    const selectedImages = normalizeImages(selectedUnit?.gallery?.images);
    const selectedBasePrice = Number(selectedUnit?.pricing?.basePricePerNight ?? 0);

    return (
        <PremiumWidgetShell
            eyebrow={heroEyebrow}
            title={heroHeadline}
            subtitle={heroSubheadline}
            accent={primary}
            titleColor={titleColor}
            textColor={textColor}
            secondaryBg={secondaryBg}
            highlight={highlight}
            shakeKey={shakeKey}
        >
            <div style={{ display: "grid", gap: 16 }}>
                <StayDatesCard
                    accent={primary}
                    checkInISO={checkInISO}
                    checkOutISO={checkOutISO}
                    onChangeCheckIn={onChangeCheckIn}
                    onChangeCheckOut={onChangeCheckOut}
                    checkInLabel="Check-in"
                    checkOutLabel="Check-out"
                    titleColor={titleColor}
                    textColor={textColor}
                    secondaryBg={secondaryBg}
                    calendarTheme={calendarTheme}
                    checkInDayBlocked={() => false}
                    checkOutDayBlocked={(dayISO) => {
                        if (!checkInISO) return false;
                        return nightsBetween(checkInISO, dayISO) <= 0;
                    }}
                />

                {noUnitsAvailableForDates ? (
                    <div
                        style={{
                            borderRadius: 24,
                            border: "1px solid rgba(245, 158, 11, 0.40)",
                            background:
                                "linear-gradient(180deg, rgba(245,158,11,0.12) 0%, rgba(255,255,255,0.04) 100%)",
                            padding: 18,
                            display: "grid",
                            gap: 8,
                            boxShadow: "0 14px 30px rgba(0,0,0,0.12)",
                            minHeight: 96,
                            alignContent: "center",
                        }}
                    >
                        <div style={{ fontSize: 16, fontWeight: 1000, color: titleColor }}>
                            Nenhuma acomodação livre neste período
                        </div>

                        <div
                            style={{
                                fontSize: 13,
                                color: textColor,
                                lineHeight: 1.5,
                                opacity: 0.92,
                                maxWidth: 760,
                            }}
                        >
                            Todas as acomodações já estão reservadas para as datas escolhidas.
                            Selecione outro período para ver opções disponíveis.
                        </div>
                    </div>
                ) : null}

                {selectedUnit ? (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: isMobile
                                ? "1fr"
                                : "minmax(0, 1.62fr) minmax(310px, 0.78fr)",
                            gap: 16,
                            alignItems: "start",
                        }}
                    >
                        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: isMobile
                                        ? "1fr"
                                        : "minmax(0,1fr) 68px",
                                    gap: 12,
                                    alignItems: "start",
                                }}
                            >
                                <GalleryShowcase
                                    images={selectedImages}
                                    accent={primary}
                                    badge={
                                        selectedBasePrice > 0
                                            ? `${moneyBR(selectedBasePrice)}/noite`
                                            : "Hospedagem premium"
                                    }
                                    title={safeStr(selectedUnit?.name) || "Acomodação selecionada"}
                                    subtitle={
                                        safeStr(selectedUnit?.description) ||
                                        "Uma experiência mais reservada, confortável e bem apresentada."
                                    }
                                    badgeTextColor={overlayBadgeTextColor}
                                    overlayTitleColor={overlayTitleColor}
                                    overlaySubtitleColor={overlaySubtitleColor}
                                    arrowBg={overlayArrowBg}
                                    arrowTextColor={overlayArrowText}
                                    index={galleryIndex}
                                    onChangeIndex={setGalleryIndex}
                                />

                                {!isMobile ? (
                                    <GallerySideThumbs
                                        images={selectedImages}
                                        activeIndex={galleryIndex}
                                        onSelect={setGalleryIndex}
                                        accent={primary}
                                    />
                                ) : null}
                            </div>

                            {nights > 0 && selectedBasePrice > 0 ? (
                                <PricePreview
                                    title="Estimativa da hospedagem"
                                    accent={primary}
                                    nights={nights}
                                    basePricePerNight={selectedBasePrice}
                                    discounts={selectedUnit?.pricing?.discounts}
                                    timeInfo={`Check-in ${safeStr(selectedUnit?.pricing?.checkInFrom) || "14:00"} • Check-out ${safeStr(selectedUnit?.pricing?.checkOutUntil) || "12:00"}.`}
                                    titleColor={titleColor}
                                    textColor={textColor}
                                    secondaryBg={secondaryBg}
                                    footerAction={
                                        state?.goNextStep ? (
                                            <InternalNextStepButton
                                                label="Ir para pagamento"
                                                onClick={() => state.goNextStep()}
                                                bg={safeStr(premium?.continueButtonBg) || primary}
                                                text={safeStr(premium?.continueButtonText) || "#111111"}
                                                border={safeStr(premium?.continueButtonBorder) || "#FFFFFF"}
                                                disabledBg={safeStr(premium?.continueButtonDisabledBg) || "#4B5563"}
                                                disabledText={safeStr(premium?.continueButtonDisabledText) || "#D1D5DB"}
                                                fullWidth={isMobile}
                                            />
                                        ) : null
                                    }
                                />
                            ) : (
                                <div
                                    style={{
                                        borderRadius: 22,
                                        border: "1px solid rgba(255,255,255,0.10)",
                                        background: secondaryBg,
                                        padding: 16,
                                        display: "grid",
                                        gap: 8,
                                    }}
                                >
                                    <div style={{ fontSize: 16, fontWeight: 1000, color: titleColor }}>
                                        Estimativa da hospedagem
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 13,
                                            color: textColor,
                                            lineHeight: 1.45,
                                            opacity: 0.84,
                                        }}
                                    >
                                        Escolha check-in e check-out para calcular a hospedagem.
                                    </div>
                                </div>
                            )}

                            <AccommodationDetails
                                unit={selectedUnit}
                                accent={primary}
                                nights={nights}
                                titleColor={titleColor}
                                textColor={textColor}
                                secondaryBg={secondaryBg}
                            />
                        </div>

                        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
                            <AccommodationSelectorRail
                                units={displayUnits}
                                selectedUnitId={safeStr(selectedUnit?.id)}
                                onPickUnit={onPickUnit}
                                titleColor={titleColor}
                                textColor={textColor}
                                primary={primary}
                            />

                            <FestiveMapPanel
                                titleColor={titleColor}
                                textColor={textColor}
                                secondaryBg={secondaryBg}
                                primary={primary}
                                address={accommodations?.location?.address}
                                mapsUrl={accommodations?.location?.mapsUrl}
                                imageUrl={accommodations?.location?.imageUrl}
                                compact
                            />

                            <AmenitiesBlock
                                items={selectedUnit?.amenities ?? []}
                                accent={primary}
                                title="O que esta acomodação oferece"
                                titleColor={titleColor}
                                textColor={textColor}
                                secondaryBg={secondaryBg}
                            />
                        </div>
                    </div>
                ) : (
                    <div style={glassPanel(secondaryBg)}>
                        <div style={{ color: textColor }}>
                            Nenhuma acomodação ativa foi configurada.
                        </div>
                    </div>
                )}
            </div>
        </PremiumWidgetShell>
    );
}
/* =========================
REGISTRY
========================= */

const registry: WidgetRegistry = {
    espaco_festivo: FestiveSpaceWidget,
    acomodacoes: AccommodationsWidget,
};

export default function BookingClientCasaFestas({ slug }: { slug: string }) {
    return (
        <BookingClientBaseCasaFestas
            schema={{
                slug,
                segmento: "casa-festas",
                businessType: "ESPACO_FESTAS",
            }}
            widgetRegistry={registry}
        />
    );
}

/* =========================
STYLES
========================= */

const lightboxBtn: React.CSSProperties = {
    minHeight: 42,
    minWidth: 42,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.16)",
    background: "rgba(0,0,0,0.42)",
    color: "white",
    cursor: "pointer",
    fontWeight: 1000,
    fontSize: 22,
    backdropFilter: "blur(10px)",
};

function calendarNavBtn(buttonBg: string, buttonText: string): React.CSSProperties {
    return {
        width: 34,
        height: 34,
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.10)",
        background: buttonBg,
        color: buttonText,
        cursor: "pointer",
        fontWeight: 1000,
        fontSize: 18,
    };
}

function calendarFooterBtn(buttonBg: string, buttonText: string): React.CSSProperties {
    return {
        minHeight: 34,
        padding: "0 12px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.10)",
        background: buttonBg,
        color: buttonText,
        cursor: "pointer",
        fontWeight: 900,
        fontSize: 12,
    };
}

function glassPanel(secondaryBg: string): React.CSSProperties {
    return {
        borderRadius: 22,
        border: "1px solid rgba(255,255,255,0.10)",
        background: secondaryBg,
        padding: 16,
        boxShadow: "0 16px 40px rgba(0,0,0,0.14)",
    };
}

function sectionMiniTitle(titleColor: string): React.CSSProperties {
    return {
        fontSize: 16,
        fontWeight: 1000,
        color: titleColor,
        lineHeight: 1.1,
    };
}

function sectionMiniText(textColor: string): React.CSSProperties {
    return {
        fontSize: 13,
        color: textColor,
        lineHeight: 1.45,
    };
}

function fieldLabel(textColor: string): React.CSSProperties {
    return {
        fontSize: 12,
        fontWeight: 900,
        letterSpacing: 0.25,
        color: textColor,
    };
}

function premiumInput(titleColor: string, secondaryBg: string): React.CSSProperties {
    return {
        width: "100%",
        boxSizing: "border-box",
        padding: "12px 14px",
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.12)",
        background: secondaryBg,
        color: titleColor,
        outline: "none",
        fontWeight: 800,
    };
}

function pricePreviewShell(secondaryBg: string): React.CSSProperties {
    return {
        borderRadius: 22,
        border: "1px solid rgba(255,255,255,0.10)",
        background: secondaryBg,
        padding: 16,
        display: "grid",
        gap: 14,
    };
}

const priceLine: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

function priceLabel(textColor: string): React.CSSProperties {
    return {
        fontSize: 13,
        fontWeight: 800,
        color: textColor,
    };
}

function priceValue(titleColor: string): React.CSSProperties {
    return {
        fontSize: 14,
        fontWeight: 950,
        color: titleColor,
    };
}

function discountChip(accent: string, titleColor: string): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        minHeight: 34,
        padding: "0 12px",
        borderRadius: 999,
        border: `1px solid ${accent}40`,
        background: `${accent}14`,
        color: titleColor,
        fontSize: 12,
        fontWeight: 900,
    };
}

function miniAmenityChip(accent: string, titleColor: string): React.CSSProperties {
    return {
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        minHeight: 34,
        padding: "0 12px",
        borderRadius: 999,
        border: `1px solid ${accent}30`,
        background: `${accent}12`,
        color: titleColor,
        fontSize: 12,
        fontWeight: 900,
    };
}

const amenitiesGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 10,
};

function amenityPill(accent: string, titleColor: string): React.CSSProperties {
    return {
        display: "flex",
        alignItems: "center",
        gap: 10,
        minHeight: 46,
        padding: "0 14px",
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.10)",
        background: `linear-gradient(180deg, ${accent}10 0%, rgba(255,255,255,0.03) 100%)`,
        color: titleColor,
        fontWeight: 800,
        fontSize: 13,
    };
}

function infoTile(titleColor: string, textColor: string): React.CSSProperties {
    return {
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        alignItems: "center",
        padding: "12px 14px",
        borderRadius: 18,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.03)",
        color: titleColor,
        fontSize: 13,
        fontWeight: 800,
    };
}

function sideAmenity(titleColor: string, textColor: string): React.CSSProperties {
    return {
        display: "flex",
        gap: 10,
        alignItems: "center",
        padding: "10px 12px",
        borderRadius: 16,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.03)",
        color: textColor,
        fontSize: 13,
        fontWeight: 700,
    };
}

function galleryArrow(
    side: "left" | "right",
    arrowBg: string,
    arrowTextColor: string
): React.CSSProperties {
    return {
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        [side]: 16,
        width: 46,
        height: 46,
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.16)",
        background: arrowBg,
        color: arrowTextColor,
        fontSize: 24,
        fontWeight: 900,
        cursor: "pointer",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        display: "grid",
        placeItems: "center",
        boxShadow: "0 12px 24px rgba(0,0,0,0.20)",
    } as React.CSSProperties;
}