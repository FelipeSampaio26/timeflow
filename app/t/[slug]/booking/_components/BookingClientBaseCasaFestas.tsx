
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { getTenantBySlug, type TenantConfig, type Widget } from "@/data/demoTenants";
import { loadTenantConfig } from "@/lib/tenantConfig";
import { useRouter } from "next/navigation";

/* =========================
TIPOS
========================= */

type Slot = { dateISO: string; time: string };

type TenantBrand = {
    logoUrl: string | null;
    bgUrl: string | null;
    primaryColor: string | null;
    logoX: number | null;
    logoY: number | null;
    logoSize: number | null;
};

type TenantDbResponse = {
    tenant: {
        id: string;
        name: string;
        slug: string;
        themeJson: any | null;
        siteConfigJson: any | null;
        brand: TenantBrand;
    };
};

type ThemeColors = {
    primary: string;
    text: string;
    title: string;
    secondary?: string;
    choicePay?: string;

    outsideTitle?: string;
    outsideText?: string;

    heroOverlayBadgeText?: string;
    heroOverlayTitle?: string;
    heroOverlaySubtitle?: string;

    continueButtonBg?: string;
    continueButtonText?: string;
    continueButtonBorder?: string;
    continueButtonDisabledBg?: string;
    continueButtonDisabledText?: string;

    widgetOverlayBadgeText?: string;
    widgetOverlayTitle?: string;
    widgetOverlaySubtitle?: string;
    widgetOverlayArrowBg?: string;
    widgetOverlayArrowText?: string;

    calendar?: {
        number?: string;
        selected?: string;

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
};

type CustomerFields = { cpfRequired: boolean; emailRequired: boolean };
type SliderConfig = { images: string[]; intervalMs: number; fadeMs?: number };
type TermsConfig = { title: string; text: string };
type SocialsConfig = { instagram: string; tiktok: string };
type LocationConfig = { address: string; mapsUrl: string };
type NotificationsConfig = {
    ownerEmail: string;
    ownerWhatsapp: string;
    confirmationMessage: string;
};

type ServiceItem = { id: string; name: string; price: number; description: string };

type StaffAvailability = { weekly?: Record<string, { start: string; end: string }[]> };

type StaffItem = {
    id: string;
    name: string;
    photoUrl: string;
    active: boolean;
    availability?: StaffAvailability;
};

type SalonConfig = {
    enabled?: boolean;
    intervalMin?: number;
    useTimeline?: boolean;
    gapBetweenBookingsMin?: number;
    maxServicesPerBooking?: number;
};

type GalleryConfig = { images?: string[] };

type WidgetLocationConfig = {
    address?: string;
    mapsUrl?: string;
    imageUrl?: any;
};

type HeroTextStyle = {
    text?: string;
    color?: string;
    align?: "left" | "center" | "right";
    fontSize?: number;
};

type HeroConfig = {
    eyebrow?: HeroTextStyle;
    headline?: HeroTextStyle;
    subheadline?: HeroTextStyle;
    heroImageUrl?: string;
};

type PricingConfig = {
    basePricePerNight?: number;
    checkInFrom?: string;
    checkOutUntil?: string;
    discounts?: any[];
};

type AmenityItem = { id?: string; name?: string };

type FestiveSpaceConfig = {
    enabled?: boolean;
    title?: string;
    description?: string;
    hero?: HeroConfig;
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];
    location?: WidgetLocationConfig;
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
    location?: WidgetLocationConfig;
};

type TextBlockConfig = { title: string; text: string };

type TenantConfigWithBrand = TenantConfig & {
    brand?: TenantBrand;
    services?: ServiceItem[];
    staff?: StaffItem[];
    themeColors?: ThemeColors;
    customerFields?: CustomerFields;
    slider?: SliderConfig;
    terms?: TermsConfig;
    socials?: SocialsConfig;
    location?: LocationConfig;
    notifications?: NotificationsConfig;
    salon?: SalonConfig;
    festiveSpace?: FestiveSpaceConfig;
    accommodations?: AccommodationsConfig;
    textBlock?: TextBlockConfig;
    calendar?: {
        intervalMinutes?: number;
        morningStart?: string;
        morningEnd?: string;
        afternoonStart?: string;
        afternoonEnd?: string;
        leadMinutes?: number;
        gapMinutes?: number;
    };
};
type StayRange = {
    checkInISO: string;
    checkOutISO: string;
};

type StayAvailabilityResponse = {
    ok: boolean;
    type: "festiveSpace" | "accommodations";
    requestedRange?: {
        checkInISO: string;
        checkOutISO: string;
    } | null;
    blockedRanges?: StayRange[];
    availableUnitIds?: string[];
    blockedUnitIds?: string[];
};
/* =========================
REGISTRY
========================= */

export type WidgetProps = {
    w: Widget;
    primary: string;
    titleColor: string;
    textColor: string;
    state: any;
    premium: any;
    highlight: boolean;
    shakeKey: number;
    tenantSlug: string;
};

export type WidgetRegistry = Partial<Record<Widget, React.ComponentType<WidgetProps>>>;

export type BookingSchema = {
    slug: string;
    segmento: "barbearia-odonto" | "casa-festas" | "salao";
    businessType?: "BARBEARIA" | "ODONTO" | "SALAO" | "ESPACO_FESTAS";
};

type PaymentOpts = {
    paymentMode?: "MP" | "SUBSCRIPTION";
    subscriptionCpf?: string;
    paymentDraftId?: string;
};

