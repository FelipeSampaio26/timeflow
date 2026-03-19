"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import BookingProductsWidget, { type SelectedBookingProduct } from "./BookingProductsWidget";
import { getTenantBySlug, type TenantConfig, type Widget } from "@/data/demoTenants";
import { loadTenantConfig } from "@/lib/tenantConfig";
import { useRouter } from "next/navigation";
import BookingCheckoutPremium, {
    type CheckoutProductLine,
} from "./BookingCheckoutPremium";

/* =========================
TIPOS
========================= */

type BookingWidget = Widget | "produtos_loja";

type Slot = { dateISO: string; time: string };

type SuccessPayload = {
    booking?: any | null;
    sale?: any | null;
    saleItems?: any[];
};

type BookingPrefilledCustomer = {
    id?: string;
    tenantSlug?: string;
    fullName?: string | null;
    cpf?: string | null;
    email?: string | null;
    phone?: string | null;
    birthDate?: string | null;
    address?: string | null;
};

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
    calendar?: { number?: string; selected?: string };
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

type ServiceItem = {
    id: string;
    name: string;
    price: number;
    description: string;
    durationMinutes?: number;
};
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
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];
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
    units?: AccommodationUnit[];
};

type TextBlockConfig = { title: string; text: string };

type TenantProductsConfig = {
    enabled?: boolean;
};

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
    productsConfig?: TenantProductsConfig;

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



export type WidgetProps = {
    w: BookingWidget;
    primary: string;
    titleColor: string;
    textColor: string;
    state: any;
    premium: any;
    highlight: boolean;
    shakeKey: number;
    tenantSlug: string;
};

export type WidgetRegistry = Partial<Record<BookingWidget, (props: WidgetProps) => React.ReactElement | null>>;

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