export default function BookingClientBaseCasaFestas({
    schema,
    widgetRegistry,
    subscription,
}: {
    schema: BookingSchema;
    widgetRegistry: WidgetRegistry;
    subscription?: { active: boolean; remaining: number | null; cpf?: string };
}) {
    const slug = schema.slug;
    const router = useRouter();

    const isBarbeariaOdonto = schema.segmento === "barbearia-odonto";
    const subActive = isBarbeariaOdonto && !!subscription?.active;
    const subCpf = isBarbeariaOdonto ? String(subscription?.cpf ?? "").trim() : "";

    const [tenant, setTenant] = useState<TenantConfigWithBrand | null>(null);

    const [step, setStep] = useState(0);

    const [selectedStaff, setSelectedStaff] = useState<string | null>(null);
    const [selectedService, setSelectedService] = useState<string | null>(null);
    const [selectedServices, setSelectedServices] = useState<string[]>([]);
    const [selectedDateTime, setSelectedDateTime] = useState<string | null>(null);

    const [stayAvailability, setStayAvailability] = useState<StayAvailabilityResponse | null>(null);
    const [stayAvailabilityLoading, setStayAvailabilityLoading] = useState(false);

    const [stayCheckInISO, setStayCheckInISO] = useState("");
    const [stayCheckOutISO, setStayCheckOutISO] = useState("");
    const [stayUnitId, setStayUnitId] = useState("");
    const [stayType, setStayType] = useState<"festiveSpace" | "accommodations" | "">("");

    const [customer, setCustomer] = useState({ nome: "", telefone: "", cpf: "", email: "" });
    const [acceptedTerms, setAcceptedTerms] = useState(false);

    const [paidDraftId, setPaidDraftId] = useState<string | null>(null);
    const [paidPaymentId, setPaidPaymentId] = useState<string | number | null>(null);

    const [missingWidget, setMissingWidget] = useState<Widget | null>(null);
    const [missingMessage, setMissingMessage] = useState("");
    const [shakeNonce, setShakeNonce] = useState(0);

    const [transitionKey, setTransitionKey] = useState(0);
    const lastStepRef = useRef(step);

    const [termsOpen, setTermsOpen] = useState(false);
    const [sliderIdx, setSliderIdx] = useState(0);

    /* =============== load tenant =============== */
    useEffect(() => {
        let alive = true;

        async function load() {
            try {
                const res = await fetch(`/api/public/tenant/${slug}`, { cache: "no-store" });

                if (res.ok) {
                    const data = (await res.json()) as TenantDbResponse;
                    const t = (data as any)?.tenant;
                    const themeFromDb = t?.themeJson ?? {};
                    const site = t?.siteConfigJson ?? {};
                    const themeColorsFromDb = site?.themeColors ?? null;

                    const primary = clampColor(
                        t?.brand?.primaryColor || themeColorsFromDb?.primary || themeFromDb?.primary || "#22c55e",
                        "#22c55e"
                    );

                    const themeColors: ThemeColors = {
                        primary,
                        text: clampColor(themeColorsFromDb?.text, "#E5E7EB"),
                        title: clampColor(themeColorsFromDb?.title, "#FFFFFF"),
                        secondary: clampColor(themeColorsFromDb?.secondary, "#0B1220"),
                        choicePay: clampColor(themeColorsFromDb?.choicePay, primary),

                        outsideTitle: clampColor(themeColorsFromDb?.outsideTitle, themeColorsFromDb?.title || "#FFFFFF"),
                        outsideText: clampColor(themeColorsFromDb?.outsideText, themeColorsFromDb?.text || "#E5E7EB"),

                        heroOverlayBadgeText: clampColor(themeColorsFromDb?.heroOverlayBadgeText, "#FFFFFF"),
                        heroOverlayTitle: clampColor(themeColorsFromDb?.heroOverlayTitle, themeColorsFromDb?.title || "#FFFFFF"),
                        heroOverlaySubtitle: clampColor(themeColorsFromDb?.heroOverlaySubtitle, themeColorsFromDb?.text || "#E5E7EB"),

                        continueButtonBg: clampColor(themeColorsFromDb?.continueButtonBg, primary),
                        continueButtonText: clampColor(themeColorsFromDb?.continueButtonText, "#111111"),
                        continueButtonBorder: clampColor(themeColorsFromDb?.continueButtonBorder, "#FFFFFF"),
                        continueButtonDisabledBg: clampColor(themeColorsFromDb?.continueButtonDisabledBg, "#4B5563"),
                        continueButtonDisabledText: clampColor(themeColorsFromDb?.continueButtonDisabledText, "#D1D5DB"),

                        widgetOverlayBadgeText: clampColor(themeColorsFromDb?.widgetOverlayBadgeText, "#FFFFFF"),
                        widgetOverlayTitle: clampColor(themeColorsFromDb?.widgetOverlayTitle, "#FFFFFF"),
                        widgetOverlaySubtitle: clampColor(themeColorsFromDb?.widgetOverlaySubtitle, "#E5E7EB"),
                        widgetOverlayArrowBg: clampColor(themeColorsFromDb?.widgetOverlayArrowBg, "#111827"),
                        widgetOverlayArrowText: clampColor(themeColorsFromDb?.widgetOverlayArrowText, "#FFFFFF"),

                        calendar: {
                            number: clampColor(themeColorsFromDb?.calendar?.number, "#E5E7EB"),
                            selected: clampColor(themeColorsFromDb?.calendar?.selected, primary),
                            popupBg: clampColor(themeColorsFromDb?.calendar?.popupBg, "#111111"),
                            headerText: clampColor(themeColorsFromDb?.calendar?.headerText, "#FFFFFF"),
                            dayText: clampColor(themeColorsFromDb?.calendar?.dayText, "#FFFFFF"),
                            outsideMonthText: clampColor(themeColorsFromDb?.calendar?.outsideMonthText, "#6B7280"),
                            blockedDayText: clampColor(themeColorsFromDb?.calendar?.blockedDayText, "#9e9e9e"),
                            selectedDayBg: clampColor(themeColorsFromDb?.calendar?.selectedDayBg, primary),
                            selectedDayText: clampColor(themeColorsFromDb?.calendar?.selectedDayText, "#08110c"),
                            selectedDayBorder: clampColor(themeColorsFromDb?.calendar?.selectedDayBorder, primary),
                            navButtonBg: clampColor(themeColorsFromDb?.calendar?.navButtonBg, "#282828"),
                            navButtonText: clampColor(themeColorsFromDb?.calendar?.navButtonText, "#FFFFFF"),
                        },
                    };

                    const services: ServiceItem[] = Array.isArray(site?.services)
                        ? site.services.map((s: any) => ({
                            id: safeStr(s?.id),
                            name: safeStr(s?.name) || "Serviço",
                            price: parsePriceBR(s?.price),
                            description: safeStr(s?.description),
                        }))
                        : [];

                    const staff: StaffItem[] = Array.isArray(site?.staff)
                        ? site.staff.map((p: any) => ({
                            id: safeStr(p?.id),
                            name: safeStr(p?.name) || "Profissional",
                            photoUrl: safeStr(p?.photoUrl),
                            active: p?.active === false ? false : true,
                            availability: p?.availability && typeof p.availability === "object" ? p.availability : undefined,
                        }))
                        : [];

                    const textTitle =
                        safeStr(site?.textBlock?.title) ||
                        safeStr(site?.texto?.title) ||
                        safeStr(site?.text?.title) ||
                        safeStr(site?.widgetTexto?.title) ||
                        "Informações";

                    const textText =
                        safeStr(site?.textBlock?.text) ||
                        safeStr(site?.texto?.text) ||
                        safeStr(site?.text?.text) ||
                        safeStr(site?.widgetTexto?.text) ||
                        "";

                    const address =
                        safeStr(site?.location?.address) ||
                        safeStr(site?.localizacao?.address) ||
                        safeStr(site?.localizacao?.endereco) ||
                        safeStr(site?.localizacao?.texto) ||
                        "";

                    const mapsUrl =
                        safeStr(site?.location?.mapsUrl) ||
                        safeStr(site?.localizacao?.mapsUrl) ||
                        safeStr(site?.localizacao?.googleMapsUrl) ||
                        safeStr(site?.localizacao?.url) ||
                        "";

                    const merged: TenantConfigWithBrand = {
                        slug,
                        nome: t?.name ?? slug,
                        segmento: (site?.segmento ?? schema.segmento ?? "barbearia-odonto") as any,
                        theme: { primary, background: "#0a0f0d" },
                        bookingFlow: site?.bookingFlow ?? { pages: [] },

                        brand: {
                            logoUrl: t?.brand?.logoUrl ?? null,
                            bgUrl: t?.brand?.bgUrl ?? null,
                            primaryColor: t?.brand?.primaryColor ?? null,
                            logoX: t?.brand?.logoX ?? 20,
                            logoY: t?.brand?.logoY ?? 20,
                            logoSize: t?.brand?.logoSize ?? 80,
                        },

                        services,
                        staff,
                        themeColors,

                        customerFields: {
                            cpfRequired: !!site?.customerFields?.cpfRequired,
                            emailRequired: !!site?.customerFields?.emailRequired,
                        },

                        slider: {
                            images: Array.isArray(site?.slider?.images) ? site.slider.images.map((x: any) => safeStr(x)).filter(Boolean) : [],
                            intervalMs: Number.isFinite(Number(site?.slider?.intervalMs)) ? Number(site.slider.intervalMs) : 3500,
                            fadeMs: Number.isFinite(Number(site?.slider?.fadeMs)) ? Number(site.slider.fadeMs) : 450,
                        },

                        terms: {
                            title: safeStr(site?.terms?.title) || "Termos e condições",
                            text: safeStr(site?.terms?.text) || "",
                        },

                        socials: {
                            instagram: safeStr(site?.socials?.instagram),
                            tiktok: safeStr(site?.socials?.tiktok),
                        },

                        location: { address, mapsUrl },

                        notifications: {
                            ownerEmail: safeStr(site?.notifications?.ownerEmail),
                            ownerWhatsapp: safeStr(site?.notifications?.ownerWhatsapp),
                            confirmationMessage: safeStr(site?.notifications?.confirmationMessage),
                        },

                        textBlock: {
                            title: textTitle,
                            text: textText,
                        },

                        salon:
                            site?.salon && typeof site.salon === "object"
                                ? {
                                    enabled: site.salon.enabled !== false,
                                    intervalMin: Number.isFinite(Number(site.salon.intervalMin)) ? Number(site.salon.intervalMin) : 15,
                                    useTimeline: site.salon.useTimeline !== false,
                                    gapBetweenBookingsMin: Number.isFinite(Number(site.salon.gapBetweenBookingsMin))
                                        ? Number(site.salon.gapBetweenBookingsMin)
                                        : 15,
                                    maxServicesPerBooking: Number.isFinite(Number(site.salon.maxServicesPerBooking))
                                        ? Number(site.salon.maxServicesPerBooking)
                                        : 2,
                                }
                                : { enabled: false },

                        festiveSpace:
                            site?.festiveSpace && typeof site.festiveSpace === "object"
                                ? {
                                    enabled: site.festiveSpace.enabled === true,
                                    title: safeStr(site.festiveSpace.title) || "Espaço Festivo",
                                    description: safeStr(site.festiveSpace.description),
                                    hero: {
                                        eyebrow:
                                            site.festiveSpace?.hero?.eyebrow && typeof site.festiveSpace.hero.eyebrow === "object"
                                                ? {
                                                    text: safeStr(site.festiveSpace.hero.eyebrow?.text) || "seleção premium",
                                                    color: safeStr(site.festiveSpace.hero.eyebrow?.color) || "#ffffff",
                                                    align: ["left", "center", "right"].includes(site.festiveSpace.hero.eyebrow?.align)
                                                        ? site.festiveSpace.hero.eyebrow.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.festiveSpace.hero.eyebrow?.fontSize))
                                                        ? Number(site.festiveSpace.hero.eyebrow.fontSize)
                                                        : 14,
                                                }
                                                : {
                                                    text: safeStr(site.festiveSpace?.hero?.eyebrow) || "seleção premium",
                                                    color: "#ffffff",
                                                    align: "left",
                                                    fontSize: 14,
                                                },

                                        headline:
                                            site.festiveSpace?.hero?.headline && typeof site.festiveSpace.hero.headline === "object"
                                                ? {
                                                    text: safeStr(site.festiveSpace.hero.headline?.text),
                                                    color: safeStr(site.festiveSpace.hero.headline?.color) || "#ffffff",
                                                    align: ["left", "center", "right"].includes(site.festiveSpace.hero.headline?.align)
                                                        ? site.festiveSpace.hero.headline.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.festiveSpace.hero.headline?.fontSize))
                                                        ? Number(site.festiveSpace.hero.headline.fontSize)
                                                        : 42,
                                                }
                                                : {
                                                    text: safeStr(site.festiveSpace?.hero?.headline),
                                                    color: "#ffffff",
                                                    align: "left",
                                                    fontSize: 42,
                                                },

                                        subheadline:
                                            site.festiveSpace?.hero?.subheadline && typeof site.festiveSpace.hero.subheadline === "object"
                                                ? {
                                                    text: safeStr(site.festiveSpace.hero.subheadline?.text),
                                                    color: safeStr(site.festiveSpace.hero.subheadline?.color) || "#E5E7EB",
                                                    align: ["left", "center", "right"].includes(site.festiveSpace.hero.subheadline?.align)
                                                        ? site.festiveSpace.hero.subheadline.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.festiveSpace.hero.subheadline?.fontSize))
                                                        ? Number(site.festiveSpace.hero.subheadline.fontSize)
                                                        : 16,
                                                }
                                                : {
                                                    text: safeStr(site.festiveSpace?.hero?.subheadline),
                                                    color: "#E5E7EB",
                                                    align: "left",
                                                    fontSize: 16,
                                                },

                                        heroImageUrl: safeStr(site.festiveSpace?.hero?.heroImageUrl),
                                    },

                                    gallery: {
                                        images: Array.isArray(site.festiveSpace?.gallery?.images) ? site.festiveSpace.gallery.images : [],
                                    },

                                    pricing: {
                                        basePricePerNight: Number.isFinite(Number(site.festiveSpace?.pricing?.basePricePerNight))
                                            ? Number(site.festiveSpace.pricing.basePricePerNight)
                                            : 0,
                                        checkInFrom: safeStr(site.festiveSpace?.pricing?.checkInFrom) || "14:00",
                                        checkOutUntil: safeStr(site.festiveSpace?.pricing?.checkOutUntil) || "12:00",
                                        discounts: Array.isArray(site.festiveSpace?.pricing?.discounts)
                                            ? site.festiveSpace.pricing.discounts
                                            : [],
                                    },

                                    amenities: Array.isArray(site.festiveSpace?.amenities) ? site.festiveSpace.amenities : [],

                                    location: {
                                        address: safeStr(site.festiveSpace?.location?.address),
                                        mapsUrl: safeStr(site.festiveSpace?.location?.mapsUrl),
                                        imageUrl: site.festiveSpace?.location?.imageUrl ?? "",
                                    },
                                }
                                : { enabled: false },

                        accommodations:
                            site?.accommodations && typeof site.accommodations === "object"
                                ? {
                                    enabled: site.accommodations.enabled === true,
                                    title: safeStr(site.accommodations.title) || "Acomodações",
                                    hero: {
                                        eyebrow:
                                            site.accommodations?.hero?.eyebrow && typeof site.accommodations.hero.eyebrow === "object"
                                                ? {
                                                    text: safeStr(site.accommodations.hero.eyebrow?.text) || "hospedagem premium",
                                                    color: safeStr(site.accommodations.hero.eyebrow?.color) || "#ffffff",
                                                    align: ["left", "center", "right"].includes(site.accommodations.hero.eyebrow?.align)
                                                        ? site.accommodations.hero.eyebrow.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.accommodations.hero.eyebrow?.fontSize))
                                                        ? Number(site.accommodations.hero.eyebrow.fontSize)
                                                        : 14,
                                                }
                                                : {
                                                    text: safeStr(site.accommodations?.hero?.eyebrow) || "hospedagem premium",
                                                    color: "#ffffff",
                                                    align: "left",
                                                    fontSize: 14,
                                                },

                                        headline:
                                            site.accommodations?.hero?.headline && typeof site.accommodations.hero.headline === "object"
                                                ? {
                                                    text: safeStr(site.accommodations.hero.headline?.text),
                                                    color: safeStr(site.accommodations.hero.headline?.color) || "#ffffff",
                                                    align: ["left", "center", "right"].includes(site.accommodations.hero.headline?.align)
                                                        ? site.accommodations.hero.headline.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.accommodations.hero.headline?.fontSize))
                                                        ? Number(site.accommodations.hero.headline.fontSize)
                                                        : 42,
                                                }
                                                : {
                                                    text: safeStr(site.accommodations?.hero?.headline),
                                                    color: "#ffffff",
                                                    align: "left",
                                                    fontSize: 42,
                                                },

                                        subheadline:
                                            site.accommodations?.hero?.subheadline && typeof site.accommodations.hero.subheadline === "object"
                                                ? {
                                                    text: safeStr(site.accommodations.hero.subheadline?.text),
                                                    color: safeStr(site.accommodations.hero.subheadline?.color) || "#E5E7EB",
                                                    align: ["left", "center", "right"].includes(site.accommodations.hero.subheadline?.align)
                                                        ? site.accommodations.hero.subheadline.align
                                                        : "left",
                                                    fontSize: Number.isFinite(Number(site.accommodations.hero.subheadline?.fontSize))
                                                        ? Number(site.accommodations.hero.subheadline.fontSize)
                                                        : 16,
                                                }
                                                : {
                                                    text: safeStr(site.accommodations?.hero?.subheadline),
                                                    color: "#E5E7EB",
                                                    align: "left",
                                                    fontSize: 16,
                                                },

                                        heroImageUrl: safeStr(site.accommodations?.hero?.heroImageUrl),
                                    },

                                    units: Array.isArray(site.accommodations.units)
                                        ? site.accommodations.units.map((u: any) => ({
                                            id: safeStr(u?.id),
                                            name: safeStr(u?.name) || "Unidade",
                                            active: u?.active === false ? false : true,
                                            description: safeStr(u?.description),
                                            gallery: {
                                                images: Array.isArray(u?.gallery?.images) ? u.gallery.images : [],
                                            },
                                            pricing: {
                                                basePricePerNight: Number.isFinite(Number(u?.pricing?.basePricePerNight))
                                                    ? Number(u.pricing.basePricePerNight)
                                                    : 0,
                                                checkInFrom: safeStr(u?.pricing?.checkInFrom) || "14:00",
                                                checkOutUntil: safeStr(u?.pricing?.checkOutUntil) || "12:00",
                                                discounts: Array.isArray(u?.pricing?.discounts) ? u.pricing.discounts : [],
                                            },
                                            amenities: Array.isArray(u?.amenities) ? u.amenities : [],
                                        }))
                                        : [],

                                    location: {
                                        address: safeStr(site.accommodations?.location?.address),
                                        mapsUrl: safeStr(site.accommodations?.location?.mapsUrl),
                                        imageUrl: site.accommodations?.location?.imageUrl ?? "",
                                    },
                                }
                                : { enabled: false },

                        calendar: {
                            intervalMinutes: Number.isFinite(Number(site?.calendar?.intervalMinutes)) ? Number(site.calendar.intervalMinutes) : 60,
                            morningStart: safeStr(site?.calendar?.morningStart) || "09:00",
                            morningEnd: safeStr(site?.calendar?.morningEnd) || "12:00",
                            afternoonStart: safeStr(site?.calendar?.afternoonStart) || "13:00",
                            afternoonEnd: safeStr(site?.calendar?.afternoonEnd) || "18:00",
                            leadMinutes: Number.isFinite(Number(site?.calendar?.leadMinutes)) ? Number(site.calendar.leadMinutes) : 10,
                            gapMinutes: Number.isFinite(Number(site?.calendar?.gapMinutes)) ? Number(site.calendar.gapMinutes) : 15,
                        },
                    } as any;

                    if (alive) setTenant(merged);
                    return;
                }
            } catch {
                // fallback
            }

            const saved = loadTenantConfig(slug);
            if (saved && alive) {
                setTenant(saved as any);
                return;
            }

            if (alive) setTenant(getTenantBySlug(slug) as any);
        }

        load();

        return () => {
            alive = false;
        };
    }, [slug, schema.segmento]);

    const pages = useMemo(() => tenant?.bookingFlow.pages ?? [], [tenant]);
    const totalSteps = pages.length || 3;
    const current = pages[step];

    async function fetchStayAvailability(args: {
        type: "festiveSpace" | "accommodations";
        checkInISO?: string;
        checkOutISO?: string;
    }) {
        try {
            setStayAvailabilityLoading(true);

            const qs = new URLSearchParams({
                tenant: slug,
                type: args.type,
            });

            if (args.checkInISO) qs.set("checkIn", args.checkInISO);
            if (args.checkOutISO) qs.set("checkOut", args.checkOutISO);

            const res = await fetch(`/api/public/booking/availability-stay?${qs.toString()}`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setStayAvailability(null);
                return;
            }

            setStayAvailability(data);
        } catch {
            setStayAvailability(null);
        } finally {
            setStayAvailabilityLoading(false);
        }
    }

    useEffect(() => {
        if (!stayType) {
            setStayAvailability(null);
            return;
        }

        if (stayType === "festiveSpace") {
            fetchStayAvailability({
                type: "festiveSpace",
                checkInISO: stayCheckInISO || undefined,
                checkOutISO: stayCheckOutISO || undefined,
            });
            return;
        }

        if (stayType === "accommodations") {
            fetchStayAvailability({
                type: "accommodations",
                checkInISO: stayCheckInISO || undefined,
                checkOutISO: stayCheckOutISO || undefined,
            });
        }
    }, [slug, stayType, stayCheckInISO, stayCheckOutISO]);

    function isWidgetEnabled(w: Widget, t: TenantConfigWithBrand | null) {
        if (!t) return true;
        if (w === "salao_beleza") return t?.salon?.enabled === true;
        if (w === "espaco_festivo") return t?.festiveSpace?.enabled === true;
        if (w === "acomodacoes") return t?.accommodations?.enabled === true;
        return true;
    }

    const currentWidgets = useMemo(() => {
        const arr = Array.isArray(current?.widgets) ? (current.widgets as Widget[]) : [];
        let filtered = arr.filter((w) => isWidgetEnabled(w, tenant));

        if (isBarbeariaOdonto && subActive) {
            filtered = filtered.filter((w) => w !== "pagamento");
        }

        return filtered;
    }, [current, tenant, isBarbeariaOdonto, subActive]);

    const allWidgetsEnabled = useMemo(() => {
        const arr = pages.flatMap((p: any) => (Array.isArray(p?.widgets) ? p.widgets : [])) as Widget[];
        const base = arr.length
            ? arr
            : (["profissional_com_foto", "servico_com_valor", "calendario", "dados_pessoais", "termo"] as Widget[]);
        return base.filter((w) => isWidgetEnabled(w, tenant));
    }, [pages, tenant]);

    useEffect(() => {
        if (lastStepRef.current !== step) {
            setTransitionKey((k) => k + 1);
            lastStepRef.current = step;
            setMissingWidget(null);
            setMissingMessage("");
            setTermsOpen(false);
        }
    }, [step]);

    useEffect(() => {
        if (!tenant?.slider?.images?.length) return;

        const ms = Number(tenant.slider.intervalMs) > 500 ? Number(tenant.slider.intervalMs) : 3500;
        const t = window.setInterval(() => {
            setSliderIdx((i) => (i + 1) % tenant.slider!.images.length);
        }, ms);

        return () => window.clearInterval(t);
    }, [tenant?.slider?.images?.length, tenant?.slider?.intervalMs]);

    const primary = tenant?.brand?.primaryColor ?? tenant?.themeColors?.primary ?? tenant?.theme?.primary ?? "#22c55e";
    const textColor = tenant?.themeColors?.text ?? "#E5E7EB";
    const titleColor = tenant?.themeColors?.title ?? "#FFFFFF";
    const choicePay = tenant?.themeColors?.choicePay ?? primary;

    const outsideTitleColor = tenant?.themeColors?.outsideTitle ?? titleColor;
    const outsideTextColor = tenant?.themeColors?.outsideText ?? textColor;

    const heroOverlayBadgeTextColor = tenant?.themeColors?.heroOverlayBadgeText ?? "#FFFFFF";
    const continueButtonBg = tenant?.themeColors?.continueButtonBg ?? primary;
    const continueButtonText = tenant?.themeColors?.continueButtonText ?? "#111111";
    const continueButtonBorder = tenant?.themeColors?.continueButtonBorder ?? "#FFFFFF";
    const continueButtonDisabledBg = tenant?.themeColors?.continueButtonDisabledBg ?? "#4B5563";
    const continueButtonDisabledText = tenant?.themeColors?.continueButtonDisabledText ?? "#D1D5DB";

    const calendarPopupBg = tenant?.themeColors?.calendar?.popupBg ?? "#090B0C";
    const calendarHeaderText = tenant?.themeColors?.calendar?.headerText ?? "#FFFFFF";
    const calendarDayText = tenant?.themeColors?.calendar?.dayText ?? "#FFFFFF";
    const calendarOutsideMonthText = tenant?.themeColors?.calendar?.outsideMonthText ?? "#6B7280";
    const calendarBlockedDayText = tenant?.themeColors?.calendar?.blockedDayText ?? "#374151";
    const calendarSelectedDayBg = tenant?.themeColors?.calendar?.selectedDayBg ?? primary;
    const calendarSelectedDayText = tenant?.themeColors?.calendar?.selectedDayText ?? "#07110b";
    const calendarSelectedDayBorder = tenant?.themeColors?.calendar?.selectedDayBorder ?? primary;
    const calendarNavButtonBg = tenant?.themeColors?.calendar?.navButtonBg ?? "#111827";
    const calendarNavButtonText = tenant?.themeColors?.calendar?.navButtonText ?? "#FFFFFF";
    const secondaryBg = tenant?.themeColors?.secondary || "rgba(255,255,255,0.06)";
    const calNumber = tenant?.themeColors?.calendar?.number ?? "#E5E7EB";
    const calSelected = tenant?.themeColors?.calendar?.selected ?? primary;

    const services = tenant?.services ?? [];
    const staff = (tenant?.staff ?? []).filter((p) => p.active !== false);

    const customerFields: CustomerFields = tenant?.customerFields ?? { cpfRequired: false, emailRequired: false };
    const slider = tenant?.slider ?? { images: [], intervalMs: 3500, fadeMs: 450 };
    const terms = tenant?.terms ?? { title: "Termos e condições", text: "" };
    const socials = tenant?.socials ?? { instagram: "", tiktok: "" };
    const location = tenant?.location ?? { address: "", mapsUrl: "" };
    const textBlock = tenant?.textBlock ?? { title: "Informações", text: "" };

    const festiveHero = tenant?.festiveSpace?.hero ?? {};
    const accommodationsHero = tenant?.accommodations?.hero ?? {};
    const activeTopHero =
        tenant?.festiveSpace?.enabled === true
            ? festiveHero
            : tenant?.accommodations?.enabled === true
                ? accommodationsHero
                : {};

    const topHeroImage = safeStr((activeTopHero as any)?.heroImageUrl) || "";
    const topHeroEyebrow = safeStr((activeTopHero as any)?.eyebrow?.text) || "Reserva premium";
    const topHeroHeadline = safeStr((activeTopHero as any)?.headline?.text) || cleanTenantName(tenant?.nome) || "Seu booking";
    const topHeroSubheadline =
        safeStr((activeTopHero as any)?.subheadline?.text) || "Escolha datas, detalhes e finalize com uma experiência leve e elegante.";

    const calCfg = tenant?.calendar ?? {};
    const intervalMinutes = Number.isFinite(Number(calCfg.intervalMinutes)) ? Number(calCfg.intervalMinutes) : 60;
    const leadMinutes = Number.isFinite(Number(calCfg.leadMinutes)) ? Number(calCfg.leadMinutes) : 10;
    const gapMinutes = Number.isFinite(Number((calCfg as any).gapMinutes)) ? Number((calCfg as any).gapMinutes) : 15;

    if (!tenant) {
        return (
            <div style={pageShell}>
                <div style={box}>
                    <h1 style={{ margin: 0, color: "#FFFFFF" }}>Carregando…</h1>
                    <p style={{ opacity: 0.8, color: "#E5E7EB" }}>Buscando configuração para: {slug}</p>
                </div>
            </div>
        );
    }

    if (!current) {
        return (
            <div style={pageShell}>
                <div style={box}>
                    <h1 style={{ margin: 0, color: "#FFFFFF" }}>Configuração incompleta</h1>
                    <p style={{ opacity: 0.8, color: "#E5E7EB" }}>Esse cliente não tem páginas configuradas no builder.</p>
                </div>
            </div>
        );
    }

    const progress = Math.round(((step + 1) / totalSteps) * 100);
    const isLastStep = step === totalSteps - 1;

    function next() {
        if (step < totalSteps - 1) setStep(step + 1);
    }

    function back() {
        if (step > 0) setStep(step - 1);
    }

    function nudgeIfMissing(widgets: Widget[]) {
        const miss = getFirstMissing(widgets, {
            selectedStaff,
            selectedService,
            selectedServices,
            selectedDateTime,
            stayType,
            stayCheckInISO,
            stayCheckOutISO,
            stayUnitId,
            customer,
            acceptedTerms,
            customerFields,
        } as any);

        if (!miss) {
            setMissingWidget(null);
            setMissingMessage("");
            return true;
        }

        setMissingWidget(miss.widget);
        setMissingMessage(miss.message);
        setShakeNonce((n) => n + 1);
        return false;
    }

    function nudgeIfMissingAll() {
        const ok = nudgeIfMissing(allWidgetsEnabled);
        if (!ok) {
            const miss = getFirstMissing(allWidgetsEnabled, {
                selectedStaff,
                selectedService,
                selectedServices,
                selectedDateTime,
                stayType,
                stayCheckInISO,
                stayCheckOutISO,
                stayUnitId,
                customer,
                acceptedTerms,
                customerFields,
            } as any);

            if (miss) {
                const idx = pages.findIndex((p: any) => Array.isArray(p?.widgets) && p.widgets.includes(miss.widget as any));
                if (idx >= 0 && idx !== step) setStep(idx);
            }
            return false;
        }
        return true;
    }

    const salonEnabled = tenant?.salon?.enabled !== false;
    const stayNights = nightsBetween(stayCheckInISO, stayCheckOutISO);

    const selectedUnit =
        stayType === "accommodations"
            ? (tenant?.accommodations?.units ?? []).find((u: any) => String(u?.id) === String(stayUnitId)) ?? null
            : null;

    const stayBase =
        stayType === "festiveSpace"
            ? Number(tenant?.festiveSpace?.pricing?.basePricePerNight ?? 0)
            : stayType === "accommodations"
                ? Number(selectedUnit?.pricing?.basePricePerNight ?? 0)
                : 0;

    const stayDiscounts =
        stayType === "festiveSpace"
            ? tenant?.festiveSpace?.pricing?.discounts ?? []
            : stayType === "accommodations"
                ? selectedUnit?.pricing?.discounts ?? []
                : [];

    const stayPriceCalc = calcStayPriceWithDiscount({
        basePricePerNight: stayBase,
        nights: stayNights,
        discounts: stayDiscounts,
    });

    const stayTotal = stayPriceCalc.finalTotal;
    const isStayPick =
        !!stayType && stayNights > 0 && (stayType === "festiveSpace" || (stayType === "accommodations" && !!stayUnitId));

    const stayLabel = isStayPick
        ? stayType === "festiveSpace"
            ? tenant?.festiveSpace?.title || "Espaço Festivo"
            : `${tenant?.accommodations?.title || "Acomodações"}${selectedUnit?.name ? ` - ${selectedUnit.name}` : ""}`
        : "";

    function getSelectedServiceObj() {
        if (!selectedService) return null;
        return services.find((s) => s.name === selectedService) ?? null;
    }

    function getSelectedServicesObjs() {
        return (selectedServices || []).map((name) => services.find((s) => s.name === name)).filter(Boolean) as ServiceItem[];
    }

    const selectedServicesObjs = getSelectedServicesObjs();
    const multiTotal = selectedServicesObjs.reduce((acc, s) => acc + Number(s.price || 0), 0);
    const singleObj = getSelectedServiceObj();
    const isSalonPick = salonEnabled && selectedServicesObjs.length > 0;

    const serviceLabel = isSalonPick ? selectedServicesObjs.map((s) => s.name).join(" + ").slice(0, 80) : selectedService ?? "Serviço";
    const serviceAmount = isSalonPick ? Number(multiTotal || 0) : singleObj ? toAmountNumberFromPrice(singleObj.price) : 0;

    const amountNumber = isStayPick ? stayTotal : serviceAmount;
    const totalLabel = amountNumber > 0 ? toMoneyLabel(amountNumber) : null;

    const description = isStayPick
        ? `${stayLabel} - ${stayNights} noite(s)${stayPriceCalc.discountPercent > 0 ? ` com ${stayPriceCalc.discountPercent}% off` : ""}`
        : `Agendamento - ${serviceLabel}`;

    const summaryItems = [
        allWidgetsEnabled.includes("profissional_com_foto") && selectedStaff ? { label: "Profissional", value: selectedStaff } : null,
        (allWidgetsEnabled.includes("servico_com_valor") || allWidgetsEnabled.includes("salao_beleza")) &&
            (selectedService || selectedServices.length)
            ? {
                label: "Serviço",
                value: selectedService ?? (selectedServices.length ? selectedServices.join(" + ") : "—"),
            }
            : null,
        allWidgetsEnabled.includes("calendario") && selectedDateTime ? { label: "Horário", value: selectedDateTime } : null,
        allWidgetsEnabled.includes("espaco_festivo") && stayType === "festiveSpace" && stayCheckInISO && stayCheckOutISO
            ? { label: "Estadia", value: `${stayCheckInISO} até ${stayCheckOutISO}` }
            : null,
        allWidgetsEnabled.includes("acomodacoes") && stayType === "accommodations" && stayCheckInISO && stayCheckOutISO
            ? { label: "Hospedagem", value: `${selectedUnit?.name || "Unidade"} • ${stayCheckInISO} até ${stayCheckOutISO}` }
            : null,
        isStayPick && stayPriceCalc.discountPercent > 0
            ? {
                label: "Desconto",
                value: `${stayPriceCalc.discountPercent}% (- ${toMoneyLabel(stayPriceCalc.discountAmount)})`,
            }
            : null,
    ].filter(Boolean) as { label: string; value: string }[];

    async function criarAgendamento(paymentDraftId?: string, opts?: { paymentMode?: "MP" | "SUBSCRIPTION"; subscriptionCpf?: string }) {
        const ok = nudgeIfMissingAll();
        if (!ok) return;

        const { dateISO, time } = parseSelectedDateTime(selectedDateTime);

        const res = await fetch("/api/public/booking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                tenantSlug: slug,
                staffName: selectedStaff,
                serviceName: serviceLabel,
                dateISO,
                time,
                customerName: customer.nome,
                customerPhone: customer.telefone,
                customerCpf: customer.cpf,
                customerEmail: customer.email,
                paymentDraftId: paymentDraftId ?? paidDraftId ?? undefined,
                paymentId: paidPaymentId ?? undefined,
                paymentMode: opts?.paymentMode ?? "MP",
                subscriptionCpf: opts?.subscriptionCpf,
                stay: stayType
                    ? {
                        type: stayType,
                        checkInISO: stayCheckInISO,
                        checkOutISO: stayCheckOutISO,
                        nights: nightsBetween(stayCheckInISO, stayCheckOutISO),
                        unitId: stayType === "accommodations" ? stayUnitId : null,
                    }
                    : undefined,
            }),
        });

        const data = await res.json();

        if (!res.ok) {
            if (data?.error === "SLOT_TAKEN") {
                alert("Esse horário já foi reservado. Escolha outro. ⛔");
                return;
            }
            alert(data?.error || "Não foi possível concluir. Verifique os dados.");
            return;
        }

        const booking = data?.booking;
        const bookingId = booking?.id;

        if (!bookingId) {
            alert("Agendamento criado, mas não consegui gerar o código. Tente novamente.");
            return;
        }

        saveBookedSlot(slug, toStaffKey(selectedStaff), { dateISO, time });
        localStorage.setItem(`timeflow:lastBooking:${slug}:${bookingId}`, JSON.stringify(booking));
        router.push(`/t/${slug}/booking/sucesso?id=${bookingId}`);
    }

    async function finalizar() {
        const ok = nudgeIfMissing(currentWidgets);
        if (!ok) return;

        const originalWidgets = Array.isArray(current?.widgets) ? (current.widgets as Widget[]) : [];
        const hasPagamentoOriginally = originalWidgets.includes("pagamento");

        if (hasPagamentoOriginally) {
            if (!subActive) {
                next();
                return;
            }

            await criarAgendamento(undefined, {
                paymentMode: "SUBSCRIPTION",
                subscriptionCpf: subCpf || customer.cpf,
            });
            return;
        }

        await criarAgendamento(
            undefined,
            subActive ? { paymentMode: "SUBSCRIPTION", subscriptionCpf: subCpf || customer.cpf } : { paymentMode: "MP" }
        );
    }

    const canContinue = canGoNext(currentWidgets as any, {
        selectedStaff,
        selectedService,
        selectedServices,
        selectedDateTime,
        stayType,
        stayCheckInISO,
        stayCheckOutISO,
        stayUnitId,
        customer,
        acceptedTerms,
        customerFields,
    } as any);

    function onContinue() {
        const ok = nudgeIfMissing(currentWidgets);
        if (!ok) return;
        next();
    }

    const bgUrl = tenant?.brand?.bgUrl ?? null;
    const logoUrl = tenant?.brand?.logoUrl ?? null;
    const logoSize = Number(tenant?.brand?.logoSize ?? 80);

    /* =========================
    BASE REGISTRY
    ========================= */

    const baseRegistry: WidgetRegistry = {
        dados_pessoais: function DadosPessoaisWidget({ primary, titleColor, textColor, state, premium, highlight, shakeKey }) {
            return (
                <WidgetCard
                    title="Seus dados"
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    <div style={{ display: "grid", gap: 10 }}>
                        <Input
                            label="Nome completo"
                            value={state.customer.nome}
                            onChange={(v) => state.setCustomer({ ...state.customer, nome: v })}
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />
                        <Input
                            label="Telefone"
                            value={state.customer.telefone}
                            onChange={(v) => state.setCustomer({ ...state.customer, telefone: v })}
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />
                        <Input
                            label={`CPF${premium.customerFields.cpfRequired ? " (obrigatório)" : " (opcional)"}`}
                            value={state.customer.cpf}
                            onChange={(v) => state.setCustomer({ ...state.customer, cpf: v })}
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />
                        <Input
                            label={`Email${premium.customerFields.emailRequired ? " (obrigatório)" : " (opcional)"}`}
                            value={state.customer.email}
                            onChange={(v) => state.setCustomer({ ...state.customer, email: v })}
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />
                        <div style={{ fontSize: 12, opacity: 0.82, color: textColor }}>
                            Seus dados são usados só para confirmar o agendamento e enviar mensagens.
                        </div>
                    </div>
                </WidgetCard>
            );
        },

        slider_imagens: function SliderWidget({ primary, titleColor, textColor, premium, highlight, shakeKey }) {
            const fadeMs = Number(premium.slider.fadeMs) > 50 ? Number(premium.slider.fadeMs) : 450;

            return (
                <WidgetCard
                    title="Galeria"
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    {premium.slider.images.length === 0 ? (
                        <div style={{ opacity: 0.85, fontSize: 13, color: textColor }}>Nenhuma imagem configurada.</div>
                    ) : (
                        <div style={{ display: "grid", gap: 10 }}>
                            <div
                                style={{
                                    borderRadius: 16,
                                    border: "1px solid rgba(255,255,255,0.12)",
                                    background: "rgba(0,0,0,0.12)",
                                    overflow: "hidden",
                                    height: 220,
                                    position: "relative",
                                }}
                            >
                                <img
                                    src={premium.slider.images[premium.sliderIdx]}
                                    alt="slide"
                                    style={{
                                        width: "100%",
                                        height: "100%",
                                        objectFit: "cover",
                                        transition: `opacity ${fadeMs}ms ease`,
                                        opacity: 1,
                                    }}
                                />
                            </div>

                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", opacity: 0.9 }}>
                                {premium.slider.images.slice(0, 10).map((img: string, i: number) => (
                                    <div
                                        key={`${img}_${i}`}
                                        style={{
                                            width: 44,
                                            height: 44,
                                            borderRadius: 12,
                                            overflow: "hidden",
                                            border: "1px solid rgba(255,255,255,0.12)",
                                            opacity: i === premium.sliderIdx ? 1 : 0.55,
                                        }}
                                    >
                                        <img src={img} alt="thumb" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </WidgetCard>
            );
        },

        termo: function TermoWidget({ primary, titleColor, textColor, state, premium, highlight, shakeKey }) {
            const preview = premium.terms.text?.slice(0, 140) ?? "";

            return (
                <WidgetCard
                    title={premium.terms.title || "Termos"}
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    <div style={{ display: "grid", gap: 10 }}>
                        <div
                            onClick={() => premium.setTermsOpen(!premium.termsOpen)}
                            role="button"
                            tabIndex={0}
                            style={{
                                borderRadius: 16,
                                border: "1px solid rgba(255,255,255,0.12)",
                                background: "rgba(0,0,0,0.12)",
                                padding: 12,
                                cursor: "pointer",
                            }}
                        >
                            <div style={{ fontWeight: 950, marginBottom: 6, color: titleColor }}>
                                {premium.termsOpen ? "Fechar termos" : "Ler termos"}
                            </div>

                            {!premium.termsOpen ? (
                                <div style={{ opacity: 0.9, fontSize: 13, color: textColor }}>
                                    {preview}
                                    {premium.terms.text?.length > 140 ? "…" : ""}
                                    <span style={{ marginLeft: 10, color: primary, fontWeight: 950 }}>Clique para abrir</span>
                                </div>
                            ) : (
                                <div style={{ whiteSpace: "pre-wrap", opacity: 0.92, fontSize: 13, color: textColor }}>
                                    {premium.terms.text || "Sem termos configurados."}
                                </div>
                            )}
                        </div>

                        <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
                            <input type="checkbox" checked={state.acceptedTerms} onChange={(e) => state.setAcceptedTerms(e.target.checked)} />
                            <span style={{ opacity: 0.92, color: textColor }}>Eu li e aceito os termos.</span>
                        </label>
                    </div>
                </WidgetCard>
            );
        },

        redes_sociais: function RedesSociaisWidget({ primary, titleColor, textColor, premium, highlight, shakeKey }) {
            return (
                <WidgetCard
                    title="Nos siga nas redes sociais"
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    <div style={{ display: "grid", gap: 10 }}>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            {premium.socials.instagram ? (
                                <a href={premium.socials.instagram} target="_blank" rel="noreferrer" style={socialBtn(primary, titleColor)}>
                                    Instagram
                                </a>
                            ) : null}

                            {premium.socials.tiktok ? (
                                <a href={premium.socials.tiktok} target="_blank" rel="noreferrer" style={socialBtn(primary, titleColor)}>
                                    TikTok
                                </a>
                            ) : null}

                            {!premium.socials.instagram && !premium.socials.tiktok ? (
                                <div style={{ opacity: 0.85, fontSize: 13, color: textColor }}>Nenhuma rede configurada.</div>
                            ) : null}
                        </div>
                    </div>
                </WidgetCard>
            );
        },

        localizacao: function LocalizacaoWidget({ primary, titleColor, textColor, premium, highlight, shakeKey }) {
            const address = String(premium?.location?.address ?? "").trim();
            const mapsUrl = String(premium?.location?.mapsUrl ?? "").trim();

            return (
                <WidgetCard
                    title="Localização"
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    <div style={{ ...locationShell, background: "rgba(0,0,0,0.08)" }}>
                        <div style={locationTopRow}>
                            <div style={locationPinWrap(primary)}>
                                <span style={locationPinIcon}>📍</span>
                            </div>

                            <div style={{ minWidth: 0 }}>
                                <div style={{ ...locationEyebrow, color: textColor }}>COMO CHEGAR</div>
                                <div style={{ ...locationTitle, color: titleColor }}>Endereço do estabelecimento</div>
                            </div>
                        </div>

                        {address ? (
                            <div style={{ ...locationAddress, color: textColor }}>{address}</div>
                        ) : (
                            <div style={{ ...locationMuted, color: textColor }}>Endereço não informado.</div>
                        )}

                        <div style={locationFooterRow}>
                            <div style={{ ...locationInfoPill, color: textColor }}>
                                <span style={{ opacity: 0.9 }}>Mapa integrado ao Google</span>
                            </div>

                            {mapsUrl ? (
                                <a href={mapsUrl} target="_blank" rel="noreferrer" style={locationMapsBtn(primary)}>
                                    <span>Abrir no Google Maps</span>
                                    <span style={{ fontSize: 16, lineHeight: 1 }}>→</span>
                                </a>
                            ) : (
                                <div style={locationDisabledBtn}>
                                    <span>Mapa indisponível</span>
                                </div>
                            )}
                        </div>
                    </div>
                </WidgetCard>
            );
        },

        pagamento: function PagamentoWidget({ primary, titleColor, textColor, state, premium, tenantSlug, highlight, shakeKey }) {
            const sub = premium?.subscription;
            const hasSub = !!sub?.active;

            return (
                <WidgetCard
                    title="Pagamento"
                    primary={primary}
                    titleColor={titleColor}
                    background={premium.secondaryBg}
                    highlight={highlight}
                    shakeKey={shakeKey}
                >
                    {hasSub ? (
                        <div style={{ display: "grid", gap: 12 }}>
                            <div
                                style={{
                                    borderRadius: 16,
                                    padding: 12,
                                    border: "1px solid rgba(34,197,94,0.55)",
                                    background: "rgba(34,197,94,0.14)",
                                    color: textColor,
                                }}
                            >
                                <b style={{ color: titleColor }}>Assinatura ativa ✅</b>
                                <div style={{ fontSize: 12, opacity: 0.9, marginTop: 6, color: textColor }}>
                                    Você pode finalizar sem pagar agora. O sistema vai registrar como assinatura.
                                </div>
                            </div>

                            <button
                                onClick={() =>
                                    state.onPaid?.({
                                        paymentMode: "SUBSCRIPTION",
                                        subscriptionCpf: String(sub?.cpf ?? "").trim() || state.customer?.cpf,
                                    })
                                }
                                style={payButton(false, premium.choicePay)}
                            >
                                Finalizar com assinatura
                            </button>
                        </div>
                    ) : (
                        <PaymentMercadoPagoPremium
                            tenantSlug={tenantSlug}
                            totalLabel={state.totalLabel}
                            amount={state.amountNumber ?? 0}
                            description={state.description ?? "Agendamento TimeFlow"}
                            customerEmail={state.customer?.email}
                            onPaid={state.onPaid}
                            setPaidDraftId={state.setPaidDraftId}
                            setPaidPaymentId={state.setPaidPaymentId}
                            accent={premium.choicePay}
                            titleColor={titleColor}
                            textColor={textColor}
                        />
                    )}
                </WidgetCard>
            );
        },
    };

    const mergedRegistry: WidgetRegistry = {
        ...(widgetRegistry || {}),
        ...baseRegistry,
    };

    const festiveBlockedRanges =
        stayAvailability?.type === "festiveSpace" && Array.isArray(stayAvailability.blockedRanges)
            ? stayAvailability.blockedRanges
            : [];

    const accommodationAvailableUnitIds =
        stayAvailability?.type === "accommodations" && Array.isArray(stayAvailability.availableUnitIds)
            ? stayAvailability.availableUnitIds
            : [];

    const accommodationBlockedUnitIds =
        stayAvailability?.type === "accommodations" && Array.isArray(stayAvailability.blockedUnitIds)
            ? stayAvailability.blockedUnitIds
            : [];

    const widgetCommonProps = {
        primary,
        titleColor,
        textColor,
        stayAvailability,
        stayAvailabilityLoading,
        tenantSlug: slug,
        premium: {
            staff,
            services,
            customerFields,
            slider,
            sliderIdx,
            terms,
            termsOpen,
            setTermsOpen,
            socials,
            location,
            textBlock,
            secondaryBg,

            stayAvailability,
            stayAvailabilityLoading,
            festiveBlockedRanges,
            accommodationAvailableUnitIds,
            accommodationBlockedUnitIds,

            continueButtonBg,
            continueButtonText,
            continueButtonBorder,
            continueButtonDisabledBg,
            continueButtonDisabledText,

            widgetOverlayBadgeText: tenant?.themeColors?.widgetOverlayBadgeText ?? titleColor,
            widgetOverlayTitle: tenant?.themeColors?.widgetOverlayTitle ?? titleColor,
            widgetOverlaySubtitle: tenant?.themeColors?.widgetOverlaySubtitle ?? textColor,
            widgetOverlayArrowBg: tenant?.themeColors?.widgetOverlayArrowBg ?? "rgba(0,0,0,0.30)",
            widgetOverlayArrowText: tenant?.themeColors?.widgetOverlayArrowText ?? titleColor,
            subscription: isBarbeariaOdonto ? subscription : undefined,
            calendarTheme: {
                popupBg: tenant?.themeColors?.calendar?.popupBg ?? "#111111",
                headerText: tenant?.themeColors?.calendar?.headerText ?? titleColor,
                dayText: tenant?.themeColors?.calendar?.dayText ?? titleColor,
                outsideMonthText: tenant?.themeColors?.calendar?.outsideMonthText ?? "#6B7280",
                blockedDayText: tenant?.themeColors?.calendar?.blockedDayText ?? "#9e9e9e",
                selectedDayBg: tenant?.themeColors?.calendar?.selectedDayBg ?? calSelected,
                selectedDayText: tenant?.themeColors?.calendar?.selectedDayText ?? "#08110c",
                selectedDayBorder: tenant?.themeColors?.calendar?.selectedDayBorder ?? calSelected,
                navButtonBg: tenant?.themeColors?.calendar?.navButtonBg ?? "#282828",
                navButtonText: tenant?.themeColors?.calendar?.navButtonText ?? titleColor,
            },
            calendar: {
                intervalMinutes,
                leadMinutes,
                gapMinutes,
                morningStart: safeStr((tenant?.calendar as any)?.morningStart) || "09:00",
                morningEnd: safeStr((tenant?.calendar as any)?.morningEnd) || "12:00",
                afternoonStart: safeStr((tenant?.calendar as any)?.afternoonStart) || "13:00",
                afternoonEnd: safeStr((tenant?.calendar as any)?.afternoonEnd) || "18:00",
                calNumber,
                calSelected,
                popupBg: calendarPopupBg,
                headerText: calendarHeaderText,
                dayText: calendarDayText,
                outsideMonthText: calendarOutsideMonthText,
                blockedDayText: calendarBlockedDayText,
                selectedDayBg: calendarSelectedDayBg,
                selectedDayText: calendarSelectedDayText,
                selectedDayBorder: calendarSelectedDayBorder,
                navButtonBg: calendarNavButtonBg,
                navButtonText: calendarNavButtonText,
            },
            choicePay,
            salon: tenant?.salon,
            festiveSpace: tenant?.festiveSpace,
            accommodations: tenant?.accommodations,
            stayDefaults: {
                festiveCheckInFrom: safeStr(tenant?.festiveSpace?.pricing?.checkInFrom) || "14:00",
                festiveCheckOutUntil: safeStr(tenant?.festiveSpace?.pricing?.checkOutUntil) || "12:00",
            },
        },
        state: {
            tenant,
            selectedStaff,
            setSelectedStaff: (v: string) => {
                setSelectedStaff(v);
                setMissingWidget(null);
                setMissingMessage("");
                setSelectedDateTime(null);
            },
            selectedService,
            setSelectedService: (v: string) => {
                setSelectedService(v);
                setSelectedServices([]);
                setMissingWidget(null);
                setMissingMessage("");
            },
            selectedServices,
            setSelectedServices: (arr: string[]) => {
                setSelectedServices(arr);
                setMissingWidget(null);
                setMissingMessage("");
            },
            selectedDateTime,
            setSelectedDateTime: (v: string) => {
                setSelectedDateTime(v);
                setMissingWidget(null);
                setMissingMessage("");
            },
            stayType,
            setStayType: (v: "festiveSpace" | "accommodations" | "") => {
                setStayType(v);
                setMissingWidget(null);
                setMissingMessage("");
                setStayUnitId("");
                setStayCheckInISO("");
                setStayCheckOutISO("");
            },
            stayCheckInISO,
            setStayCheckInISO: (v: string) => {
                setStayCheckInISO(v);
                setMissingWidget(null);
                setMissingMessage("");
                if (v && !stayCheckOutISO) setStayCheckOutISO(addDaysISO(v, 1));
            },
            stayCheckOutISO,
            setStayCheckOutISO: (v: string) => {
                setStayCheckOutISO(v);
                setMissingWidget(null);
                setMissingMessage("");
            },
            stayUnitId,
            setStayUnitId: (v: string) => {
                setStayUnitId(v);
                setMissingWidget(null);
                setMissingMessage("");
            },
            customer,
            setCustomer: (v: any) => {
                setCustomer(v);
                setMissingWidget(null);
                setMissingMessage("");
            },
            acceptedTerms,
            setAcceptedTerms: (v: boolean) => {
                setAcceptedTerms(v);
                setMissingWidget(null);
                setMissingMessage("");
            },
            totalLabel,
            amountNumber,
            description,

            onPaid: (opts?: PaymentOpts) => criarAgendamento(opts?.paymentDraftId, opts),
            setPaidDraftId,
            setPaidPaymentId,

            goNextStep: onContinue,
            goPrevStep: back,
            goToStep: (nextStep: number) => {
                if (nextStep >= 0 && nextStep < totalSteps) setStep(nextStep);
            },
            currentStep: step,
            totalSteps,
            isLastStep,
        },
    };

    function WidgetRenderer({ w }: { w: Widget }) {
        if (!isWidgetEnabled(w, tenant)) return null;

        const Comp = mergedRegistry[w];
        if (!Comp) return null;

        return (
            <Comp
                {...widgetCommonProps}
                w={w}
                highlight={missingWidget === w}
                shakeKey={missingWidget === w ? shakeNonce : 0}
            />
        );
    }

    const currentStepLabel = current.title || `Etapa ${step + 1}`;


    return (
        <div
            style={{
                minHeight: "100vh",
                padding: 16,
                background: bgUrl
                    ? `linear-gradient(180deg, rgba(0,0,0,0.14), rgba(0,0,0,0.26)), url(${bgUrl}) center / cover no-repeat`
                    : "linear-gradient(180deg, #060809 0%, #0B1012 100%)",
            }}
        >


            <div style={{ position: "relative", zIndex: 10, display: "grid", gap: 14, paddingBottom: 32 }}>
                <div style={heroMinimalShell}>
                    <div style={heroMinimalInfo}>
                        <div style={heroMiniTopRow}>
                            {logoUrl ? (
                                <div style={heroMiniLogoWrap}>
                                    <img
                                        src={logoUrl}
                                        alt="Logo"
                                        style={{
                                            width: Math.max(42, Math.min(logoSize || 80, 74)),
                                            height: "auto",
                                            display: "block",
                                            objectFit: "contain",
                                        }}
                                    />
                                </div>
                            ) : null}

                            <div style={heroMiniBadge(primary, heroOverlayBadgeTextColor)}>
                                <span style={heroTopBadgeDot(primary)} />
                                {topHeroEyebrow}
                            </div>
                        </div>

                        <div style={{ display: "grid", gap: 6 }}>
                            <h1 style={{ margin: 0, color: titleColor, fontSize: 28, lineHeight: 1.02, fontWeight: 1000 }}>
                                {topHeroHeadline}
                            </h1>

                            <p style={{ margin: 0, color: textColor, fontSize: 14, lineHeight: 1.55, opacity: 0.88, maxWidth: 620 }}>
                                {topHeroSubheadline}
                            </p>
                        </div>

                        <div style={heroMiniMetaRow}>
                            <div style={heroMiniMetaPill}>
                                <span style={{ opacity: 0.62 }}>Etapa</span>
                                <b>{step + 1}/{totalSteps}</b>
                            </div>

                            <div style={heroMiniMetaPill}>
                                <span style={{ opacity: 0.62 }}>Agora</span>
                                <b>{currentStepLabel}</b>
                            </div>
                        </div>
                    </div>

                    {topHeroImage ? (
                        <div style={heroPreviewThumb}>
                            <img src={topHeroImage} alt="hero" style={heroPreviewThumbImg} />
                        </div>
                    ) : null}
                </div>

                {missingMessage ? (
                    <div style={hintBox}>
                        <div style={{ fontWeight: 900 }}>Antes de continuar 👇</div>
                        <div style={{ marginTop: 6, opacity: 0.9 }}>{missingMessage}</div>
                    </div>
                ) : null}

                <div key={transitionKey} className="tf-step" style={box}>
                    {schema.segmento !== "casa-festas" ? (
                        <div style={{ display: "grid", gap: 4, marginBottom: 12, padding: "0 2px" }}>
                            <div style={{ fontSize: 13, opacity: 0.7, color: outsideTextColor }}>Etapa {step + 1}</div>
                            <h2 style={{ margin: 0, color: outsideTitleColor }}>{current.title}</h2>
                        </div>
                    ) : null}

                    {isLastStep ? (
                        <div style={checkoutSummaryCard}>
                            <div style={checkoutSummaryTop}>
                                <div>
                                    <div style={footerEyebrow}>ETAPA FINAL</div>
                                    <div style={footerStepTitle}>{currentStepLabel}</div>
                                </div>

                                <div style={{ textAlign: "right" }}>
                                    <div style={footerEyebrow}>PROGRESSO</div>
                                    <div style={footerStepTitle}>{progress}%</div>
                                </div>
                            </div>

                            <div style={heroProgressTrack}>
                                <div style={{ ...heroProgressFill(primary), width: `${progress}%` }} />
                            </div>

                            <div style={checkoutSummaryGrid}>
                                <div>
                                    <div style={footerEyebrow}>RESUMO</div>

                                    <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
                                        {summaryItems.length > 0 ? (
                                            summaryItems.map((item) => (
                                                <div key={`${item.label}-${item.value}`} style={summaryRow}>
                                                    <span style={summaryLabel}>{item.label}</span>
                                                    <span style={summaryValue}>{item.value}</span>
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{ ...summaryLabel, opacity: 0.5 }}>
                                                Nada selecionado ainda
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div style={{ textAlign: "right" }}>
                                    <div style={footerEyebrow}>TOTAL</div>
                                    <div style={footerTotal}>{totalLabel ?? "—"}</div>
                                </div>
                            </div>
                        </div>
                    ) : null}

                    <div style={{ display: "grid", gap: schema.segmento === "casa-festas" ? 16 : 12 }}>
                        {currentWidgets.map((w, i) => (
                            <WidgetRenderer key={`${String(w)}-${i}`} w={w as any} />
                        ))}
                    </div>
                </div>

                <div style={{ fontSize: 12, opacity: 0.65, color: outsideTextColor }}>
                    PIX/Checkout são gerados no Mercado Pago e o sistema confirma automaticamente consultando o status.
                </div>



                <style>{`
.tf-step { animation: tfFadeSlide .22s ease-out both; }
@keyframes tfFadeSlide {
from { opacity: 0; transform: translateY(10px); }
to { opacity: 1; transform: translateY(0); }
}

.tf-shake { animation: tfShake .28s ease-in-out both; }
@keyframes tfShake {
0% { transform: translateX(0); }
25% { transform: translateX(-6px); }
50% { transform: translateX(6px); }
75% { transform: translateX(-4px); }
100% { transform: translateX(0); }
}

@media (max-width: 920px) {
.tf-hero-min {
grid-template-columns: 1fr !important;
}
}

@media (max-width: 760px) {
.tf-footer-main {
grid-template-columns: 1fr !important;
}
}
`}</style>
            </div>
        </div>
    );
}

/* =========================
Helpers
========================= */

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}



function cleanTenantName(name: string | null | undefined) {
    return String(name ?? "")
        .replace(/^cliente[-\s_]*/i, "")
        .replace(/^cliente\s+/i, "")
        .trim();
}

function clampColor(v: any, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function parsePriceBR(v: any): number {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    const s = String(v ?? "").trim();
    if (!s) return 0;

    const cleaned = s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
}

function toMoneyLabel(price: any): string {
    const n = Number(price);
    if (!Number.isFinite(n)) return "R$ —";
    return `R$ ${n.toFixed(0)}`;
}

function toAmountNumberFromPrice(price: any): number {
    const n = Number(price);
    return Number.isFinite(n) ? n : 0;
}

function toStaffKey(name: string | null) {
    const s = String(name ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
    return s || null;
}

function parseSelectedDateTime(v: string | null): { dateISO: string; time: string } {
    if (!v) return { dateISO: toISODate(new Date()), time: "00:00" };
    const m = v.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
    if (m) return { dateISO: m[1], time: m[2] };
    return { dateISO: toISODate(new Date()), time: "00:00" };
}

function toISODate(d: Date) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function addDaysISO(iso: string, days: number) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    const y = Number(m[1]);
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    const d = new Date(y, mm - 1, dd, 12, 0, 0);
    d.setDate(d.getDate() + (Number(days) || 0));
    return toISODate(d);
}

function rangesOverlap(
    checkInA: string,
    checkOutA: string,
    checkInB: string,
    checkOutB: string
) {
    const aStart = isoToDate(checkInA);
    const aEnd = isoToDate(checkOutA);
    const bStart = isoToDate(checkInB);
    const bEnd = isoToDate(checkOutB);

    if (!aStart || !aEnd || !bStart || !bEnd) return false;

    return aStart < bEnd && bStart < aEnd;
}

function dateFallsInsideRange(dateISO: string, range: StayRange) {
    const date = isoToDate(dateISO);
    const start = isoToDate(range.checkInISO);
    const end = isoToDate(range.checkOutISO);

    if (!date || !start || !end) return false;

    return date >= start && date < end;
}

function nightsBetween(checkInISO: string, checkOutISO: string) {
    const a = isoToDate(checkInISO);
    const b = isoToDate(checkOutISO);
    if (!a || !b) return 0;
    const diff = b.getTime() - a.getTime();
    const n = Math.round(diff / 86400000);
    return Math.max(0, n);
}

function normalizeDiscounts(list: any[]): { nights: number; percent: number }[] {
    if (!Array.isArray(list)) return [];

    return list
        .map((item) => ({
            nights: Number(item?.nights ?? 0),
            percent: Number(item?.percent ?? 0),
        }))
        .filter((item) => Number.isFinite(item.nights) && item.nights > 0 && Number.isFinite(item.percent) && item.percent > 0)
        .sort((a, b) => b.nights - a.nights);
}

function getBestStayDiscount(nights: number, discounts: any[]): { nights: number; percent: number } | null {
    if (!nights || nights <= 0) return null;
    const normalized = normalizeDiscounts(discounts);
    return normalized.find((d) => nights >= d.nights) ?? null;
}

function calcStayPriceWithDiscount(args: { basePricePerNight: number; nights: number; discounts: any[] }) {
    const basePricePerNight = Number(args.basePricePerNight ?? 0);
    const nights = Number(args.nights ?? 0);
    const gross = basePricePerNight > 0 && nights > 0 ? basePricePerNight * nights : 0;

    const bestDiscount = getBestStayDiscount(nights, args.discounts);
    const discountPercent = Number(bestDiscount?.percent ?? 0);
    const discountAmount = gross > 0 && discountPercent > 0 ? gross * (discountPercent / 100) : 0;
    const finalTotal = Math.max(0, gross - discountAmount);

    return {
        gross,
        discountPercent,
        discountAmount,
        finalTotal,
        appliedRule: bestDiscount,
    };
}

function isoToDate(iso: string) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    if (!Number.isFinite(y) || !Number.isFinite(mm) || !Number.isFinite(dd)) return null;
    return new Date(y, mm - 1, dd, 12, 0, 0);
}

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
        return arr.filter((x) => typeof x?.dateISO === "string" && typeof x?.time === "string");
    } catch {
        return [];
    }
}

function saveBookedSlot(tenantSlug: string, staffKey: string | null, slot: Slot) {
    if (typeof window === "undefined") return;
    const existing = loadBookedSlots(tenantSlug, staffKey);
    const already = existing.some((s) => s.dateISO === slot.dateISO && s.time === slot.time);
    if (already) return;
    existing.push(slot);
    localStorage.setItem(bookedKey(tenantSlug, staffKey), JSON.stringify(existing));
}

/* ----------- Validation ----------- */

function canGoNext(widgets: Widget[], s: any) {
    if (widgets.includes("profissional_com_foto") && !s.selectedStaff) return false;

    if (widgets.includes("servico_com_valor")) {
        const hasSingle = !!s.selectedService;
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        if (!hasSingle && !hasMulti) return false;
    }

    if (widgets.includes("salao_beleza")) {
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        const hasSingle = !!s.selectedService;
        if (!hasMulti && !hasSingle) return false;
    }

    if (widgets.includes("calendario") && !s.selectedDateTime) return false;

    if (widgets.includes("espaco_festivo")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        if (!(s.stayType === "festiveSpace" && nights > 0)) return false;
    }

    if (widgets.includes("acomodacoes")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        const hasUnit = !!s.stayUnitId;
        if (!(s.stayType === "accommodations" && hasUnit && nights > 0)) return false;
    }

    if (widgets.includes("dados_pessoais")) {
        if (!s.customer.nome || !s.customer.telefone) return false;
        if (s.customerFields.cpfRequired && !s.customer.cpf) return false;
        if (s.customerFields.emailRequired && !s.customer.email) return false;
    }

    if (widgets.includes("termo") && !s.acceptedTerms) return false;
    return true;
}

function getFirstMissing(widgets: Widget[], s: any): { widget: Widget; message: string } | null {
    if (widgets.includes("profissional_com_foto") && !s.selectedStaff) {
        return { widget: "profissional_com_foto", message: "Escolha um profissional para continuar." };
    }

    if (widgets.includes("servico_com_valor")) {
        const hasSingle = !!s.selectedService;
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        if (!hasSingle && !hasMulti) return { widget: "servico_com_valor", message: "Escolha um serviço para continuar." };
    }

    if (widgets.includes("salao_beleza")) {
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        const hasSingle = !!s.selectedService;
        if (!hasMulti && !hasSingle) {
            return { widget: "salao_beleza", message: "Selecione ao menos 1 serviço do salão para continuar." };
        }
    }

    if (widgets.includes("calendario") && !s.selectedDateTime) {
        return { widget: "calendario", message: "Selecione um dia e um horário disponível para continuar." };
    }

    if (widgets.includes("espaco_festivo")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        if (!(s.stayType === "festiveSpace" && nights > 0)) {
            return { widget: "espaco_festivo", message: "Escolha check-in e check-out (mínimo 1 noite) para continuar." };
        }
    }

    if (widgets.includes("acomodacoes")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        if (!(s.stayType === "accommodations" && s.stayUnitId && nights > 0)) {
            return { widget: "acomodacoes", message: "Escolha uma unidade + check-in/check-out para continuar." };
        }
    }

    if (widgets.includes("dados_pessoais")) {
        if (!s.customer.nome) return { widget: "dados_pessoais", message: "Preencha seu nome completo." };
        if (!s.customer.telefone) return { widget: "dados_pessoais", message: "Preencha seu telefone." };
        if (s.customerFields.cpfRequired && !s.customer.cpf) {
            return { widget: "dados_pessoais", message: "CPF é obrigatório. Preencha para continuar." };
        }
        if (s.customerFields.emailRequired && !s.customer.email) {
            return { widget: "dados_pessoais", message: "E-mail é obrigatório. Preencha para continuar." };
        }
    }

    if (widgets.includes("termo") && !s.acceptedTerms) {
        return { widget: "termo", message: "Aceite os termos para continuar." };
    }

    return null;
}

/* =========================
Widgets base
========================= */

function WidgetCard({
    title,
    primary,
    children,
    highlight,
    shakeKey,
    titleColor = primary,
    background = "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.16) 100%)",
}: {
    title: string;
    primary: string;
    children: React.ReactNode;
    highlight: boolean;
    shakeKey: number;
    titleColor?: string;
    background?: string;
}) {
    return (
        <div
            key={shakeKey}
            className={highlight ? "tf-shake" : ""}
            style={{
                borderRadius: 16,
                border: highlight ? "1px solid rgba(248, 113, 113, 0.9)" : "1px solid rgba(255,255,255,0.12)",
                boxShadow: highlight ? "0 0 0 3px rgba(248,113,113,0.18)" : "none",
                padding: 12,
                background,
            }}
        >
            <div style={{ fontWeight: 950, color: titleColor, marginBottom: 8 }}>{title}</div>

            {children}

            {highlight ? (
                <div style={{ marginTop: 10, fontSize: 12, color: "rgba(248,113,113,0.95)", fontWeight: 950 }}>
                    Falta preencher aqui 👆
                </div>
            ) : null}
        </div>
    );
}

function Input({
    label,
    value,
    onChange,
    textColor = "#E5E7EB",
    titleColor = "#FFFFFF",
    background = "rgba(0,0,0,0.22)",
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    textColor?: string;
    titleColor?: string;
    background?: string;
}) {
    return (
        <label style={{ display: "grid", gap: 6 }}>
            <span style={{ fontSize: 13, opacity: 0.85, color: textColor }}>{label}</span>
            <input
                value={value}
                onChange={(e) => onChange(e.target.value)}
                style={{
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.12)",
                    background,
                    color: titleColor,
                    outline: "none",
                }}
            />
        </label>
    );
}

/* =========================
Pagamento Mercado Pago
========================= */

type PayUiStatus = "idle" | "creating" | "waiting" | "approved" | "rejected" | "cancelled" | "error";

function PaymentMercadoPagoPremium({
    tenantSlug,
    totalLabel,
    amount,
    description,
    customerEmail,
    onPaid,
    setPaidDraftId,
    setPaidPaymentId,
    accent,
    titleColor,
    textColor,
}: {
    tenantSlug: string;
    totalLabel: string | null;
    amount: number;
    description: string;
    customerEmail?: string;
    onPaid: (opts?: PaymentOpts) => Promise<void> | void;
    setPaidDraftId: (v: string) => void;
    setPaidPaymentId: (v: string | number | null) => void;
    accent: string;
    titleColor: string;
    textColor: string;
}) {
    const [method, setMethod] = useState<"pix" | "card" | null>(null);
    const [ui, setUi] = useState<PayUiStatus>("idle");
    const [errorMsg, setErrorMsg] = useState("");

    const [pixCopyPaste, setPixCopyPaste] = useState("");
    const [pixBase64, setPixBase64] = useState("");

    const [draftId, setDraftId] = useState<string | null>(null);
    const [mpStatus, setMpStatus] = useState<string | null>(null);
    const pollingRef = useRef<number | null>(null);
    const approvedOnceRef = useRef(false);

    function createDraftId() {
        return `tf_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    }

    function stopPolling() {
        if (pollingRef.current) {
            window.clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
    }

    async function finishBookingSafely(currentDraftId?: string) {
        try {
            await onPaid?.({ paymentMode: "MP", paymentDraftId: currentDraftId });
        } catch (e: any) {
            setUi("error");
            setErrorMsg(e?.message ?? "Pagamento aprovado, mas falhou ao finalizar o agendamento.");
        }
    }

    async function checkStatusOnce(currentDraftId: string) {
        try {
            const res = await fetch(
                `/api/payments/status?tenant=${encodeURIComponent(tenantSlug)}&draftId=${encodeURIComponent(currentDraftId)}`,
                { cache: "no-store" }
            );
            const data = await res.json();

            if (!res.ok) {
                setUi("error");
                setErrorMsg(data?.error ?? "Falha ao consultar status.");
                stopPolling();
                return;
            }

            const st = String(data?.status ?? "pending").toLowerCase();
            setMpStatus(st);

            if (st === "approved") {
                setUi("approved");
                stopPolling();

                setPaidDraftId(currentDraftId);
                setPaidPaymentId(data?.paymentId ?? null);

                if (!approvedOnceRef.current) {
                    approvedOnceRef.current = true;
                    await finishBookingSafely(currentDraftId);
                }
                return;
            }

            if (st === "rejected") {
                setUi("rejected");
                stopPolling();
                return;
            }

            if (st === "cancelled") {
                setUi("cancelled");
                stopPolling();
                return;
            }

            setUi("waiting");
        } catch {
            setUi("waiting");
        }
    }

    function startPolling(currentDraftId: string) {
        stopPolling();
        pollingRef.current = window.setInterval(() => {
            checkStatusOnce(currentDraftId);
        }, 2500);
    }

    useEffect(() => {
        return () => stopPolling();
    }, []);

    function resetPaymentUi() {
        stopPolling();
        approvedOnceRef.current = false;
        setUi("idle");
        setErrorMsg("");
        setPixBase64("");
        setPixCopyPaste("");
        setDraftId(null);
        setMpStatus(null);
    }

    async function criarPagamento() {
        if (!method) return;

        setErrorMsg("");
        setUi("creating");

        const newDraftId = createDraftId();
        setDraftId(newDraftId);
        setMpStatus(null);

        try {
            const res = await fetch("/api/payments/create", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tenantSlug,
                    draftId: newDraftId,
                    method,
                    amount,
                    description,
                    customerEmail,
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setUi("error");
                setErrorMsg(data?.error ?? "Não foi possível criar o pagamento.");
                return;
            }

            if (data?.type === "pix") {
                setPixCopyPaste(data.qr_code || "");
                setPixBase64(data.qr_code_base64 || "");
                setUi("waiting");
                startPolling(newDraftId);
                return;
            }

            if (data?.type === "card" && data?.init_point) {
                window.open(data.init_point, "_blank", "noopener,noreferrer");
                setUi("waiting");
                startPolling(newDraftId);
                return;
            }

            setUi("error");
            setErrorMsg("Resposta inválida do Mercado Pago.");
        } catch {
            setUi("error");
            setErrorMsg("Erro de rede ao criar pagamento.");
        }
    }

    async function copiarPix() {
        if (!pixCopyPaste) return;
        try {
            await navigator.clipboard.writeText(pixCopyPaste);
            alert("PIX copiado ✅");
        } catch {
            alert("Não consegui copiar. Selecione e copie manualmente.");
        }
    }

    async function verificarAgora() {
        if (!draftId) return;
        await checkStatusOnce(draftId);
    }

    const canPay = Boolean(method) && amount > 0 && ui !== "creating" && ui !== "approved";

    const statusLabel = (() => {
        if (ui === "idle") return "Aguardando método";
        if (ui === "creating") return "Gerando pagamento…";
        if (ui === "waiting") return mpStatus ? `Status: ${mpStatus}` : "Aguardando pagamento…";
        if (ui === "approved") return "Pagamento aprovado ✅";
        if (ui === "rejected") return "Pagamento recusado ❌";
        if (ui === "cancelled") return "Pagamento cancelado ⚠️";
        if (ui === "error") return "Erro";
        return "";
    })();

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={premiumPanel}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                    <div style={{ fontWeight: 950, fontSize: 13, opacity: 0.8, color: textColor }}>TOTAL</div>
                    <div style={{ fontWeight: 980, fontSize: 20, color: titleColor }}>{totalLabel ?? "—"}</div>
                </div>

                <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75, color: textColor }}>
                    {description || "Pagamento do agendamento"}
                </div>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                    onClick={() => {
                        resetPaymentUi();
                        setMethod("pix");
                    }}
                    style={paymentChoice(method === "pix", accent, titleColor)}
                >
                    PIX
                </button>
                <button
                    onClick={() => {
                        resetPaymentUi();
                        setMethod("card");
                    }}
                    style={paymentChoice(method === "card", accent, titleColor)}
                >
                    Cartão
                </button>
            </div>

            {method === "pix" ? (
                <div style={pixBoxPremium(accent)}>
                    <div style={{ fontWeight: 950, color: titleColor }}>PIX</div>
                    <div style={{ fontSize: 13, opacity: 0.78, marginTop: 6, color: textColor }}>
                        Clique em “Gerar pagamento”. Vai aparecer o QR Code e o código copia e cola.
                    </div>

                    {pixBase64 ? (
                        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                            <img
                                src={`data:image/png;base64,${pixBase64}`}
                                alt="QR Code PIX"
                                style={{ width: 220, height: 220, borderRadius: 14, border: "1px solid rgba(255,255,255,0.12)" }}
                            />

                            <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 950, color: textColor }}>Copia e cola</div>
                            <div style={pixKey(textColor)}>{pixCopyPaste || "—"}</div>

                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <button onClick={copiarPix} style={miniPayBtn(titleColor)}>
                                    Copiar PIX
                                </button>
                                <button onClick={verificarAgora} style={miniPayBtn(titleColor)} disabled={!draftId}>
                                    Verificar agora
                                </button>
                                <button onClick={resetPaymentUi} style={miniPayBtn(titleColor)}>
                                    Gerar novamente
                                </button>
                            </div>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {method === "card" ? (
                <div style={cardHintBoxPremium}>
                    <div style={{ fontWeight: 950, color: titleColor }}>Cartão</div>
                    <div style={{ fontSize: 13, opacity: 0.78, marginTop: 6, color: textColor }}>
                        Clique em “Gerar pagamento” para abrir o checkout do Mercado Pago em outra aba. Depois volte aqui que confirma sozinho.
                    </div>

                    <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button onClick={verificarAgora} style={miniPayBtn(titleColor)} disabled={!draftId}>
                            Verificar agora
                        </button>
                        <button onClick={resetPaymentUi} style={miniPayBtn(titleColor)}>
                            Gerar novamente
                        </button>
                    </div>
                </div>
            ) : null}

            {errorMsg ? <div style={{ fontSize: 13, color: "rgba(248,113,113,0.95)", fontWeight: 950 }}>{errorMsg}</div> : null}

            <div style={statusPill(ui)}>
                <b style={{ marginRight: 8 }}>Status:</b> {statusLabel}
                {draftId ? <span style={{ marginLeft: 10, opacity: 0.75, fontSize: 12 }}>(ref: {draftId})</span> : null}
            </div>

            <button onClick={criarPagamento} disabled={!canPay} style={payButton(!canPay, accent)}>
                {ui === "creating" ? "Gerando..." : ui === "waiting" ? "Pagamento gerado ✅" : ui === "approved" ? "Pago ✅" : "Gerar pagamento"}
            </button>

            <div style={{ fontSize: 12, opacity: 0.65, color: textColor }}>
                O sistema verifica automaticamente com o Mercado Pago e finaliza o agendamento quando aprovar.
            </div>
        </div>
    );
}

function statusPill(ui: PayUiStatus): React.CSSProperties {
    const base: React.CSSProperties = {
        borderRadius: 14,
        padding: "10px 12px",
        border: "1px solid rgba(255,255,255,0.12)",
        background: "rgba(0,0,0,0.25)",
        fontSize: 13,
    };

    if (ui === "approved") return { ...base, border: "1px solid rgba(34,197,94,0.55)", background: "rgba(34,197,94,0.12)" };
    if (ui === "rejected" || ui === "error") return { ...base, border: "1px solid rgba(248,113,113,0.55)", background: "rgba(248,113,113,0.10)" };
    if (ui === "cancelled") return { ...base, border: "1px solid rgba(250,204,21,0.45)", background: "rgba(250,204,21,0.10)" };
    if (ui === "creating" || ui === "waiting") return { ...base, border: "1px solid rgba(59,130,246,0.45)", background: "rgba(59,130,246,0.10)" };
    return base;
}

/* =========================
Styles
========================= */

const pageShell: React.CSSProperties = {
    minHeight: "100vh",
    padding: 16,
    background: "linear-gradient(180deg, #060809 0%, #0B1012 100%)",
};

const checkoutSummaryCard: React.CSSProperties = {
    display: "grid",
    gap: 12,
    marginBottom: 14,
    padding: 16,
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.14) 100%)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const checkoutSummaryTop: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
    flexWrap: "wrap",
};

const checkoutSummaryGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) auto",
    gap: 16,
    alignItems: "start",
};

const heroMinimalShell: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) 160px",
    gap: 14,
    alignItems: "stretch",
    borderRadius: 24,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.015) 100%)",
    backdropFilter: "blur(10px)",
    padding: 14,
    boxShadow: "0 18px 46px rgba(0,0,0,0.12)",
    overflow: "hidden",
};

const heroMinimalInfo: React.CSSProperties = {
    display: "grid",
    gap: 12,
    minWidth: 0,
};

const heroMiniTopRow: React.CSSProperties = {
    display: "flex",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
};

const heroMiniLogoWrap: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 58,
    minHeight: 58,
    padding: 8,
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.24)",
    backdropFilter: "blur(10px)",
};

function heroMiniBadge(primary: string, textColor: string): React.CSSProperties {
    return {
        display: "inline-flex",
        width: "fit-content",
        alignItems: "center",
        gap: 10,
        minHeight: 34,
        padding: "0 12px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.18)",
        color: textColor,
        fontWeight: 900,
        fontSize: 12,
        boxShadow: `0 10px 24px ${primary}18`,
        backdropFilter: "blur(10px)",
    };
}

const heroPreviewThumb: React.CSSProperties = {
    minHeight: 140,
    borderRadius: 18,
    overflow: "hidden",
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
};

const heroPreviewThumbImg: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
};

const heroMiniMetaRow: React.CSSProperties = {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
};

const heroMiniMetaPill: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 34,
    padding: "0 12px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    fontSize: 12,
    fontWeight: 800,
};

function heroTopBadgeDot(primary: string): React.CSSProperties {
    return {
        width: 8,
        height: 8,
        borderRadius: 999,
        background: primary,
        boxShadow: `0 0 0 6px ${primary}22`,
        flexShrink: 0,
    };
}

const heroProgressTrack: React.CSSProperties = {
    height: 10,
    borderRadius: 999,
    overflow: "hidden",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.08)",
    boxShadow: "inset 0 2px 10px rgba(0,0,0,0.18)",
};

function heroProgressFill(primary: string): React.CSSProperties {
    return {
        height: "100%",
        borderRadius: 999,
        background: `linear-gradient(90deg, ${primary} 0%, rgba(255,255,255,0.96) 180%)`,
        boxShadow: `0 0 24px ${primary}44`,
        transition: "width .25s ease",
    };
}

const box: React.CSSProperties = {
    borderRadius: 26,
    background: "transparent",
    padding: 0,
    border: "none",
    backdropFilter: "none",
};

const locationShell: React.CSSProperties = {
    display: "grid",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 100%)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05), 0 16px 40px rgba(0,0,0,0.18)",
};

const locationTopRow: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 12,
};

function locationPinWrap(primary: string): React.CSSProperties {
    return {
        width: 52,
        height: 52,
        borderRadius: 18,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        border: "1px solid rgba(255,255,255,0.12)",
        background: `linear-gradient(180deg, ${primary}22 0%, rgba(255,255,255,0.04) 100%)`,
        boxShadow: "0 10px 24px rgba(0,0,0,0.20), inset 0 0 0 1px rgba(255,255,255,0.03)",
    };
}

const locationPinIcon: React.CSSProperties = {
    fontSize: 22,
    lineHeight: 1,
};

const locationEyebrow: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1,
    opacity: 0.6,
};

const locationTitle: React.CSSProperties = {
    fontSize: 16,
    fontWeight: 950,
    lineHeight: 1.1,
};

const locationAddress: React.CSSProperties = {
    fontSize: 18,
    lineHeight: 1.35,
    fontWeight: 500,
    letterSpacing: -0.2,
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
};

const locationMuted: React.CSSProperties = {
    fontSize: 14,
    opacity: 0.78,
};

const locationFooterRow: React.CSSProperties = {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
};

const locationInfoPill: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 42,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
    fontSize: 12,
    fontWeight: 800,
    color: "rgba(255,255,255,0.78)",
};

function locationMapsBtn(primary: string): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 18px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.14)",
        background: `linear-gradient(180deg, ${primary} 0%, ${primary}CC 100%)`,
        color: "#06110b",
        fontWeight: 950,
        textDecoration: "none",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        boxShadow: "0 14px 28px rgba(0,0,0,0.22)",
        whiteSpace: "nowrap",
    };
}

const locationDisabledBtn: React.CSSProperties = {
    minHeight: 48,
    padding: "0 18px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    color: "rgba(255,255,255,0.50)",
    fontWeight: 900,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    whiteSpace: "nowrap",
};

const hintBox: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(248,113,113,0.35)",
    background: "rgba(248,113,113,0.10)",
    padding: 14,
};

function btnGhostCompact(disabled: boolean): React.CSSProperties {
    return {
        padding: "12px 16px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,0.10)",
        background: disabled ? "rgba(255,255,255,0.04)" : "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.12) 100%)",
        color: disabled ? "rgba(255,255,255,0.38)" : "white",
        cursor: disabled ? "not-allowed" : "pointer",
        fontWeight: 950,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
    };
}

function btnPrimaryCompact({
    disabledLike,
    bg,
    text,
    border,
    disabledBg,
    disabledText,
}: {
    disabledLike: boolean;
    bg: string;
    text: string;
    border: string;
    disabledBg: string;
    disabledText: string;
}): React.CSSProperties {
    return {
        background: disabledLike ? disabledBg : bg,
        color: disabledLike ? disabledText : text,
        border: `1px solid ${disabledLike ? disabledBg : border}`,
        padding: "12px 18px",
        borderRadius: 14,
        fontWeight: 1000,
        fontSize: 15,
        cursor: disabledLike ? "not-allowed" : "pointer",
        opacity: disabledLike ? 0.88 : 1,
        boxShadow: disabledLike ? "none" : `0 14px 34px ${bg}30`,
        minWidth: 160,
        transition: "all .18s ease",
    };
}

const stickyWrap: React.CSSProperties = {
    position: "fixed",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    padding: "8px 12px 10px",
    background: "linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0.0))",
    pointerEvents: "none",
};

const stickyCard: React.CSSProperties = {
    maxWidth: 1100,
    margin: "0 auto",
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(8,10,10,0.82)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    padding: "12px 14px",
    boxShadow: "0 12px 34px rgba(0,0,0,0.28)",
    pointerEvents: "auto",
    display: "grid",
    gap: 12,
};

const footerProgressArea: React.CSSProperties = {
    display: "grid",
    gap: 8,
};

const footerProgressTop: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

const footerMainGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(0,1fr) auto",
    gap: 14,
    alignItems: "start",
};

const footerRightCol: React.CSSProperties = {
    display: "grid",
    gap: 8,
    minWidth: 160,
};

const footerActionsRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
};

const footerEyebrow: React.CSSProperties = {
    fontSize: 11,
    opacity: 0.66,
    fontWeight: 900,
    letterSpacing: 0.6,
    color: "#E5E7EB",
};

const footerStepTitle: React.CSSProperties = {
    fontWeight: 1000,
    fontSize: 15,
    marginTop: 2,
    color: "#FFFFFF",
};

const footerTotal: React.CSSProperties = {
    fontWeight: 1000,
    fontSize: 18,
    marginTop: 2,
    color: "#FFFFFF",
};

const footerChipRow: React.CSSProperties = {
    display: "flex",
    gap: 6,
    justifyContent: "flex-end",
    flexWrap: "wrap",
};

const summaryRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

const summaryLabel: React.CSSProperties = {
    opacity: 0.58,
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap",
    color: "#E5E7EB",
};

const summaryValue: React.CSSProperties = {
    fontWeight: 900,
    fontSize: 12,
    textAlign: "right",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: "#FFFFFF",
};

function miniActionBtn(disabled: boolean): React.CSSProperties {
    return {
        padding: "7px 10px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.12)",
        background: disabled ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.04)",
        color: disabled ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.90)",
        cursor: disabled ? "not-allowed" : "pointer",
        fontWeight: 800,
        fontSize: 11,
        lineHeight: 1,
    };
}

function socialBtn(primary: string, textColor: string): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.12)",
        color: textColor,
        fontWeight: 950,
        textDecoration: "none",
        cursor: "pointer",
    };
}

function paymentChoice(active: boolean, accent: string, textColor: string): React.CSSProperties {
    return {
        padding: "10px 16px",
        borderRadius: 14,
        border: active ? `1px solid ${accent}` : "1px solid rgba(255,255,255,0.15)",
        background: active ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.12)",
        color: textColor,
        fontWeight: 950,
        cursor: "pointer",
    };
}

function payButton(disabled: boolean, accent: string): React.CSSProperties {
    return {
        padding: "12px 14px",
        borderRadius: 14,
        border: "none",
        background: disabled ? "rgba(255,255,255,0.15)" : accent,
        color: disabled ? "rgba(255,255,255,0.6)" : "#05210f",
        fontWeight: 980,
        cursor: disabled ? "not-allowed" : "pointer",
    };
}

function miniPayBtn(textColor: string): React.CSSProperties {
    return {
        padding: "10px 12px",
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,0.15)",
        background: "rgba(0,0,0,0.12)",
        color: textColor,
        fontWeight: 950,
        cursor: "pointer",
    };
}

function pixKey(textColor: string): React.CSSProperties {
    return {
        marginTop: 10,
        padding: 10,
        borderRadius: 12,
        background: "rgba(0,0,0,0.12)",
        fontWeight: 900,
        fontSize: 12,
        wordBreak: "break-all",
        border: "1px solid rgba(255,255,255,0.12)",
        color: textColor,
    };
}

const premiumPanel: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.07), rgba(0,0,0,0.20))",
    padding: 12,
};

function pixBoxPremium(accent: string): React.CSSProperties {
    return {
        borderRadius: 16,
        padding: 12,
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.12)",
        boxShadow: "inset 0 0 0 2px rgba(0,0,0,0.10)",
    };
}

const cardHintBoxPremium: React.CSSProperties = {
    borderRadius: 16,
    padding: 12,
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
};