type BookingCustomerRecord = {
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

export default function BookingClientBase({
    schema,
    widgetRegistry,
    subscription,
    customerRecord,
    premium,
    buyProductsOnly = false,
    forceCheckoutOnlyProducts = false,
    externalSelectedProducts,
    onExternalSelectedProductsChange,
    selectedUnitId,
    externalSetSelectedProducts,
    onSelectedServicesChange,
}: {
    schema: BookingSchema;
    widgetRegistry: WidgetRegistry;
    subscription?: { active: boolean; remaining: number | null; cpf?: string };
    customerRecord?: BookingCustomerRecord | null;
    premium?: {
        staff?: any[];
        services?: any[];
        subscriptionPlans?: any[];
    };
    selectedUnitId?: string | null;
    buyProductsOnly?: boolean;
    forceCheckoutOnlyProducts?: boolean;
    externalSelectedProducts?: SelectedBookingProduct[];
    onExternalSelectedProductsChange?: React.Dispatch<React.SetStateAction<SelectedBookingProduct[]>>;
    externalSetSelectedProducts?: React.Dispatch<React.SetStateAction<SelectedBookingProduct[]>>;
    onSelectedServicesChange?: (serviceIds: string[]) => void;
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
    const [internalSelectedProducts, setInternalSelectedProducts] = useState<SelectedBookingProduct[]>([]);

    const selectedProducts =
        externalSelectedProducts ?? internalSelectedProducts;

    const setSelectedProducts =
        externalSetSelectedProducts ?? setInternalSelectedProducts;

    const [stayCheckInISO, setStayCheckInISO] = useState<string>("");
    const [stayCheckOutISO, setStayCheckOutISO] = useState<string>("");
    const [stayUnitId, setStayUnitId] = useState<string>("");
    const [stayType, setStayType] = useState<"festiveSpace" | "accommodations" | "">("");

    const [customer, setCustomer] = useState({
        nome: safeStr(customerRecord?.fullName),
        telefone: safeStr(customerRecord?.phone),
        cpf: safeStr(customerRecord?.cpf),
        email: safeStr(customerRecord?.email),
    });

    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [paidDraftId, setPaidDraftId] = useState<string | null>(null);
    const [paidPaymentId, setPaidPaymentId] = useState<string | number | null>(null);

    const [missingWidget, setMissingWidget] = useState<BookingWidget | null>(null);
    const [missingMessage, setMissingMessage] = useState("");
    const [shakeNonce, setShakeNonce] = useState(0);
    const [transitionKey, setTransitionKey] = useState(0);
    const [termsOpen, setTermsOpen] = useState(false);
    const [sliderIdx, setSliderIdx] = useState(0);

    const lastStepRef = useRef(step);

    useEffect(() => {
        if (typeof onSelectedServicesChange !== "function") return;

        const normalizeId = (value: any) => String(value ?? "").trim();

        const premiumServicesList = Array.isArray(premium?.services)
            ? premium.services
            : [];

        let nextIds: string[] = [];

        if (Array.isArray(selectedServices) && selectedServices.length > 0) {
            nextIds = selectedServices
                .map((value) => normalizeId(value))
                .filter(Boolean);
        } else if (selectedService) {
            const rawSelected = normalizeId(selectedService);

            const matchedService = premiumServicesList.find((service: any) => {
                const serviceId = normalizeId(service?.id);
                const serviceName = normalizeId(service?.name);
                return serviceId === rawSelected || serviceName === rawSelected;
            });

            if (matchedService?.id) {
                nextIds = [normalizeId(matchedService.id)];
            }
        }

        const uniqueIds = Array.from(new Set(nextIds)).filter(Boolean);
        onSelectedServicesChange(uniqueIds);
    }, [selectedService, selectedServices, onSelectedServicesChange, premium?.services]);


    useEffect(() => {
        if (!customerRecord) return;

        const nextNome = safeStr(customerRecord.fullName);
        const nextTelefone = safeStr(customerRecord.phone);
        const nextCpf = safeStr(customerRecord.cpf);
        const nextEmail = safeStr(customerRecord.email);

        setCustomer((prev) => ({
            nome: prev.nome || nextNome,
            telefone: prev.telefone || nextTelefone,
            cpf: prev.cpf || nextCpf,
            email: prev.email || nextEmail,
        }));
    }, [customerRecord]);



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
                        secondary: clampColor(themeColorsFromDb?.secondary, "rgba(255,255,255,0.06)"),
                        choicePay: clampColor(themeColorsFromDb?.choicePay, primary),
                        calendar: {
                            number: clampColor(themeColorsFromDb?.calendar?.number, "#E5E7EB"),
                            selected: clampColor(themeColorsFromDb?.calendar?.selected, primary),
                        },
                    };

                    const services: ServiceItem[] = Array.isArray(site?.services)
                        ? site.services
                            .map((s: any) => ({
                                id: safeStr(s?.id),
                                name: safeStr(s?.name) || "Serviço",
                                price: parsePriceBR(s?.price),
                                description: safeStr(s?.description),
                                durationMinutes: Number.isFinite(
                                    Number(
                                        s?.durationMinutes ??
                                        s?.duration ??
                                        s?.durationMin ??
                                        s?.minutes
                                    )
                                )
                                    ? Number(
                                        s?.durationMinutes ??
                                        s?.duration ??
                                        s?.durationMin ??
                                        s?.minutes
                                    )
                                    : undefined,
                            }))
                            .filter((s: ServiceItem) => s.id && s.name)
                        : [];

                    const staff: StaffItem[] = Array.isArray(site?.staff)
                        ? site.staff
                            .map((p: any) => ({
                                id: safeStr(p?.id),
                                name: safeStr(p?.name) || "Profissional",
                                photoUrl: safeStr(p?.photoUrl),
                                active: p?.active === false ? false : true,
                                availability:
                                    p?.availability && typeof p.availability === "object"
                                        ? p.availability
                                        : undefined,
                            }))
                            .filter((p: StaffItem) => p.id && p.name && p.active !== false)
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

                        productsConfig:
                            site?.products && typeof site.products === "object"
                                ? {
                                    enabled: site.products.enabled === true,
                                }
                                : {
                                    enabled: false,
                                },

                        services,
                        staff,
                        themeColors,

                        customerFields: {
                            cpfRequired: !!site?.customerFields?.cpfRequired,
                            emailRequired: !!site?.customerFields?.emailRequired,
                        },

                        slider: {
                            images: Array.isArray(site?.slider?.images)
                                ? site.slider.images.map((x: any) => safeStr(x)).filter(Boolean)
                                : [],
                            intervalMs: Number.isFinite(Number(site?.slider?.intervalMs))
                                ? Number(site.slider.intervalMs)
                                : 3500,
                            fadeMs: Number.isFinite(Number(site?.slider?.fadeMs))
                                ? Number(site.slider.fadeMs)
                                : 450,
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
                                    intervalMin: Number.isFinite(Number(site.salon.intervalMin))
                                        ? Number(site.salon.intervalMin)
                                        : 15,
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
                                    gallery: {
                                        images: Array.isArray(site.festiveSpace?.gallery?.images)
                                            ? site.festiveSpace.gallery.images
                                            : [],
                                    },
                                    pricing: {
                                        basePricePerNight: Number.isFinite(
                                            Number(site.festiveSpace?.pricing?.basePricePerNight)
                                        )
                                            ? Number(site.festiveSpace.pricing.basePricePerNight)
                                            : 0,
                                        checkInFrom:
                                            safeStr(site.festiveSpace?.pricing?.checkInFrom) || "14:00",
                                        checkOutUntil:
                                            safeStr(site.festiveSpace?.pricing?.checkOutUntil) || "12:00",
                                        discounts: Array.isArray(site.festiveSpace?.pricing?.discounts)
                                            ? site.festiveSpace.pricing.discounts
                                            : [],
                                    },
                                    amenities: Array.isArray(site.festiveSpace?.amenities)
                                        ? site.festiveSpace.amenities
                                        : [],
                                }
                                : { enabled: false },

                        accommodations:
                            site?.accommodations && typeof site.accommodations === "object"
                                ? {
                                    enabled: site.accommodations.enabled === true,
                                    title: safeStr(site.accommodations.title) || "Acomodações",
                                    units: Array.isArray(site.accommodations.units)
                                        ? site.accommodations.units.map((u: any) => ({
                                            id: safeStr(u?.id),
                                            name: safeStr(u?.name) || "Unidade",
                                            active: u?.active === false ? false : true,
                                            description: safeStr(u?.description),
                                            gallery: {
                                                images: Array.isArray(u?.gallery?.images)
                                                    ? u.gallery.images
                                                    : [],
                                            },
                                            pricing: {
                                                basePricePerNight: Number.isFinite(
                                                    Number(u?.pricing?.basePricePerNight)
                                                )
                                                    ? Number(u.pricing.basePricePerNight)
                                                    : 0,
                                                checkInFrom:
                                                    safeStr(u?.pricing?.checkInFrom) || "14:00",
                                                checkOutUntil:
                                                    safeStr(u?.pricing?.checkOutUntil) || "12:00",
                                                discounts: Array.isArray(u?.pricing?.discounts)
                                                    ? u.pricing.discounts
                                                    : [],
                                            },
                                            amenities: Array.isArray(u?.amenities) ? u.amenities : [],
                                        }))
                                        : [],
                                }
                                : { enabled: false },

                        calendar: {
                            intervalMinutes: Number.isFinite(Number(site?.calendar?.intervalMinutes))
                                ? Number(site.calendar.intervalMinutes)
                                : Number.isFinite(Number(site?.salon?.intervalMin))
                                    ? Number(site.salon.intervalMin)
                                    : 15,
                            morningStart: safeStr(site?.calendar?.morningStart) || "09:00",
                            morningEnd: safeStr(site?.calendar?.morningEnd) || "12:00",
                            afternoonStart: safeStr(site?.calendar?.afternoonStart) || "13:00",
                            afternoonEnd: safeStr(site?.calendar?.afternoonEnd) || "18:00",
                            leadMinutes: Number.isFinite(Number(site?.calendar?.leadMinutes))
                                ? Number(site.calendar.leadMinutes)
                                : 10,
                            gapMinutes: Number.isFinite(Number(site?.calendar?.gapMinutes))
                                ? Number(site.calendar.gapMinutes)
                                : Number.isFinite(Number(site?.salon?.gapBetweenBookingsMin))
                                    ? Number(site.salon.gapBetweenBookingsMin)
                                    : 15,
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

    const productsCount = useMemo(() => {
        return selectedProducts.reduce(
            (acc, item) => acc + Number(item.quantity || 0),
            0
        );
    }, [selectedProducts]);

    const isProductsOnlyMode =
        forceCheckoutOnlyProducts === true && productsCount > 0;

    const pages = useMemo(() => tenant?.bookingFlow.pages ?? [], [tenant]);
    const totalSteps = pages.length || 3;
    const current = isProductsOnlyMode ? null : pages[step] ?? null;

    function builderHasWidget(widget: BookingWidget) {
        return pages.some(
            (p: any) => Array.isArray(p?.widgets) && p.widgets.includes(widget)
        );
    }

    const builderHasPagamento = useMemo(() => {
        return builderHasWidget("pagamento");
    }, [pages]);

    const builderHasProfissional = useMemo(() => {
        return builderHasWidget("profissional_com_foto");
    }, [pages]);

    const builderHasCalendario = useMemo(() => {
        return builderHasWidget("calendario");
    }, [pages]);

    const builderHasDados = useMemo(() => {
        return (
            builderHasWidget("dados_pessoais") ||
            builderHasWidget("termo")
        );
    }, [pages]);

    function getStaffFromPremiumOrTenant() {
        const premiumStaff = Array.isArray(premium?.staff) ? premium.staff : [];
        const tenantStaff = Array.isArray(tenant?.staff) ? tenant.staff : [];
        const source = premiumStaff.length > 0 ? premiumStaff : tenantStaff;

        return source
            .map((item: any) => ({
                id: safeStr(item?.id),
                name: safeStr(item?.name) || "Profissional",
                photoUrl: safeStr(item?.photoUrl),
                active: item?.active === false ? false : true,
                availability:
                    item?.availability && typeof item.availability === "object"
                        ? item.availability
                        : undefined,
            }))
            .filter((item: StaffItem) => item.id && item.name && item.active !== false);
    }




    function getServicesFromPremiumOrTenant() {
        const premiumServices = Array.isArray(premium?.services) ? premium.services : [];
        const tenantServices = Array.isArray(tenant?.services) ? tenant.services : [];
        const source = premiumServices.length > 0 ? premiumServices : tenantServices;

        return source
            .map((item: any) => ({
                id: safeStr(item?.id),
                name: safeStr(item?.name) || "Serviço",
                price: Number(item?.price ?? 0),
                description: safeStr(item?.description),
                durationMinutes: Number.isFinite(
                    Number(
                        item?.durationMinutes ??
                        item?.duration ??
                        item?.durationMin ??
                        item?.minutes
                    )
                )
                    ? Number(
                        item?.durationMinutes ??
                        item?.duration ??
                        item?.durationMin ??
                        item?.minutes
                    )
                    : undefined,
            }))
            .filter((item: ServiceItem) => item.id && item.name);
    }

    function getSelectedStaffObj() {
        if (!selectedStaff) return null;
        return staff.find((p) => p.id === selectedStaff) ?? null;
    }

    function isWidgetEnabled(w: BookingWidget, t: TenantConfigWithBrand | null) {
        if (!t) return true;
        if (w === "salao_beleza") return t?.salon?.enabled === true;
        if (w === "espaco_festivo") return t?.festiveSpace?.enabled === true;
        if (w === "acomodacoes") return t?.accommodations?.enabled === true;
        return true;
    }



    const currentWidgets = useMemo(() => {
        const arr = Array.isArray(current?.widgets)
            ? (current.widgets as BookingWidget[])
            : [];

        let filtered = arr.filter((w) => isWidgetEnabled(w, tenant));

        filtered = filtered.filter((w) => w !== "produtos_loja");

        if (isBarbeariaOdonto && subActive && builderHasPagamento) {
            filtered = filtered.filter((w) => w !== "pagamento");
        }

        return filtered;
    }, [current, tenant, isBarbeariaOdonto, subActive, builderHasPagamento]);

    const allWidgetsEnabled = useMemo(() => {
        const arr = pages.flatMap((p: any) =>
            Array.isArray(p?.widgets) ? p.widgets : []
        ) as BookingWidget[];

        const base = arr.length
            ? arr
            : ([
                "profissional_com_foto",
                "servico_com_valor",
                "calendario",
                "dados_pessoais",
                "termo",
            ] as BookingWidget[]);

        return base
            .filter((w) => w !== "produtos_loja")
            .filter((w) => isWidgetEnabled(w, tenant));
    }, [pages, tenant]);

    useEffect(() => {
        if (isProductsOnlyMode) {
            setStep(0);
            setMissingWidget(null);
            setMissingMessage("");
        }
    }, [isProductsOnlyMode]);

    useEffect(() => {
        if (lastStepRef.current !== step) {
            setTransitionKey((k) => k + 1);
            lastStepRef.current = step;
            setMissingWidget(null);
            setMissingMessage("");
            setTermsOpen(false);
        }
    }, [step]);

    const primary =
        tenant?.brand?.primaryColor ??
        tenant?.themeColors?.primary ??
        tenant?.theme?.primary ??
        "#22c55e";

    const textColor = tenant?.themeColors?.text ?? "#E5E7EB";
    const titleColor = tenant?.themeColors?.title ?? "#FFFFFF";
    const choicePay = tenant?.themeColors?.choicePay ?? primary;

    const secondaryBg =
        tenant?.themeColors?.secondary ||
        "rgba(255,255,255,0.06)";

    const calNumber = tenant?.themeColors?.calendar?.number ?? "#E5E7EB";
    const calSelected = tenant?.themeColors?.calendar?.selected ?? primary;

    const services = getServicesFromPremiumOrTenant();
    const staff = getStaffFromPremiumOrTenant();

    const customerFields: CustomerFields =
        tenant?.customerFields ?? { cpfRequired: false, emailRequired: false };
    const slider =
        tenant?.slider ?? { images: [], intervalMs: 3500, fadeMs: 450 };
    const terms =
        tenant?.terms ?? { title: "Termos e condições", text: "" };
    const socials = tenant?.socials ?? { instagram: "", tiktok: "" };
    const location = tenant?.location ?? { address: "", mapsUrl: "" };
    const textBlock = tenant?.textBlock ?? { title: "Informações", text: "" };

    const productsEnabled = tenant?.productsConfig?.enabled === true;


    const productsTotal = useMemo(() => {
        return selectedProducts.reduce((acc, item) => {
            const qty = Number(item.quantity || 0);
            const price = Number(item.price || 0);
            return acc + qty * price;
        }, 0);
    }, [selectedProducts]);



    const shouldSkipServiceValidation =
        isProductsOnlyMode && !selectedService && selectedServices.length === 0;

    const shouldSkipScheduleValidation =
        isProductsOnlyMode && !selectedDateTime;

    const shouldSkipStaffValidation =
        isProductsOnlyMode && !selectedStaff;

    const calCfg = tenant?.calendar ?? {};
    const intervalMinutes = Number.isFinite(Number(calCfg.intervalMinutes))
        ? Number(calCfg.intervalMinutes)
        : 60;
    const leadMinutes = Number.isFinite(Number(calCfg.leadMinutes))
        ? Number(calCfg.leadMinutes)
        : 10;
    const gapMinutes = Number.isFinite(Number((calCfg as any).gapMinutes))
        ? Number((calCfg as any).gapMinutes)
        : 15;

    useEffect(() => {
        if (!slider?.images?.length) return;
        const ms = Number(slider.intervalMs) > 500 ? Number(slider.intervalMs) : 3500;
        const t = window.setInterval(
            () => setSliderIdx((i) => (i + 1) % slider.images.length),
            ms
        );
        return () => window.clearInterval(t);
    }, [slider.images?.length, slider.intervalMs]);

    if (!tenant) {
        return (
            <div style={box}>
                <h1 style={{ margin: 0, color: titleColor }}>Carregando…</h1>
                <p style={{ opacity: 0.8, color: textColor }}>
                    Buscando configuração para: {slug}
                </p>
            </div>
        );
    }

    if (!isProductsOnlyMode && !current) {
        return (
            <div style={box}>
                <h1 style={{ margin: 0, color: titleColor }}>Configuração incompleta</h1>
                <p style={{ opacity: 0.8, color: textColor }}>
                    Esse cliente não tem páginas configuradas no builder.
                </p>
            </div>
        );
    }

    const progress = isProductsOnlyMode
        ? 100
        : Math.round(((step + 1) / totalSteps) * 100);

    function next() {
        if (step < totalSteps - 1) setStep(step + 1);
    }

    function back() {
        if (step > 0) setStep(step - 1);
    }

    function nudgeIfMissing(widgets: BookingWidget[]) {
        const miss = getFirstMissing(widgets, {
            selectedStaff,
            selectedService,
            selectedServices,
            selectedDateTime,
            selectedProducts,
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
                selectedProducts,
                stayType,
                stayCheckInISO,
                stayCheckOutISO,
                stayUnitId,
                customer,
                acceptedTerms,
                customerFields,
            } as any);

            if (miss) {
                const idx = pages.findIndex(
                    (p: any) =>
                        Array.isArray(p?.widgets) &&
                        p.widgets.includes(miss.widget as any)
                );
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
            ? (tenant?.accommodations?.units ?? []).find(
                (u: any) => String(u?.id) === String(stayUnitId)
            ) ?? null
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
        !!stayType &&
        stayNights > 0 &&
        (stayType === "festiveSpace" ||
            (stayType === "accommodations" && !!stayUnitId));

    const stayLabel = isStayPick
        ? stayType === "festiveSpace"
            ? tenant?.festiveSpace?.title || "Espaço Festivo"
            : `${tenant?.accommodations?.title || "Acomodações"}${selectedUnit?.name ? ` - ${selectedUnit.name}` : ""
            }`
        : "";

    function hhmmToMin(hhmm?: string | null) {
        if (!hhmm) return null;

        const [h, m] = String(hhmm).split(":").map(Number);

        if (!Number.isFinite(h) || !Number.isFinite(m)) return null;

        return h * 60 + m;
    }

    function getSelectedServiceObj() {
        if (!selectedService) return null;
        return services.find((s) => s.id === selectedService) ?? null;
    }

    function getSelectedServicesObjs() {
        return (selectedServices || [])
            .map((id) => services.find((s) => s.id === id))
            .filter(Boolean) as ServiceItem[];
    }

    const selectedStaffObj = getSelectedStaffObj();


    const selectedServicesObjs = getSelectedServicesObjs();

    const multiTotal = selectedServicesObjs.reduce(
        (acc, s) => acc + Number(s.price || 0),
        0
    );

    const multiDuration = selectedServicesObjs.reduce(
        (acc, s) => acc + Number(s.durationMinutes || 0),
        0
    );

    const singleObj = getSelectedServiceObj();

    const singleDuration = Number(singleObj?.durationMinutes || 0);

    const selectedStaffLabel = selectedStaffObj?.name ?? "—";

    const selectedServiceLabel =
        selectedServices.length > 0
            ? selectedServicesObjs.map((s) => s.name).join(" + ")
            : singleObj?.name ?? "—";

    const selectedDateTimeLabel = formatDateTimeBR(selectedDateTime);

    const hasComboServices = selectedServicesObjs.length > 0;

    const serviceComboLabel = hasComboServices
        ? selectedServicesObjs.map((s) => s.name).join(" + ")
        : singleObj?.name ?? "Serviço";

    const serviceLabel = serviceComboLabel.slice(0, 120);

    const serviceAmount = hasComboServices
        ? Number(multiTotal || 0)
        : singleObj
            ? toAmountNumberFromPrice(singleObj.price)
            : 0;

    const servicePriceLabel =
        serviceAmount > 0 ? toMoneyLabel(serviceAmount) : toMoneyLabel(0);

    const serviceDurationMinutes = hasComboServices
        ? Number(multiDuration || 0)
        : Number(singleDuration || 0);

    const serviceItemsPayload = hasComboServices
        ? selectedServicesObjs.map((s) => ({
            id: s.id,
            name: s.name,
            price: Number(s.price || 0),
            durationMinutes: Number(s.durationMinutes || 0),
        }))
        : singleObj
            ? [
                {
                    id: singleObj.id,
                    name: singleObj.name,
                    price: Number(singleObj.price || 0),
                    durationMinutes: Number(singleObj.durationMinutes || 0),
                },
            ]
            : [];



    const baseAmount = isStayPick ? Number(stayTotal || 0) : Number(serviceAmount || 0);
    const finalProductsTotal = Number(productsTotal || 0);
    const amountNumber = baseAmount + finalProductsTotal;
    const totalLabel = amountNumber > 0 ? toMoneyLabel(amountNumber) : toMoneyLabel(0);

    const description = isProductsOnlyMode
        ? `Compra de produtos - ${productsCount} item(ns)`
        : isStayPick
            ? `${stayLabel} - ${stayNights} noite(s)${stayPriceCalc.discountPercent > 0
                ? ` com ${stayPriceCalc.discountPercent}% off`
                : ""
            }`
            : `Agendamento - ${serviceLabel}${serviceDurationMinutes > 0 ? ` - ${serviceDurationMinutes}min` : ""}`;




    const checkoutProducts: CheckoutProductLine[] = selectedProducts.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: Number(item.quantity || 0),
        lineTotal: Number(item.price || 0) * Number(item.quantity || 0),
    }));

    async function checkSlotStillAvailableBeforePayment() {
        if (isProductsOnlyMode) return true;
        if (!selectedStaffObj?.name || !selectedDateTime) return true;

        const parsed = parseSelectedDateTime(selectedDateTime);
        const candidateStart = hhmmToMin(parsed.time);

        if (candidateStart == null) return false;

        try {
            const url =
                `/api/public/booking?tenant=${encodeURIComponent(slug)}` +
                `&dateISO=${encodeURIComponent(parsed.dateISO)}` +
                `&staffName=${encodeURIComponent(selectedStaffObj.name)}`;

            const res = await fetch(url, { cache: "no-store" });
            const data = await res.json().catch(() => ({} as any));

            if (!res.ok) return false;

            const rows = Array.isArray(data?.bookings) ? data.bookings : [];

            const candidateDuration = Math.max(
                15,
                Math.min(240, Math.floor(serviceDurationMinutes || intervalMinutes || 15))
            );
            const candidateGap = Math.max(
                0,
                Math.min(120, Math.floor(gapMinutes || 0))
            );
            const candidateEnd = candidateStart + candidateDuration + candidateGap;

            for (const row of rows) {
                const existingTime = safeStr(row?.time);
                const existingStart = hhmmToMin(existingTime);
                if (existingStart == null) continue;

                const existingDuration = Math.max(
                    15,
                    Math.min(240, Math.floor(intervalMinutes || 15))
                );
                const existingGap = Math.max(
                    0,
                    Math.min(120, Math.floor(gapMinutes || 0))
                );
                const existingEnd = existingStart + existingDuration + existingGap;

                const overlaps =
                    candidateStart < existingEnd && candidateEnd > existingStart;

                if (overlaps) return false;
            }

            return true;
        } catch {
            return false;
        }
    }


    async function criarAgendamento(
        paymentDraftId?: string,
        opts?: { paymentMode?: "MP" | "SUBSCRIPTION"; subscriptionCpf?: string }
    ) {
        const validationWidgets = isProductsOnlyMode
            ? allWidgetsEnabled.filter(
                (widget) =>
                    widget !== "profissional_com_foto" &&
                    widget !== "servico_com_valor" &&
                    widget !== "salao_beleza" &&
                    widget !== "calendario"
            )
            : allWidgetsEnabled;

        const ok = nudgeIfMissing(validationWidgets);
        if (!ok) return;

        const parsedDateTime = selectedDateTime
            ? parseSelectedDateTime(selectedDateTime)
            : { dateISO: "", time: "" };

        const { dateISO, time } = parsedDateTime;

        let holdId: string | null = null;

        if (!isProductsOnlyMode) {
            const holdRes = await fetch("/api/public/booking/hold", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tenantSlug: slug,
                    staffName: selectedStaffObj?.name,
                    dateISO: parsedDateTime.dateISO,
                    time: parsedDateTime.time,
                    durationMinutes: serviceDurationMinutes,
                    gapMinutes,
                    customerName: customer.nome,
                    customerPhone: customer.telefone,
                }),
            });

            const holdData = await holdRes.json();

            if (!holdRes.ok) {
                alert(holdData?.error || "Horário acabou de ser ocupado 😬");
                return;
            }

            holdId = holdData?.holdId ?? null;
        }

        const res = await fetch("/api/public/booking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                tenantSlug: slug,
                unitId: selectedUnitId || undefined,
                staffName: isProductsOnlyMode ? "" : selectedStaffObj?.name ?? "",

                serviceName: isProductsOnlyMode ? "Compra de produtos" : serviceLabel,
                serviceId: isProductsOnlyMode
                    ? undefined
                    : hasComboServices
                        ? undefined
                        : singleObj?.id ?? undefined,
                serviceIds: isProductsOnlyMode
                    ? []
                    : serviceItemsPayload.map((item) => item.id),
                serviceItems: isProductsOnlyMode ? [] : serviceItemsPayload,
                serviceDurationMinutes: isProductsOnlyMode ? 0 : serviceDurationMinutes,

                dateISO: isProductsOnlyMode ? undefined : dateISO,
                time: isProductsOnlyMode ? undefined : time,
                customerName: customer.nome,
                customerPhone: customer.telefone,
                customerCpf: customer.cpf,
                customerEmail: customer.email,
                customerId: safeStr(customerRecord?.id) || undefined,

                paymentDraftId: paymentDraftId ?? paidDraftId ?? undefined,
                paymentId: paidPaymentId ?? undefined,

                paymentMode: opts?.paymentMode ?? "MP",
                subscriptionCpf: opts?.subscriptionCpf,

                holdId: holdId ?? undefined,

                products:
                    selectedProducts.length > 0
                        ? selectedProducts.map((item) => ({
                            id: item.id,
                            name: item.name,
                            price: Number(item.price || 0),
                            quantity: Number(item.quantity || 0),
                            imageUrl: item.imageUrl ?? null,
                        }))
                        : [],

                stay: isProductsOnlyMode
                    ? undefined
                    : stayType
                        ? {
                            type: stayType,
                            checkInISO: stayCheckInISO,
                            checkOutISO: stayCheckOutISO,
                            nights: nightsBetween(stayCheckInISO, stayCheckOutISO),
                            unitId: stayType === "accommodations" ? stayUnitId : null,
                        }
                        : undefined,

                buyProductsOnly: isProductsOnlyMode || buyProductsOnly,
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

        const booking = data?.booking ?? null;
        const bookingId = booking?.id ?? "";

        const sale = data?.sale ?? null;
        const saleId = sale?.id ? String(sale.id) : "";
        const saleItems = Array.isArray(data?.saleItems) ? data.saleItems : [];

        const hasBooking = !!bookingId;
        const hasSale = !!saleId;

        if (!hasBooking && !hasSale) {
            alert("A operação foi concluída, mas não consegui montar a confirmação final.");
            return;
        }

        if (!isProductsOnlyMode && hasBooking && dateISO && time) {
            saveBookedSlot(slug, toStaffKey(selectedStaffObj?.name ?? null), {
                dateISO,
                time,
            });
        }

        if (hasBooking) {
            localStorage.setItem(
                `timeflow:lastBooking:${slug}:${bookingId}`,
                JSON.stringify(booking)
            );
        }

        const successPayload: SuccessPayload = {
            booking,
            sale,
            saleItems,
        };

        localStorage.setItem(
            `timeflow:lastSuccess:${slug}`,
            JSON.stringify(successPayload)
        );

        let successMode: "booking" | "products" | "booking-products" = "booking";

        if (hasBooking && hasSale) {
            successMode = "booking-products";
        } else if (!hasBooking && hasSale) {
            successMode = "products";
        }

        const params = new URLSearchParams();
        params.set("mode", successMode);

        if (hasBooking) {
            params.set("id", bookingId);
        }

        if (hasSale) {
            params.set("saleId", saleId);
        }

        router.push(`/t/${slug}/booking/sucesso?${params.toString()}`);
    }

    async function finalizar() {
        const ok = nudgeIfMissing(widgetsForContinue);
        if (!ok) return;

        const originalWidgets =
            !isProductsOnlyMode && Array.isArray(current?.widgets)
                ? (current.widgets as BookingWidget[])
                : [];



        const hasPagamentoInCurrentStep = originalWidgets.includes("pagamento");

        if (!isProductsOnlyMode && builderHasPagamento && hasPagamentoInCurrentStep) {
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
            subActive
                ? {
                    paymentMode: "SUBSCRIPTION",
                    subscriptionCpf: subCpf || customer.cpf,
                }
                : { paymentMode: "MP" }
        );
    }

    const widgetsForContinue = isProductsOnlyMode
        ? (allWidgetsEnabled as BookingWidget[]).filter(
            (widget) =>
                widget !== "profissional_com_foto" &&
                widget !== "servico_com_valor" &&
                widget !== "salao_beleza" &&
                widget !== "calendario"
        )
        : currentWidgets;

    const canContinue = canGoNext(widgetsForContinue as any, {
        selectedStaff,
        selectedService,
        selectedServices,
        selectedDateTime,
        selectedProducts,
        stayType,
        stayCheckInISO,
        stayCheckOutISO,
        stayUnitId,
        customer,
        acceptedTerms,
        customerFields,
    } as any);

    function onContinue() {
        const ok = nudgeIfMissing(widgetsForContinue);
        if (!ok) return;
        next();
    }

    const bgUrl = tenant?.brand?.bgUrl ?? null;


    const stageHasProducts = currentWidgets.includes("produtos_loja");

    const baseRegistry: WidgetRegistry = {
        produtos_loja: ({
            primary,
            titleColor,
            textColor,
            state,
            tenantSlug,
            highlight,
            shakeKey,
        }) => (
            <div key={shakeKey} className={highlight ? "tf-shake" : ""}>
                <BookingProductsWidget
                    tenantSlug={tenantSlug}
                    primary={primary}
                    titleColor={titleColor}
                    textColor={textColor}
                    selectedProducts={state.selectedProducts}
                    setSelectedProducts={state.setSelectedProducts}
                />
            </div>
        ),

        dados_pessoais: ({
            primary,
            titleColor,
            textColor,
            state,
            premium,
            highlight,
            shakeKey,
        }) => {
            const hasLockedCustomerCpf = !!safeStr(customerRecord?.cpf);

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
                            onChange={(v) =>
                                state.setCustomer({ ...state.customer, nome: v })
                            }
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />

                        <Input
                            label="Telefone"
                            value={state.customer.telefone}
                            onChange={(v) =>
                                state.setCustomer({ ...state.customer, telefone: v })
                            }
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />

                        <label style={{ display: "grid", gap: 6 }}>
                            <span
                                style={{
                                    fontSize: 13,
                                    opacity: 0.85,
                                    color: textColor,
                                }}
                            >
                                {`CPF${premium.customerFields.cpfRequired
                                    ? " (obrigatório)"
                                    : " (opcional)"
                                    }`}
                            </span>

                            <input
                                value={state.customer.cpf}
                                disabled={hasLockedCustomerCpf}
                                onChange={(e) =>
                                    state.setCustomer({
                                        ...state.customer,
                                        cpf: e.target.value,
                                    })
                                }
                                style={{
                                    padding: "10px 12px",
                                    borderRadius: 12,
                                    border: "1px solid rgba(255,255,255,0.12)",
                                    background: hasLockedCustomerCpf
                                        ? "rgba(255,255,255,0.08)"
                                        : "rgba(0,0,0,0.12)",
                                    color: titleColor,
                                    outline: "none",
                                    opacity: hasLockedCustomerCpf ? 0.82 : 1,
                                }}
                            />
                        </label>

                        <Input
                            label={`Email${premium.customerFields.emailRequired
                                ? " (obrigatório)"
                                : " (opcional)"
                                }`}
                            value={state.customer.email}
                            onChange={(v) =>
                                state.setCustomer({ ...state.customer, email: v })
                            }
                            textColor={textColor}
                            titleColor={titleColor}
                            background="rgba(0,0,0,0.12)"
                        />

                        <div
                            style={{
                                fontSize: 12,
                                opacity: 0.82,
                                color: textColor,
                            }}
                        >
                            {hasLockedCustomerCpf
                                ? "CPF identificado no cadastro. Esse campo fica protegido durante o agendamento."
                                : "Seus dados são usados só para confirmar o agendamento e enviar mensagens."}
                        </div>
                    </div>
                </WidgetCard>
            );
        },

        slider_imagens: ({
            primary,
            titleColor,
            textColor,
            premium,
            highlight,
            shakeKey,
        }) => {
            const fadeMs =
                Number(premium.slider.fadeMs) > 50
                    ? Number(premium.slider.fadeMs)
                    : 450;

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
                        <div
                            style={{
                                opacity: 0.85,
                                fontSize: 13,
                                color: textColor,
                            }}
                        >
                            Nenhuma imagem configurada.
                        </div>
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

                            <div
                                style={{
                                    display: "flex",
                                    gap: 8,
                                    flexWrap: "wrap",
                                    opacity: 0.9,
                                }}
                            >
                                {premium.slider.images
                                    .slice(0, 10)
                                    .map((img: string, i: number) => (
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
                                            <img
                                                src={img}
                                                alt="thumb"
                                                style={{
                                                    width: "100%",
                                                    height: "100%",
                                                    objectFit: "cover",
                                                }}
                                            />
                                        </div>
                                    ))}
                            </div>
                        </div>
                    )}
                </WidgetCard>
            );
        },

        termo: ({
            primary,
            titleColor,
            textColor,
            state,
            premium,
            highlight,
            shakeKey,
        }) => {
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
                            <div
                                style={{
                                    fontWeight: 950,
                                    marginBottom: 6,
                                    color: titleColor,
                                }}
                            >
                                {premium.termsOpen
                                    ? "Fechar termos"
                                    : "Ler termos"}
                            </div>

                            {!premium.termsOpen ? (
                                <div
                                    style={{
                                        opacity: 0.9,
                                        fontSize: 13,
                                        color: textColor,
                                    }}
                                >
                                    {preview}
                                    {premium.terms.text?.length > 140 ? "…" : ""}
                                    <span
                                        style={{
                                            marginLeft: 10,
                                            color: primary,
                                            fontWeight: 950,
                                        }}
                                    >
                                        Clique para abrir
                                    </span>
                                </div>
                            ) : (
                                <div
                                    style={{
                                        whiteSpace: "pre-wrap",
                                        opacity: 0.92,
                                        fontSize: 13,
                                        color: textColor,
                                    }}
                                >
                                    {premium.terms.text || "Sem termos configurados."}
                                </div>
                            )}
                        </div>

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
                                checked={state.acceptedTerms}
                                onChange={(e) =>
                                    state.setAcceptedTerms(e.target.checked)
                                }
                            />
                            <span
                                style={{
                                    opacity: 0.92,
                                    color: textColor,
                                }}
                            >
                                Eu li e aceito os termos.
                            </span>
                        </label>
                    </div>
                </WidgetCard>
            );
        },

        redes_sociais: ({
            primary,
            titleColor,
            textColor,
            premium,
            highlight,
            shakeKey,
        }) => (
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
                            <a
                                href={premium.socials.instagram}
                                target="_blank"
                                rel="noreferrer"
                                style={socialBtn(primary, titleColor)}
                            >
                                Instagram
                            </a>
                        ) : null}

                        {premium.socials.tiktok ? (
                            <a
                                href={premium.socials.tiktok}
                                target="_blank"
                                rel="noreferrer"
                                style={socialBtn(primary, titleColor)}
                            >
                                TikTok
                            </a>
                        ) : null}

                        {!premium.socials.instagram && !premium.socials.tiktok ? (
                            <div
                                style={{
                                    opacity: 0.85,
                                    fontSize: 13,
                                    color: textColor,
                                }}
                            >
                                Nenhuma rede configurada.
                            </div>
                        ) : null}
                    </div>
                </div>
            </WidgetCard>
        ),

        localizacao: ({
            primary,
            titleColor,
            textColor,
            premium,
            highlight,
            shakeKey,
        }) => {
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
                                <div style={{ ...locationEyebrow, color: textColor }}>
                                    COMO CHEGAR
                                </div>
                                <div style={{ ...locationTitle, color: titleColor }}>
                                    Endereço do estabelecimento
                                </div>
                            </div>
                        </div>

                        {address ? (
                            <div style={{ ...locationAddress, color: textColor }}>
                                {address}
                            </div>
                        ) : (
                            <div style={{ ...locationMuted, color: textColor }}>
                                Endereço não informado.
                            </div>
                        )}

                        <div style={locationFooterRow}>
                            <div style={{ ...locationInfoPill, color: textColor }}>
                                <span style={{ opacity: 0.9 }}>
                                    Mapa integrado ao Google
                                </span>
                            </div>

                            {mapsUrl ? (
                                <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={locationMapsBtn(primary)}
                                >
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

        pagamento: ({
            primary,
            titleColor,
            textColor,
            state,
            premium,
            tenantSlug,
            highlight,
            shakeKey,
        }) => {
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
                                <div
                                    style={{
                                        fontSize: 12,
                                        opacity: 0.9,
                                        marginTop: 6,
                                        color: textColor,
                                    }}
                                >
                                    Você pode finalizar sem pagar agora. O sistema vai registrar como assinatura.
                                </div>
                            </div>

                            <button
                                onClick={() =>
                                    state.onPaid?.({
                                        paymentMode: "SUBSCRIPTION",
                                        subscriptionCpf:
                                            String(sub?.cpf ?? "").trim() ||
                                            state.customer?.cpf,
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
                            customerEmail={
                                state.customer?.email || safeStr(customerRecord?.email)
                            }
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

    function getStepIndexByWidget(widget: BookingWidget) {
        return pages.findIndex(
            (p: any) => Array.isArray(p?.widgets) && p.widgets.includes(widget)
        );
    }

    const stepEscolhas =
        getStepIndexByWidget("profissional_com_foto") >= 0
            ? getStepIndexByWidget("profissional_com_foto")
            : 0;

    const stepHorario =
        getStepIndexByWidget("calendario") >= 0
            ? getStepIndexByWidget("calendario")
            : Math.min(1, totalSteps - 1);

    const stepDados =
        getStepIndexByWidget("dados_pessoais") >= 0
            ? getStepIndexByWidget("dados_pessoais")
            : getStepIndexByWidget("termo") >= 0
                ? getStepIndexByWidget("termo")
                : Math.min(2, totalSteps - 1);

    function RenderWidget(w: BookingWidget) {
        if (!tenant) return null;
        if (!isWidgetEnabled(w, tenant)) return null;

        const Comp = mergedRegistry[w];

        if (typeof Comp !== "function") {
            console.warn("Widget não registrado:", w);
            return null;
        }

        try {
            return Comp({
                w,
                primary,
                titleColor,
                textColor,
                highlight: missingWidget === w,
                shakeKey: missingWidget === w ? shakeNonce : 0,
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
                    subscription: isBarbeariaOdonto ? subscription : undefined,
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
                    },
                    choicePay,
                    salon: tenant?.salon,
                    festiveSpace: tenant?.festiveSpace,
                    accommodations: tenant?.accommodations,
                    stayDefaults: {
                        festiveCheckInFrom:
                            safeStr(tenant?.festiveSpace?.pricing?.checkInFrom) || "14:00",
                        festiveCheckOutUntil:
                            safeStr(tenant?.festiveSpace?.pricing?.checkOutUntil) || "12:00",
                    },
                },
                state: {
                    tenant,
                    selectedStaff,
                    selectedService,
                    selectedServices,
                    setSelectedStaff: (v: string) => {
                        setSelectedStaff(v);
                        setSelectedDateTime(null);
                        setMissingWidget(null);
                        setMissingMessage("");
                    },
                    setSelectedService: (v: string | null) => {
                        const normalized = v ? String(v).trim() : null;

                        setSelectedService(normalized);
                        setSelectedServices(normalized ? [normalized] : []);
                        setSelectedDateTime(null);
                        setMissingWidget(null);
                        setMissingMessage("");
                    },
                    setSelectedServiceSilently: (v: string | null) => {
                        const normalized = v ? String(v).trim() : null;
                        setSelectedService(normalized);
                    },
                    setSelectedServices: (arr: string[]) => {
                        const normalized = Array.isArray(arr)
                            ? arr.map((item) => String(item ?? "").trim()).filter(Boolean)
                            : [];

                        setSelectedServices(normalized);
                        setSelectedService(normalized.length === 1 ? normalized[0] : null);
                        setSelectedDateTime(null);
                        setMissingWidget(null);
                        setMissingMessage("");
                    },
                    selectedDateTime,
                    setSelectedDateTime: (v: string) => {
                        setSelectedDateTime(v);
                        setMissingWidget(null);
                        setMissingMessage("");
                    },
                    selectedProducts,
                    setSelectedProducts: (items: SelectedBookingProduct[]) => {
                        setSelectedProducts(items);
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
                    customerRecord,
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
                },
            } as any);
        } catch (err) {
            console.error("Erro ao renderizar widget:", w, err);
            return null;
        }
    }
    return (
        <div
            style={{
                minHeight: "auto",
                padding: 0,
                background: "transparent",
            }}
        >
            <div
                style={{
                    position: "fixed",
                    inset: 0,
                    background: bgUrl ? "rgba(0,0,0,0.10)" : "transparent",
                    pointerEvents: "none",
                    zIndex: 1,
                }}
            />

            <div
                style={{
                    position: "relative",
                    zIndex: 1,
                    display: "grid",
                    gap: 12,
                    paddingBottom: 120,
                }}
            >
                <div
                    style={{
                        ...box,
                        padding: 16,
                        borderRadius: 22,
                        background: "rgba(255,255,255,0.04)",
                        boxShadow: "0 12px 34px rgba(0,0,0,0.14)",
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
                        <div style={{ minWidth: 0 }}>
                            <div
                                style={{
                                    fontWeight: 950,
                                    fontSize: 12,
                                    color: primary,
                                    letterSpacing: 0.5,
                                    textTransform: "uppercase",
                                }}
                            >
                                Fluxo de agendamento
                            </div>

                            <div
                                style={{
                                    marginTop: 6,
                                    color: titleColor,
                                    fontSize: 20,
                                    fontWeight: 1000,
                                    lineHeight: 1.05,
                                }}
                            >
                                {isProductsOnlyMode ? "Pagamento de produtos" : `Etapa ${step + 1} de ${totalSteps}`}
                            </div>

                            <div
                                style={{
                                    marginTop: 6,
                                    color: textColor,
                                    fontSize: 14,
                                    opacity: 0.8,
                                }}
                            >
                                {isProductsOnlyMode
                                    ? "Revise os itens do carrinho e finalize a compra."
                                    : current?.title || "Agendamento"}                          </div>
                        </div>

                        <div
                            style={{
                                minWidth: 120,
                                textAlign: "right",
                            }}
                        >
                            <div
                                style={{
                                    fontSize: 12,
                                    opacity: 0.68,
                                    color: textColor,
                                }}
                            >
                                Progresso
                            </div>
                            <div
                                style={{
                                    marginTop: 4,
                                    fontSize: 20,
                                    fontWeight: 1000,
                                    color: titleColor,
                                }}
                            >
                                {progress}%
                            </div>
                        </div>
                    </div>

                    <div style={{ marginTop: 14 }}>
                        <div
                            style={{
                                height: 8,
                                background: "rgba(255,255,255,0.10)",
                                borderRadius: 999,
                                overflow: "hidden",
                            }}
                        >
                            <div
                                style={{
                                    height: 8,
                                    width: `${progress}%`,
                                    background: `linear-gradient(90deg, ${primary} 0%, rgba(255,255,255,0.92) 180%)`,
                                    borderRadius: 999,
                                    boxShadow: `0 0 18px ${primary}44`,
                                    transition: "width .28s ease",
                                }}
                            />
                        </div>
                    </div>
                </div>

                {missingMessage ? (
                    <div style={hintBox}>
                        <div style={{ fontWeight: 900 }}>Antes de continuar 👇</div>
                        <div style={{ marginTop: 6, opacity: 0.9 }}>{missingMessage}</div>
                    </div>
                ) : null}

                <div key={transitionKey} className="tf-step" style={box}>
                    {isProductsOnlyMode ? (
                        <div style={{ display: "grid", gap: 12 }}>
                            <BookingCheckoutPremium
                                primary={primary}
                                titleColor={titleColor}
                                textColor={textColor}
                                selectedStaffName={null}
                                selectedServiceName={null}
                                selectedServicePriceLabel={null}
                                selectedDateTime={null}
                                selectedUnitName={null}
                                products={checkoutProducts}
                                productsTotal={finalProductsTotal}
                                totalLabel={totalLabel}
                                amountNumber={amountNumber}
                                subscriptionActive={false}
                                subscriptionRemaining={null}
                                customerName={customer.nome || null}
                                canFinalize={true}
                                isLoading={false}
                                onChoosePayment={(mode) => {
                                    console.log("payment mode:", mode);
                                }}
                                onFinalize={finalizar}
                            />

                            <WidgetCard
                                title="Pagamento"
                                primary={primary}
                                titleColor={titleColor}
                                background={secondaryBg}
                                highlight={false}
                                shakeKey={0}
                            >
                                <PaymentMercadoPagoPremium
                                    tenantSlug={slug}
                                    totalLabel={totalLabel}
                                    amount={amountNumber}
                                    description={"Compra de produtos"}
                                    customerEmail={customer?.email}
                                    onPaid={(opts?: PaymentOpts) =>
                                        criarAgendamento(opts?.paymentDraftId, opts)
                                    }
                                    beforeCreatePayment={checkSlotStillAvailableBeforePayment}
                                    setPaidDraftId={setPaidDraftId}
                                    setPaidPaymentId={setPaidPaymentId}
                                    accent={choicePay}
                                    titleColor={titleColor}
                                    textColor={textColor}
                                />
                            </WidgetCard>
                        </div>
                    ) : step === totalSteps - 1 ? (
                        <div style={{ display: "grid", gap: 12 }}>
                            <BookingCheckoutPremium
                                primary={primary}
                                titleColor={titleColor}
                                textColor={textColor}
                                selectedStaffName={
                                    selectedStaffLabel !== "—" ? selectedStaffLabel : null
                                }
                                selectedServiceName={
                                    selectedServiceLabel !== "—" ? selectedServiceLabel : null
                                }
                                selectedServicePriceLabel={servicePriceLabel}
                                selectedDateTime={
                                    selectedDateTimeLabel !== "—" ? selectedDateTimeLabel : null
                                }
                                selectedUnitName={stayLabel || null}
                                products={checkoutProducts}
                                productsTotal={finalProductsTotal}
                                totalLabel={totalLabel}
                                amountNumber={amountNumber}
                                subscriptionActive={!!subActive}
                                subscriptionRemaining={subscription?.remaining ?? null}
                                customerName={customer.nome || null}
                                canFinalize={!!canContinue}
                                isLoading={false}
                                onChoosePayment={(mode) => {
                                    console.log("payment mode:", mode);
                                }}
                                onFinalize={finalizar}
                            />

                            {(!subActive || isProductsOnlyMode) ? (
                                <WidgetCard
                                    title="Pagamento"
                                    primary={primary}
                                    titleColor={titleColor}
                                    background={secondaryBg}
                                    highlight={false}
                                    shakeKey={0}
                                >
                                    <PaymentMercadoPagoPremium
                                        tenantSlug={slug}
                                        totalLabel={totalLabel ?? (Number(amountNumber || 0) > 0 ? toMoneyLabel(amountNumber) : "R$ 0")}
                                        amount={Number(amountNumber || 0)}
                                        description={description ?? "Agendamento TimeFlow"}
                                        customerEmail={customer?.email || safeStr(customerRecord?.email)}
                                        onPaid={(opts?: PaymentOpts) =>
                                            criarAgendamento(opts?.paymentDraftId, opts)
                                        }
                                        beforeCreatePayment={checkSlotStillAvailableBeforePayment}
                                        setPaidDraftId={(v: string) => setPaidDraftId(v)}
                                        setPaidPaymentId={(v: string | number | null) => setPaidPaymentId(v)}
                                        accent={choicePay}
                                        titleColor={titleColor}
                                        textColor={textColor}
                                    />
                                </WidgetCard>
                            ) : null}
                        </div>
                    ) : (

                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ marginTop: 0, color: titleColor }}>
                                {current?.title || "Agendamento"}
                            </h2>
                            <div style={{ display: "grid", gap: 12 }}>
                                {currentWidgets.map((w, i) => (
                                    <React.Fragment key={`${String(w)}-${i}`}>
                                        {RenderWidget(w)}
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div
                    style={{
                        display: "flex",
                        gap: 10,
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}
                >
                    <button
                        onClick={isProductsOnlyMode ? () => router.back() : back}
                        disabled={!isProductsOnlyMode && step === 0}
                        style={btnGhost}
                    >
                        ← Voltar
                    </button>

                    {isProductsOnlyMode || step === totalSteps - 1 ? (
                        <div
                            style={{
                                display: "grid",
                                gap: 6,
                                justifyItems: "end",
                            }}
                        >
                            <button
                                onClick={finalizar}
                                style={btnPrimary(primary, !canContinue)}
                                title={
                                    !canContinue
                                        ? "Preencha o que falta para finalizar"
                                        : "Finalizar"
                                }
                            >
                                Finalizar <span style={{ opacity: 0.72 }}>✓</span>
                            </button>

                            {!canContinue ? (
                                <div
                                    style={{
                                        fontSize: 12,
                                        opacity: 0.7,
                                        color: textColor,
                                    }}
                                >
                                    Preencha os campos para finalizar
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <div
                            style={{
                                display: "grid",
                                gap: 6,
                                justifyItems: "end",
                            }}
                        >
                            <button
                                onClick={onContinue}
                                style={btnPrimary(primary, !canContinue)}
                                title={
                                    !canContinue
                                        ? "Preencha o que falta para continuar"
                                        : "Continuar"
                                }
                            >
                                Continuar <span style={{ opacity: 0.72 }}>→</span>
                            </button>

                            {!canContinue ? (
                                <div
                                    style={{
                                        fontSize: 12,
                                        opacity: 0.7,
                                        color: textColor,
                                    }}
                                >
                                    Preencha os campos para liberar
                                </div>
                            ) : null}
                        </div>
                    )}
                </div>

                <div style={{ fontSize: 12, opacity: 0.65, color: textColor }}>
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
.tf-stage-grid {
display: grid;
grid-template-columns: minmax(0, 1fr) 320px;
gap: 14px;
align-items: start;
}
.tf-side-summary {
position: sticky;
top: 16px;
}
@media (max-width: 980px) {
.tf-stage-grid {
grid-template-columns: 1fr;
}
.tf-side-summary {
position: static;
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

    const cleaned = s
        .replace(/[^\d,.-]/g, "")
        .replace(/\.(?=\d{3}(?:\D|$))/g, "")
        .replace(",", ".");

    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
}

function toMoneyLabel(price: any): string {
    const n = Number(price);
    if (!Number.isFinite(n)) return "R$ —";

    return n.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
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

function formatDateTimeBR(v: string | null) {
    if (!v) return "—";

    const parsed = parseSelectedDateTime(v);
    const [yyyy, mm, dd] = parsed.dateISO.split("-");

    if (!yyyy || !mm || !dd) return v;

    return `${dd}/${mm}/${yyyy} às ${parsed.time}`;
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
        .filter(
            (item) =>
                Number.isFinite(item.nights) &&
                item.nights > 0 &&
                Number.isFinite(item.percent) &&
                item.percent > 0
        )
        .sort((a, b) => b.nights - a.nights);
}

function getBestStayDiscount(
    nights: number,
    discounts: any[]
): { nights: number; percent: number } | null {
    if (!nights || nights <= 0) return null;

    const normalized = normalizeDiscounts(discounts);
    return normalized.find((d) => nights >= d.nights) ?? null;
}

function calcStayPriceWithDiscount(args: {
    basePricePerNight: number;
    nights: number;
    discounts: any[];
}) {
    const basePricePerNight = Number(args.basePricePerNight ?? 0);
    const nights = Number(args.nights ?? 0);
    const gross = basePricePerNight > 0 && nights > 0 ? basePricePerNight * nights : 0;

    const bestDiscount = getBestStayDiscount(nights, args.discounts);
    const discountPercent = Number(bestDiscount?.percent ?? 0);
    const discountAmount =
        gross > 0 && discountPercent > 0 ? gross * (discountPercent / 100) : 0;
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
    if (!Number.isFinite(y) || !Number.isFinite(mm) || !Number.isFinite(dd))
        return null;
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
        return arr.filter(
            (x) => typeof x?.dateISO === "string" && typeof x?.time === "string"
        );
    } catch {
        return [];
    }
}

function saveBookedSlot(tenantSlug: string, staffKey: string | null, slot: Slot) {
    if (typeof window === "undefined") return;
    const existing = loadBookedSlots(tenantSlug, staffKey);
    const already = existing.some(
        (s) => s.dateISO === slot.dateISO && s.time === slot.time
    );
    if (already) return;
    existing.push(slot);
    localStorage.setItem(bookedKey(tenantSlug, staffKey), JSON.stringify(existing));
}

function canGoNext(widgets: BookingWidget[], s: any) {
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

function getFirstMissing(
    widgets: BookingWidget[],
    s: any
): { widget: BookingWidget; message: string } | null {
    if (widgets.includes("profissional_com_foto") && !s.selectedStaff) {
        return {
            widget: "profissional_com_foto",
            message: "Escolha um profissional para continuar.",
        };
    }

    if (widgets.includes("servico_com_valor")) {
        const hasSingle = !!s.selectedService;
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        if (!hasSingle && !hasMulti) {
            return {
                widget: "servico_com_valor",
                message: "Escolha um serviço para continuar.",
            };
        }
    }

    if (widgets.includes("salao_beleza")) {
        const hasMulti = Array.isArray(s.selectedServices) && s.selectedServices.length > 0;
        const hasSingle = !!s.selectedService;
        if (!hasMulti && !hasSingle) {
            return {
                widget: "salao_beleza",
                message: "Selecione ao menos 1 serviço do salão para continuar.",
            };
        }
    }

    if (widgets.includes("calendario") && !s.selectedDateTime) {
        return {
            widget: "calendario",
            message: "Selecione um dia e um horário disponível para continuar.",
        };
    }

    if (widgets.includes("espaco_festivo")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        if (!(s.stayType === "festiveSpace" && nights > 0)) {
            return {
                widget: "espaco_festivo",
                message: "Escolha check-in e check-out (mínimo 1 noite) para continuar.",
            };
        }
    }

    if (widgets.includes("acomodacoes")) {
        const nights = nightsBetween(s.stayCheckInISO, s.stayCheckOutISO);
        if (!(s.stayType === "accommodations" && s.stayUnitId && nights > 0)) {
            return {
                widget: "acomodacoes",
                message: "Escolha uma unidade + check-in/check-out para continuar.",
            };
        }
    }

    if (widgets.includes("dados_pessoais")) {
        if (!s.customer.nome) {
            return { widget: "dados_pessoais", message: "Preencha seu nome completo." };
        }
        if (!s.customer.telefone) {
            return { widget: "dados_pessoais", message: "Preencha seu telefone." };
        }
        if (s.customerFields.cpfRequired && !s.customer.cpf) {
            return {
                widget: "dados_pessoais",
                message: "CPF é obrigatório. Preencha para continuar.",
            };
        }
        if (s.customerFields.emailRequired && !s.customer.email) {
            return {
                widget: "dados_pessoais",
                message: "E-mail é obrigatório. Preencha para continuar.",
            };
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
                border: highlight
                    ? `1px solid rgba(248, 113, 113, 0.9)`
                    : "1px solid rgba(255,255,255,0.12)",
                boxShadow: highlight ? "0 0 0 3px rgba(248,113,113,0.18)" : "none",
                padding: 12,
                background,
            }}
        >
            <div
                style={{
                    fontWeight: 950,
                    color: titleColor,
                    marginBottom: 8,
                }}
            >
                {title}
            </div>

            {children}

            {highlight ? (
                <div
                    style={{
                        marginTop: 10,
                        fontSize: 12,
                        color: "rgba(248,113,113,0.95)",
                        fontWeight: 950,
                    }}
                >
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
            <span style={{ fontSize: 13, opacity: 0.85, color: textColor }}>
                {label}
            </span>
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
Pagamento
========================= */

type PayUiStatus =
    | "idle"
    | "creating"
    | "waiting"
    | "approved"
    | "rejected"
    | "cancelled"
    | "error";

function PaymentMercadoPagoPremium({
    tenantSlug,
    totalLabel,
    amount,
    description,
    customerEmail,
    onPaid,
    beforeCreatePayment,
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
    beforeCreatePayment?: () => Promise<boolean>;
    setPaidDraftId: (v: string) => void;
    setPaidPaymentId: (v: string | number | null) => void;
    accent: string;
    titleColor: string;
    textColor: string;
}) {
    const [method, setMethod] = useState<"pix" | "card" | null>(null);
    const [ui, setUi] = useState<PayUiStatus>("idle");
    const [errorMsg, setErrorMsg] = useState<string>("");

    const [pixCopyPaste, setPixCopyPaste] = useState<string>("");
    const [pixBase64, setPixBase64] = useState<string>("");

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
            setErrorMsg(
                e?.message ??
                "Pagamento aprovado, mas falhou ao finalizar o agendamento."
            );
        }
    }

    async function checkStatusOnce(currentDraftId: string) {
        try {
            const res = await fetch(
                `/api/payments/status?tenant=${encodeURIComponent(
                    tenantSlug
                )}&draftId=${encodeURIComponent(currentDraftId)}`,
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

        if (beforeCreatePayment) {
            const available = await beforeCreatePayment();

            if (!available) {
                setUi("error");
                setErrorMsg("Esse horário acabou de ficar indisponível. Escolha outro antes de pagar.");
                return;
            }
        }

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

    const canPay =
        Boolean(method) &&
        amount > 0 &&
        ui !== "creating" &&
        ui !== "approved";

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
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        alignItems: "baseline",
                    }}
                >
                    <div
                        style={{
                            fontWeight: 950,
                            fontSize: 13,
                            opacity: 0.8,
                            color: textColor,
                        }}
                    >
                        TOTAL
                    </div>
                    <div
                        style={{
                            fontWeight: 980,
                            fontSize: 20,
                            color: titleColor,
                        }}
                    >
                        {totalLabel ?? "—"}
                    </div>
                </div>

                <div
                    style={{
                        marginTop: 10,
                        fontSize: 12,
                        opacity: 0.75,
                        color: textColor,
                    }}
                >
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
                    <div
                        style={{
                            fontSize: 13,
                            opacity: 0.78,
                            marginTop: 6,
                            color: textColor,
                        }}
                    >
                        Clique em “Gerar pagamento”. Vai aparecer o QR Code e o código copia e cola.
                    </div>

                    {pixBase64 ? (
                        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                            <img
                                src={`data:image/png;base64,${pixBase64}`}
                                alt="QR Code PIX"
                                style={{
                                    width: 220,
                                    height: 220,
                                    borderRadius: 14,
                                    border: "1px solid rgba(255,255,255,0.12)",
                                }}
                            />

                            <div
                                style={{
                                    fontSize: 12,
                                    opacity: 0.85,
                                    fontWeight: 950,
                                    color: textColor,
                                }}
                            >
                                Copia e cola
                            </div>

                            <div style={pixKey(textColor)}>
                                {pixCopyPaste || "—"}
                            </div>

                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <button onClick={copiarPix} style={miniPayBtn(titleColor)}>
                                    Copiar PIX
                                </button>
                                <button
                                    onClick={verificarAgora}
                                    style={miniPayBtn(titleColor)}
                                    disabled={!draftId}
                                >
                                    Verificar agora
                                </button>
                                <button
                                    onClick={resetPaymentUi}
                                    style={miniPayBtn(titleColor)}
                                >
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
                    <div
                        style={{
                            fontSize: 13,
                            opacity: 0.78,
                            marginTop: 6,
                            color: textColor,
                        }}
                    >
                        Clique em “Gerar pagamento” para abrir o checkout do Mercado Pago em outra aba. Depois volte aqui que confirma sozinho.
                    </div>

                    <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                            onClick={verificarAgora}
                            style={miniPayBtn(titleColor)}
                            disabled={!draftId}
                        >
                            Verificar agora
                        </button>
                        <button
                            onClick={resetPaymentUi}
                            style={miniPayBtn(titleColor)}
                        >
                            Gerar novamente
                        </button>
                    </div>
                </div>
            ) : null}

            {errorMsg ? (
                <div
                    style={{
                        fontSize: 13,
                        color: "rgba(248,113,113,0.95)",
                        fontWeight: 950,
                    }}
                >
                    {errorMsg}
                </div>
            ) : null}

            <div style={statusPill(ui)}>
                <b style={{ marginRight: 8 }}>Status:</b> {statusLabel}
                {draftId ? (
                    <span
                        style={{
                            marginLeft: 10,
                            opacity: 0.75,
                            fontSize: 12,
                        }}
                    >
                        (ref: {draftId})
                    </span>
                ) : null}
            </div>

            <button
                onClick={criarPagamento}
                disabled={!canPay}
                style={payButton(!canPay, accent)}
            >
                {ui === "creating"
                    ? "Gerando..."
                    : ui === "waiting"
                        ? "Pagamento gerado ✅"
                        : ui === "approved"
                            ? "Pago ✅"
                            : "Gerar pagamento"}
            </button>

            <div
                style={{
                    fontSize: 12,
                    opacity: 0.65,
                    color: textColor,
                }}
            >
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

    if (ui === "approved") {
        return {
            ...base,
            border: "1px solid rgba(34,197,94,0.55)",
            background: "rgba(34,197,94,0.12)",
        };
    }

    if (ui === "rejected" || ui === "error") {
        return {
            ...base,
            border: "1px solid rgba(248,113,113,0.55)",
            background: "rgba(248,113,113,0.10)",
        };
    }

    if (ui === "cancelled") {
        return {
            ...base,
            border: "1px solid rgba(250,204,21,0.45)",
            background: "rgba(250,204,21,0.10)",
        };
    }

    if (ui === "creating" || ui === "waiting") {
        return {
            ...base,
            border: "1px solid rgba(59,130,246,0.45)",
            background: "rgba(59,130,246,0.10)",
        };
    }

    return base;
}

/* =========================
Styles
========================= */

const box: React.CSSProperties = {
    borderRadius: 22,
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.025) 100%)",
    padding: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    backdropFilter: "blur(8px)",
};


const locationShell: React.CSSProperties = {
    display: "grid",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.10)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 100%)",
    boxShadow:
        "inset 0 1px 0 rgba(255,255,255,0.05), 0 16px 40px rgba(0,0,0,0.18)",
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
        boxShadow:
            "0 10px 24px rgba(0,0,0,0.20), inset 0 0 0 1px rgba(255,255,255,0.03)",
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

const btnGhost: React.CSSProperties = {
    padding: "12px 16px",
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.12) 100%)",
    color: "white",
    cursor: "pointer",
    fontWeight: 950,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
};

function btnPrimary(primary: string, disabledLike: boolean): React.CSSProperties {
    return {
        background: disabledLike
            ? "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.06) 100%)"
            : `linear-gradient(135deg, ${primary} 0%, rgba(255,255,255,0.96) 100%)`,
        color: disabledLike ? "rgba(255,255,255,0.45)" : "#111111",
        border: disabledLike
            ? "1px solid rgba(255,255,255,0.08)"
            : "1px solid rgba(255,255,255,0.22)",
        padding: "14px 22px",
        borderRadius: 18,
        fontWeight: 1000,
        fontSize: 16,
        letterSpacing: 0.2,
        cursor: disabledLike ? "not-allowed" : "pointer",
        opacity: disabledLike ? 0.88 : 1,
        boxShadow: disabledLike
            ? "none"
            : `0 14px 34px ${primary}30, inset 0 1px 0 rgba(255,255,255,0.65)`,
        minWidth: 170,
        transition: "all .18s ease",
    };
}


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
        border: `1px solid rgba(255,255,255,0.14)`,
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
    background:
        "linear-gradient(180deg, rgba(255,255,255,0.07), rgba(0,0,0,0.20))",
    padding: 12,
};

function pixBoxPremium(accent: string): React.CSSProperties {
    return {
        borderRadius: 16,
        padding: 12,
        background: "rgba(255,255,255,0.06)",
        border: `1px solid rgba(255,255,255,0.12)`,
        boxShadow: `inset 0 0 0 2px rgba(0,0,0,0.10)`,
    };
}

const cardHintBoxPremium: React.CSSProperties = {
    borderRadius: 16,
    padding: 12,
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
};
