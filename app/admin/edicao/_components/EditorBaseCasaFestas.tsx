"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { DEMO_TENANTS, getTenantBySlug, type TenantConfig, type Widget } from "@/data/demoTenants";
import { saveTenantConfig, clearTenantConfig } from "@/lib/tenantConfig";
import type {
    BrandState,
    CommonState,
    EditorBaseProps,
    EditorWidget,
    TenantBusinessType,
    ThemeColors,
} from "./EditorBasetypes";

type TenantApiResp = { tenant: any } | { ok: true; tenant: any } | { error: string };

type Segmento = TenantConfig["segmento"];

/* =======================
NORMALIZERS
======================= */

function normalizeSegmentoClient(input: any): Segmento {
    const raw = String(input ?? "").toLowerCase().trim();

    if (
        raw.includes("casa") ||
        raw.includes("festa") ||
        raw.includes("espaco_festas") ||
        raw.includes("espaco-festas") ||
        raw.includes("espaço_festas") ||
        raw.includes("espaço-festas")
    ) {
        return "casa-festas" as Segmento;
    }

    if (raw.includes("sala")) return "salao" as Segmento;

    return "barbearia-odonto" as Segmento;
}

function normalizeBusinessTypeClient(input: any): TenantBusinessType {
    const raw = String(input ?? "").trim();
    if (!raw) return "BARBEARIA";

    const upper = raw.toUpperCase().replace(/\s+/g, "_").replace(/-/g, "_");

    if (upper === "BARBEARIA") return "BARBEARIA";
    if (upper === "SALAO" || upper === "SALÃO") return "SALAO";
    if (upper === "ODONTO" || upper === "ODONTOLOGIA") return "ODONTO";
    if (upper === "ESPACO_FESTAS" || upper === "ESPAÇO_FESTAS" || upper === "ESPACO_DE_FESTAS") return "ESPACO_FESTAS";

    return "BARBEARIA";
}

function safeStr(v: any) {
    const s = String(v ?? "").trim();
    return s ? s : "";
}

function toNumOrNull(v: any): number | null {
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
}

function clampColor(v: string, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function getAdminKeyClient() {
    return (
        process.env.NEXT_PUBLIC_ADMIN_KEY_FOR_DEV ||
        process.env.NEXT_PUBLIC_TIMEFLOW_ADMIN_KEY ||
        process.env.NEXT_PUBLIC_ADMIN_KEY ||
        ""
    ).trim();
}

function human(w: EditorWidget) {
    const map: Record<string, string> = {
        dados_pessoais: "Dados pessoais",
        texto: "Texto (título ou parágrafo)",
        slider_imagens: "Slide de imagens",
        termo: "Termos e condições",
        redes_sociais: "Redes sociais",
        pagamento: "Pagamento (Mercado Pago)",
        localizacao: "Localização",
        espaco_festivo: "Espaço festivo",
        acomodacoes: "Acomodações",
    };
    return map[String(w)] ?? String(w);
}

function desc(w: EditorWidget) {
    const map: Record<string, string> = {
        dados_pessoais: "CPF/e-mail obrigatórios. Nome e telefone ficam fixos obrigatórios.",
        texto: "Bloco simples: título ou texto. Multiline + alinhamento.",
        slider_imagens: "Lista de imagens com intervalo e fade.",
        termo: "Título + texto que expande ao clicar.",
        redes_sociais: "Instagram e TikTok via URL.",
        pagamento: "Mantido (Mercado Pago). No editor é só informativo.",
        localizacao: "Endereço + link Google Maps.",
        espaco_festivo: "Galeria, descrição, comodidades, diárias, check-in/check-out e descontos por noites.",
        acomodacoes: "Cadastro de múltiplas unidades com fotos, descrição, comodidades, diárias e descontos.",
    };
    return map[String(w)] ?? "";
}

/* =======================
THEME EXTENSIONS
======================= */

type ExtendedThemeColors = ThemeColors & {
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

    calendar?: {
        number?: string;
        selected?: string;

        popupBg?: string;
        headerText?: string;
        dayText?: string;
        mutedDayText?: string;
        blockedDayText?: string;
        selectedDayBg?: string;
        selectedText?: string;
        selectedDayBorder?: string;
        buttonBg?: string;
        navButtonText?: string;
    };
};

function getExtendedThemeColors(input?: any): ExtendedThemeColors {
    const primary = clampColor(input?.primary, "#22c55e");

    return {
        primary,
        text: clampColor(input?.text, "#E5E7EB"),
        title: clampColor(input?.title, "#FFFFFF"),
        secondary: clampColor(input?.secondary, "#0B1220"),
        choicePay: clampColor(input?.choicePay, primary),

        outsideTitle: clampColor(input?.outsideTitle, "#FFFFFF"),
        outsideText: clampColor(input?.outsideText, "#D1D5DB"),

        heroOverlayBadgeText: clampColor(input?.heroOverlayBadgeText, "#FFFFFF"),
        heroOverlayTitle: clampColor(input?.heroOverlayTitle, "#FFFFFF"),
        heroOverlaySubtitle: clampColor(input?.heroOverlaySubtitle, "#E5E7EB"),

        continueButtonBg: clampColor(input?.continueButtonBg, primary),
        continueButtonText: clampColor(input?.continueButtonText, "#08110c"),
        continueButtonBorder: clampColor(input?.continueButtonBorder, "#FFFFFF"),
        continueButtonDisabledBg: clampColor(input?.continueButtonDisabledBg, "#4B5563"),
        continueButtonDisabledText: clampColor(input?.continueButtonDisabledText, "#D1D5DB"),

        calendar: {
            number: clampColor(input?.calendar?.number, "#E5E7EB"),
            selected: clampColor(input?.calendar?.selected, primary),

            popupBg: clampColor(input?.calendar?.popupBg, "#0B0F14"),
            headerText: clampColor(input?.calendar?.headerText, "#FFFFFF"),
            dayText: clampColor(input?.calendar?.dayText, "#FFFFFF"),
            mutedDayText: clampColor(input?.calendar?.mutedDayText, "#6B7280"),
            blockedDayText: clampColor(input?.calendar?.blockedDayText, "#374151"),
            selectedDayBg: clampColor(input?.calendar?.selectedDayBg, primary),
            selectedText: clampColor(input?.calendar?.selectedText, "#08110c"),
            selectedDayBorder: clampColor(input?.calendar?.selectedDayBorder, primary),
            buttonBg: clampColor(input?.calendar?.buttonBg, "#111827"),
            navButtonText: clampColor(input?.calendar?.navButtonText, "#FFFFFF"),
        },
    };
}

/* =======================
FILE HELPERS
======================= */

async function fileToDataUrl(file: File): Promise<string> {
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/* =======================
UI BITS
======================= */

function IconDot({ color }: { color: string }) {
    return (
        <span
            style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: color,
                display: "inline-block",
                boxShadow: `0 0 0 3px rgba(255,255,255,0.06)`,
            }}
        />
    );
}

function Divider() {
    return <div style={{ height: 1, background: "rgba(255,255,255,0.08)", margin: "14px 0" }} />;
}

function Input({
    label,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    value: string;
    placeholder?: string;
    onChange: (v: string) => void;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={inputStyle} />
        </label>
    );
}

function TextArea({
    label,
    value,
    onChange,
    rows = 4,
    placeholder,
}: {
    label: string;
    value: string;
    rows?: number;
    placeholder?: string;
    onChange: (v: string) => void;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} rows={rows} style={textAreaStyle} />
        </label>
    );
}

function ColorPicker({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
}) {
    return (
        <label style={{ display: "grid", gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>

            <div style={{ display: "grid", gridTemplateColumns: "44px 1fr", gap: 10, alignItems: "center", minWidth: 0 }}>
                <input
                    type="color"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    style={{
                        width: 44,
                        height: 34,
                        borderRadius: 12,
                        border: "1px solid rgba(255,255,255,0.14)",
                        background: "rgba(0,0,0,0.20)",
                        cursor: "pointer",
                    }}
                />
                <div title={value} style={{ ...chipStyle, justifyContent: "space-between" }}>
                    <span style={{ fontSize: 12, opacity: 0.92 }}>{value}</span>
                    <IconDot color={value} />
                </div>
            </div>
        </label>
    );
}

function FilePicker({
    label,
    value,
    hint,
    onChange,
    onClear,
}: {
    label: string;
    value: string;
    hint?: string;
    onChange: (v: string | null) => void;
    onClear?: () => void;
}) {
    const inputRef = useRef<HTMLInputElement | null>(null);

    async function handleFile(file?: File | null) {
        if (!file) return;
        const dataUrl = await fileToDataUrl(file);
        onChange(dataUrl);
    }

    return (
        <div style={{ display: "grid", gap: 8 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>

            <div style={{ display: "grid", gap: 10 }}>
                <div style={filePreviewBox}>
                    {value ? (
                        <img src={value} alt={label} style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 14 }} />
                    ) : (
                        <div style={{ fontSize: 12, opacity: 0.72 }}>Nenhuma imagem selecionada.</div>
                    )}
                </div>

                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => handleFile(e.target.files?.[0])}
                />

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <MiniButton onClick={() => inputRef.current?.click()} variant="primary">
                        Escolher arquivo
                    </MiniButton>

                    {value ? (
                        <MiniButton
                            onClick={() => {
                                onChange(null);
                                onClear?.();
                                if (inputRef.current) inputRef.current.value = "";
                            }}
                            variant="danger"
                        >
                            Remover imagem
                        </MiniButton>
                    ) : null}
                </div>

                {hint ? <div style={{ fontSize: 12, opacity: 0.68 }}>{hint}</div> : null}
            </div>
        </div>
    );
}

function SectionBlock({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle?: string;
    children: React.ReactNode;
}) {
    return (
        <div style={sectionBlock}>
            <div style={{ display: "grid", gap: 2 }}>
                <div style={{ fontWeight: 1000, fontSize: 13 }}>{title}</div>
                {subtitle ? <div style={{ fontSize: 12, opacity: 0.74 }}>{subtitle}</div> : null}
            </div>
            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>{children}</div>
        </div>
    );
}

function MiniButton({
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
        fontWeight: 900,
        cursor: disabled ? "not-allowed" : "pointer",
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.22)",
        color: "white",
        opacity: disabled ? 0.6 : 0.98,
        transition: "transform .08s ease",
    };

    const variantStyle: Record<string, React.CSSProperties> = {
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
        <button
            onClick={onClick}
            disabled={disabled}
            style={variantStyle[variant]}
            onMouseDown={(e) => {
                if (disabled) return;
                (e.currentTarget as HTMLButtonElement).style.transform = "translateY(1px)";
            }}
            onMouseUp={(e) => {
                (e.currentTarget as HTMLButtonElement).style.transform = "translateY(0px)";
            }}
        >
            {children}
        </button>
    );
}

function Pill({
    active,
    label,
    onClick,
    accent,
}: {
    active: boolean;
    label: string;
    onClick: () => void;
    accent: string;
}) {
    return (
        <button
            onClick={onClick}
            style={{
                padding: "8px 12px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.14)",
                background: active ? `linear-gradient(180deg, ${accent} 0%, rgba(34,197,94,0.42) 100%)` : "rgba(0,0,0,0.20)",
                color: active ? "#05210f" : "white",
                fontWeight: 950,
                cursor: "pointer",
                minWidth: 44,
            }}
        >
            {label}
        </button>
    );
}

/* =======================
MAIN
======================= */

export default function EditorBaseCasaFestas({ schema, widgetEditors }: EditorBaseProps) {
    const slug = schema.slug;

    const [siteRaw, setSiteRaw] = useState<any>(null);

    const [state, setState] = useState<CommonState>(() => {
        const d = getTenantBySlug(slug);

        const fallbackConfig: TenantConfig =
            d ?? {
                slug,
                nome: schema.defaultTenantName ?? "Novo cliente",
                segmento: normalizeSegmentoClient(schema.segmento),
                theme: {
                    primary: "#22c55e",
                    background: "#0a0f0d",
                    logoText: "TimeFlow",
                    topImageTitle: "Agende seu horário",
                },
                bookingFlow: {
                    pages: [
                        { title: "Escolhas", widgets: [] },
                        { title: "Data e horário", widgets: [] },
                        { title: "Seus dados", widgets: [] },
                    ],
                },
            };

        const brand: BrandState = {
            logoUrl: null,
            bgUrl: null,
            primaryColor: null,
            logoX: 24,
            logoY: 18,
            logoSize: 64,
        };

        const themeColors = getExtendedThemeColors({
            primary: "#22c55e",
            text: "#E5E7EB",
            title: "#FFFFFF",
            secondary: "#0B1220",
            choicePay: "#22c55e",
            outsideTitle: "#FFFFFF",
            outsideText: "#D1D5DB",
            heroOverlayBadgeText: "#FFFFFF",
            heroOverlayTitle: "#FFFFFF",
            heroOverlaySubtitle: "#E5E7EB",
            continueButtonBg: "#22c55e",
            continueButtonText: "#08110c",
            continueButtonBorder: "#FFFFFF",
            continueButtonDisabledBg: "#4B5563",
            continueButtonDisabledText: "#D1D5DB",
            calendar: {
                number: "#E5E7EB",
                selected: "#22c55e",
                popupBg: "#0B0F14",
                headerText: "#FFFFFF",
                dayText: "#FFFFFF",
                mutedDayText: "#6B7280",
                blockedDayText: "#374151",
                selectedDayBg: "#22c55e",
                selectedText: "#08110c",
                selectedDayBorder: "#22c55e",
                buttonBg: "#111827",
                buttonText: "#FFFFFF",
            },
        });

        return {
            config: fallbackConfig,
            brand,
            themeColors: themeColors as ThemeColors,
            customerFields: { cpfRequired: false, emailRequired: false },
            slider: { images: [], intervalMs: 3500, fadeMs: 450 },
            terms: { title: "Termos e condições", text: "Escreva aqui seus termos..." },
            socials: { instagram: "", tiktok: "" },
            location: { address: "", mapsUrl: "" },
            notifications: {
                ownerEmail: "",
                ownerWhatsapp: "",
                confirmationMessage:
                    "Olá {cliente_nome}! Seu agendamento foi confirmado para {data} às {hora}. Serviço: {servico}. Profissional: {profissional}.",
            },
            textWidget: {
                mode: "title",
                content: "Bem-vindo!",
                align: "left",
            },
            siteConfigJson: {
                festiveSpace: {},
                accommodations: {},
            } as any,
        };
    });

    const [selectedWidget, setSelectedWidget] = useState<EditorWidget | null>(null);
    const [pagina, setPagina] = useState<number>(0);
    const [status, setStatus] = useState<string>("");
    const [loadingDb, setLoadingDb] = useState(false);
    const [dbErr, setDbErr] = useState("");

    const page = state.config.bookingFlow.pages[pagina];
    const themeSafe = getExtendedThemeColors(state.themeColors as any);

    const effectivePrimary = useMemo(() => clampColor(themeSafe.primary, "#22c55e"), [themeSafe.primary]);

    const previewBgStyle = useMemo<React.CSSProperties>(() => {
        const bgUrl = state.brand.bgUrl?.trim() ? state.brand.bgUrl.trim() : "";
        if (!bgUrl) {
            return {
                background:
                    "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 30%, rgba(0,0,0,0.22) 100%)",
            };
        }
        return {
            backgroundImage: `url(${bgUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
        };
    }, [state.brand.bgUrl]);

    const previewLogoStyle = useMemo<React.CSSProperties>(() => {
        const x = state.brand.logoX ?? 24;
        const y = state.brand.logoY ?? 18;
        const size = state.brand.logoSize ?? 64;

        return {
            position: "absolute",
            left: x,
            top: y,
            width: size,
            height: size,
            borderRadius: 14,
            objectFit: "cover",
            border: "1px solid rgba(255,255,255,0.18)",
            background: "rgba(0,0,0,0.25)",
            boxShadow: "0 10px 40px rgba(0,0,0,0.35)",
        };
    }, [state.brand.logoX, state.brand.logoY, state.brand.logoSize]);

    async function loadFromDb() {
        setDbErr("");
        setLoadingDb(true);

        try {
            if (!slug || !String(slug).trim()) {
                throw new Error("Slug vazio. Verifique a rota /admin/edicao/.../[slug]");
            }

            const adminKey = getAdminKeyClient();

            const res = await fetch(`/api/admin/tenants/${encodeURIComponent(slug)}`, {
                cache: "no-store",
                headers: adminKey ? { "x-admin-key": adminKey } : {},
            });

            let data: any = null;
            try {
                data = await res.json();
            } catch {
                throw new Error(`Resposta inválida da API (não veio JSON). HTTP ${res.status}`);
            }

            if (!res.ok) {
                const err = data?.error;
                if (res.status === 404 && err === "TENANT_NOT_FOUND") {
                    setDbErr("");
                    setStatus("Tenant ainda não existe no Neon. Clique em Salvar (Neon) para criar ✅");
                    setTimeout(() => setStatus(""), 3500);
                    return;
                }
                throw new Error(err ?? `Falha ao carregar tenant (HTTP ${res.status})`);
            }

            const t = data?.tenant;
            if (!t) throw new Error("Resposta inválida (sem tenant).");

            const site = t?.siteConfigJson ?? null;
            setSiteRaw(site);
            setState((prev: any) => ({ ...prev, siteConfigJson: site ?? {} }));

            const bookingFlowFromDb =
                site && typeof site === "object" && site.bookingFlow
                    ? site.bookingFlow
                    : site && typeof site === "object" && (site as any).pages
                        ? { pages: (site as any).pages }
                        : null;

            const themeColorsFromDb = site?.themeColors ?? null;
            const customerFieldsFromDb = site?.customerFields ?? null;
            const sliderFromDb = site?.slider ?? null;
            const termsFromDb = site?.terms ?? null;
            const socialsFromDb = site?.socials ?? null;
            const locationFromDb = site?.location ?? null;
            const notificationsFromDb = site?.notifications ?? null;
            const textFromDb = site?.textWidget ?? null;

            const pc =
                safeStr(t?.brand?.primaryColor) ||
                safeStr(t?.brand_primary_color) ||
                safeStr(site?.themeColors?.primary) ||
                safeStr(t?.themeJson?.primary);

            setState((prev) => {
                const next: CommonState = {
                    ...prev,
                    config: {
                        ...prev.config,
                        slug: prev.config.slug ?? slug,
                        nome: prev.config.nome ?? t?.name ?? "Cliente",
                        segmento: normalizeSegmentoClient(schema.segmento ?? prev.config.segmento),
                        bookingFlow: bookingFlowFromDb ?? prev.config.bookingFlow,
                        theme: {
                            ...(prev.config.theme ?? {}),
                            primary: pc || (prev.config.theme?.primary ?? "#22c55e"),
                        },
                    },
                };

                next.themeColors = getExtendedThemeColors(themeColorsFromDb ?? { primary: pc || "#22c55e" }) as ThemeColors;

                if (customerFieldsFromDb) {
                    next.customerFields = {
                        cpfRequired: !!customerFieldsFromDb?.cpfRequired,
                        emailRequired: !!customerFieldsFromDb?.emailRequired,
                    };
                }

                if (sliderFromDb) {
                    next.slider = {
                        images: Array.isArray(sliderFromDb?.images) ? sliderFromDb.images.map((x: any) => safeStr(x)).filter(Boolean) : [],
                        intervalMs: Number.isFinite(Number(sliderFromDb?.intervalMs)) ? Number(sliderFromDb.intervalMs) : 3500,
                        fadeMs: Number.isFinite(Number(sliderFromDb?.fadeMs)) ? Number(sliderFromDb.fadeMs) : 450,
                    };
                }

                if (termsFromDb) {
                    next.terms = {
                        title: safeStr(termsFromDb?.title) || "Termos e condições",
                        text: safeStr(termsFromDb?.text) || "",
                    };
                }

                if (socialsFromDb) {
                    next.socials = {
                        instagram: safeStr(socialsFromDb?.instagram),
                        tiktok: safeStr(socialsFromDb?.tiktok),
                    };
                }

                if (locationFromDb) {
                    next.location = {
                        address: safeStr(locationFromDb?.address),
                        mapsUrl: safeStr(locationFromDb?.mapsUrl),
                    };
                }

                if (notificationsFromDb) {
                    next.notifications = {
                        ownerEmail: safeStr(notificationsFromDb?.ownerEmail),
                        ownerWhatsapp: safeStr(notificationsFromDb?.ownerWhatsapp),
                        confirmationMessage: safeStr(notificationsFromDb?.confirmationMessage),
                    };
                }

                if (textFromDb) {
                    next.textWidget = {
                        mode: textFromDb?.mode === "text" ? "text" : "title",
                        content: safeStr(textFromDb?.content),
                        align: textFromDb?.align === "center" ? "center" : "left",
                    };
                }

                const b = t?.brand ?? {};
                next.brand = {
                    logoUrl: b.logoUrl ?? t?.brand_logo_url ?? null,
                    bgUrl: b.bgUrl ?? t?.brand_bg_url ?? null,
                    primaryColor: b.primaryColor ?? t?.brand_primary_color ?? null,
                    logoX: toNumOrNull(b.logoX ?? t?.brand_logo_x) ?? 24,
                    logoY: toNumOrNull(b.logoY ?? t?.brand_logo_y) ?? 18,
                    logoSize: toNumOrNull(b.logoSize ?? t?.brand_logo_size) ?? 64,
                };

                return next;
            });

            setStatus("Carregado do Neon ✅");
            setTimeout(() => setStatus(""), 2000);
        } catch (e: any) {
            setDbErr(e?.message ?? "Erro ao carregar do Neon.");
        } finally {
            setLoadingDb(false);
        }
    }

    useEffect(() => {
        loadFromDb();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    function updatePageWidgets(next: Widget[]) {
        setState((s) => ({
            ...s,
            config: {
                ...s.config,
                bookingFlow: {
                    ...s.config.bookingFlow,
                    pages: s.config.bookingFlow.pages.map((p, idx) => (idx === pagina ? { ...p, widgets: next } : p)),
                },
            },
        }));
    }

    function addWidget(w: EditorWidget) {
        const ww = w as any as Widget;
        if ((page.widgets as any[]).includes(ww)) return;
        updatePageWidgets([...(page.widgets as any[]), ww] as any as Widget[]);
    }

    function removeWidget(w: EditorWidget) {
        const ww = w as any as Widget;
        updatePageWidgets((page.widgets as any[]).filter((x) => x !== ww) as any as Widget[]);
        if (selectedWidget === w) setSelectedWidget(null);
    }

    function moveWidget(w: EditorWidget, dir: -1 | 1) {
        const ww = w as any as Widget;
        const arr = [...(page.widgets as any[])];
        const idx = arr.indexOf(ww);
        if (idx < 0) return;
        const next = idx + dir;
        if (next < 0 || next >= arr.length) return;
        const tmp = arr[idx];
        arr[idx] = arr[next];
        arr[next] = tmp;
        updatePageWidgets(arr as any as Widget[]);
    }

    async function salvarNeon() {
        setDbErr("");
        setLoadingDb(true);

        try {
            if (!slug || !String(slug).trim()) {
                throw new Error("Slug vazio. Verifique a rota /admin/edicao/.../[slug]");
            }

            const safeTheme = getExtendedThemeColors(state.themeColors as any);
            const primary = clampColor(safeTheme.primary, "#22c55e");

            const nextConfigToSave: TenantConfig = {
                ...state.config,
                segmento: normalizeSegmentoClient(schema.segmento),
                theme: { ...(state.config.theme ?? {}), primary },
            };

            const siteConfigJson = {
                ...(siteRaw && typeof siteRaw === "object" ? siteRaw : {}),
                ...(state as any).siteConfigJson,
                bookingFlow: nextConfigToSave.bookingFlow,
                theme: nextConfigToSave.theme ?? null,
                segmento: normalizeSegmentoClient(schema.segmento),

                themeColors: {
                    primary,
                    text: safeTheme.text,
                    title: safeTheme.title,
                    secondary: safeTheme.secondary,
                    choicePay: safeTheme.choicePay,

                    outsideTitle: safeTheme.outsideTitle,
                    outsideText: safeTheme.outsideText,

                    heroOverlayBadgeText: safeTheme.heroOverlayBadgeText,
                    heroOverlayTitle: safeTheme.heroOverlayTitle,
                    heroOverlaySubtitle: safeTheme.heroOverlaySubtitle,

                    continueButtonBg: safeTheme.continueButtonBg,
                    continueButtonText: safeTheme.continueButtonText,
                    continueButtonBorder: safeTheme.continueButtonBorder,
                    continueButtonDisabledBg: safeTheme.continueButtonDisabledBg,
                    continueButtonDisabledText: safeTheme.continueButtonDisabledText,

                    calendar: {
                        number: safeTheme.calendar?.number,
                        selected: safeTheme.calendar?.selected,
                        popupBg: safeTheme.calendar?.popupBg,
                        headerText: safeTheme.calendar?.headerText,
                        dayText: safeTheme.calendar?.dayText,
                        mutedDayText: safeTheme.calendar?.mutedDayText,
                        blockedDayText: safeTheme.calendar?.blockedDayText,
                        selectedDayBg: safeTheme.calendar?.selectedDayBg,
                        selectedText: safeTheme.calendar?.selectedText,
                        selectedDayBorder: safeTheme.calendar?.selectedDayBorder,
                        buttonBg: safeTheme.calendar?.buttonBg,
                        navButtonText: safeTheme.calendar?.navButtonText,
                    },
                },

                customerFields: {
                    cpfRequired: !!state.customerFields.cpfRequired,
                    emailRequired: !!state.customerFields.emailRequired,
                },

                slider: {
                    images: Array.isArray(state.slider.images) ? state.slider.images.map((x) => safeStr(x)).filter(Boolean) : [],
                    intervalMs: Number.isFinite(Number(state.slider.intervalMs)) ? Number(state.slider.intervalMs) : 3500,
                    fadeMs: Number.isFinite(Number(state.slider.fadeMs)) ? Number(state.slider.fadeMs) : 450,
                },

                terms: {
                    title: safeStr(state.terms.title) || "Termos e condições",
                    text: safeStr(state.terms.text),
                },

                socials: {
                    instagram: safeStr(state.socials.instagram),
                    tiktok: safeStr(state.socials.tiktok),
                },

                location: {
                    address: safeStr(state.location.address),
                    mapsUrl: safeStr(state.location.mapsUrl),
                },

                notifications: {
                    ownerEmail: safeStr(state.notifications.ownerEmail),
                    ownerWhatsapp: safeStr(state.notifications.ownerWhatsapp),
                    confirmationMessage: safeStr(state.notifications.confirmationMessage),
                },

                textWidget: {
                    mode: state.textWidget.mode,
                    content: String(state.textWidget.content ?? ""),
                    align: state.textWidget.align ?? "left",
                },
            };

            const payload = {
                slug,
                name: nextConfigToSave.nome ?? "Cliente",
                businessType: schema.businessType ?? normalizeBusinessTypeClient(schema.segmento),
                siteConfigJson,
                themeJson: nextConfigToSave.theme ?? null,
                brand: {
                    logoUrl: state.brand.logoUrl ?? null,
                    bgUrl: state.brand.bgUrl ?? null,
                    primaryColor: primary ?? null,
                    logoX: state.brand.logoX ?? null,
                    logoY: state.brand.logoY ?? null,
                    logoSize: state.brand.logoSize ?? null,
                },
            };

            const adminKey = getAdminKeyClient();

            const res = await fetch(`/api/admin/tenants/${encodeURIComponent(slug)}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    ...(adminKey ? { "x-admin-key": adminKey } : {}),
                },
                body: JSON.stringify(payload),
            });

            let data: any = null;
            try {
                data = await res.json();
            } catch {
                throw new Error(`Resposta inválida da API (não veio JSON). HTTP ${res.status}`);
            }

            if (!res.ok) throw new Error(data?.error ?? `Falha ao salvar (HTTP ${res.status})`);

            setState((s) => ({
                ...s,
                config: nextConfigToSave,
                themeColors: getExtendedThemeColors({ ...(s.themeColors as any), primary }) as ThemeColors,
            }));

            setStatus("Salvo no Neon ✅");
            await loadFromDb();
            setTimeout(() => setStatus(""), 2500);
        } catch (e: any) {
            setDbErr(e?.message ?? "Erro ao salvar no Neon.");
        } finally {
            setLoadingDb(false);
        }
    }

    function resetarParaDemo() {
        const original = DEMO_TENANTS.find((t) => t.slug === slug);
        if (!original) return;

        const nextTheme = getExtendedThemeColors({
            primary: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
            text: "#E5E7EB",
            title: "#FFFFFF",
            secondary: "#0B1220",
            choicePay: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
            outsideTitle: "#FFFFFF",
            outsideText: "#D1D5DB",
            heroOverlayBadgeText: "#FFFFFF",
            heroOverlayTitle: "#FFFFFF",
            heroOverlaySubtitle: "#E5E7EB",
            continueButtonBg: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
            continueButtonText: "#08110c",
            continueButtonBorder: "#FFFFFF",
            continueButtonDisabledBg: "#4B5563",
            continueButtonDisabledText: "#D1D5DB",
            calendar: {
                number: "#E5E7EB",
                selected: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
                popupBg: "#0B0F14",
                headerText: "#FFFFFF",
                dayText: "#FFFFFF",
                mutedDayText: "#6B7280",
                blockedDayText: "#374151",
                selectedDayBg: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
                selectedText: "#08110c",
                selectedDayBorder: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
                buttonBg: "#111827",
                buttonText: "#FFFFFF",
            },
        });

        setState((s) => ({
            ...s,
            config: { ...original, segmento: normalizeSegmentoClient(schema.segmento) },
            brand: {
                ...s.brand,
                logoUrl: null,
                bgUrl: null,
                primaryColor: original.theme.primary ?? "#22c55e",
                logoX: 24,
                logoY: 18,
                logoSize: 64,
            },
            themeColors: nextTheme as ThemeColors,
            customerFields: { cpfRequired: false, emailRequired: false },
            slider: { images: [], intervalMs: 3500, fadeMs: 450 },
            terms: { title: "Termos e condições", text: "Escreva aqui seus termos..." },
            socials: { instagram: "", tiktok: "" },
            location: { address: "", mapsUrl: "" },
            notifications: {
                ownerEmail: "",
                ownerWhatsapp: "",
                confirmationMessage:
                    "Olá {cliente_nome}! Seu agendamento foi confirmado para {data} às {hora}. Serviço: {servico}. Profissional: {profissional}.",
            },
            textWidget: { mode: "title", content: "Bem-vindo!", align: "left" },
            siteConfigJson: {
                ...(s.siteConfigJson ?? {}),
            },
        }));

        setSelectedWidget(null);
        setStatus("Resetado para o padrão ✅ (local)");
        setTimeout(() => setStatus(""), 2500);
    }

    function limparCustomizacao() {
        clearTenantConfig(slug);
        setStatus("Customização removida ✅ (local)");
        setTimeout(() => setStatus(""), 2500);
    }

    function salvarLocal() {
        saveTenantConfig(slug, state as any);
        setStatus("Salvo LOCAL ✅ (debug)");
        setTimeout(() => setStatus(""), 2000);
    }

    const availableWidgets = schema.availableWidgets;
    const DrawerEditor = selectedWidget ? widgetEditors[selectedWidget] : null;

    return (
        <div style={screen}>
            <div style={topbar}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                    <div style={brandMark}>
                        <span style={{ fontWeight: 1000 }}>TimeFlow</span>
                        <span style={{ opacity: 0.65, fontSize: 12 }}>Editor</span>
                    </div>

                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 950, fontSize: 14, color: themeSafe.title }}>
                            {state.config.nome}
                            <span style={{ opacity: 0.65, fontWeight: 800, marginLeft: 8 }}>({slug})</span>
                        </div>
                        <div style={{ fontSize: 12, opacity: 0.72, color: themeSafe.text }}>
                            Editor premium base. Clique em um widget na prévia para editar.
                        </div>
                    </div>
                </div>

                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <MiniButton onClick={salvarNeon} variant="primary" disabled={loadingDb}>
                        {loadingDb ? "Salvando…" : "Salvar (Neon) ⭐"}
                    </MiniButton>

                    <MiniButton onClick={loadFromDb} disabled={loadingDb}>
                        {loadingDb ? "Carregando…" : "Recarregar (Neon)"}
                    </MiniButton>

                    <MiniButton onClick={salvarLocal}>Salvar LOCAL</MiniButton>
                    <MiniButton onClick={resetarParaDemo}>Resetar padrão</MiniButton>
                    <MiniButton onClick={limparCustomizacao}>Limpar customização</MiniButton>
                </div>
            </div>

            {status || dbErr ? (
                <div style={toastRow}>
                    {status ? <div style={toastOk}>{status}</div> : null}
                    {dbErr ? <div style={toastErr}>{dbErr}</div> : null}
                </div>
            ) : null}

            <div style={layout}>
                {/* LEFT */}
                <div style={sidebar}>
                    <div style={card}>
                        <div style={cardTitleRow}>
                            <div style={{ display: "grid", gap: 2 }}>
                                <div style={{ fontWeight: 1000, fontSize: 13 }}>Páginas (até 3 etapas)</div>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>Escolha a etapa e monte os widgets.</div>
                            </div>
                        </div>

                        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                            <Pill active={pagina === 0} label="1" onClick={() => setPagina(0)} accent={effectivePrimary} />
                            <Pill active={pagina === 1} label="2" onClick={() => setPagina(1)} accent={effectivePrimary} />
                            <Pill active={pagina === 2} label="3" onClick={() => setPagina(2)} accent={effectivePrimary} />
                        </div>

                        <Divider />

                        <div style={{ fontSize: 13, fontWeight: 950, color: effectivePrimary }}>
                            Página {pagina + 1}: {page.title}
                        </div>
                        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
                            Dica: pág 1 escolhas, pág 2 info/data, pág 3 dados/termos.
                        </div>
                    </div>

                    <div style={card}>
                        <div style={cardTitleRow}>
                            <div style={{ display: "grid", gap: 2 }}>
                                <div style={{ fontWeight: 1000, fontSize: 13 }}>Widgets</div>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>Adicione na página e edite clicando na prévia.</div>
                            </div>
                        </div>

                        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                            <div style={{ fontSize: 12, opacity: 0.7 }}>Disponíveis</div>
                            <div style={chipsWrap}>
                                {availableWidgets.map((w) => (
                                    <button key={String(w)} onClick={() => addWidget(w)} style={chipAdd}>
                                        + {human(w)}
                                    </button>
                                ))}
                            </div>

                            <Divider />

                            <div style={{ fontSize: 12, opacity: 0.7 }}>Na página atual</div>

                            {page.widgets.length === 0 ? (
                                <div style={{ fontSize: 12, opacity: 0.72 }}>Nenhum widget nesta página. Adicione acima.</div>
                            ) : (
                                <div style={{ display: "grid", gap: 10 }}>
                                    {(page.widgets as any[]).map((w) => {
                                        const isSel = selectedWidget === (w as any);
                                        return (
                                            <div
                                                key={String(w)}
                                                style={{
                                                    ...listItem,
                                                    borderColor: isSel ? "rgba(34,197,94,0.35)" : "rgba(255,255,255,0.12)",
                                                }}
                                            >
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontWeight: 950, fontSize: 13, color: isSel ? effectivePrimary : "white" }}>{human(w as any)}</div>
                                                    <div style={{ fontSize: 12, opacity: 0.72, marginTop: 2 }}>{desc(w as any)}</div>
                                                </div>

                                                <div style={{ display: "flex", gap: 6 }}>
                                                    <button onClick={() => moveWidget(w as any, -1)} style={iconBtn} title="Subir">
                                                        ↑
                                                    </button>
                                                    <button onClick={() => moveWidget(w as any, 1)} style={iconBtn} title="Descer">
                                                        ↓
                                                    </button>
                                                    <button onClick={() => removeWidget(w as any)} style={iconBtnDanger} title="Remover">
                                                        ✕
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={card}>
                        <div style={cardTitleRow}>
                            <div style={{ display: "grid", gap: 2 }}>
                                <div style={{ fontWeight: 1000, fontSize: 13 }}>Notificações</div>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>Mensagem de confirmação + contatos do dono.</div>
                            </div>
                        </div>

                        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                            <Input
                                label="E-mail do estabelecimento"
                                value={state.notifications.ownerEmail}
                                placeholder="contato@seunegocio.com"
                                onChange={(v) => setState((s) => ({ ...s, notifications: { ...s.notifications, ownerEmail: v } }))}
                            />
                            <Input
                                label="WhatsApp do estabelecimento"
                                value={state.notifications.ownerWhatsapp}
                                placeholder="+55DDDNÚMERO"
                                onChange={(v) => setState((s) => ({ ...s, notifications: { ...s.notifications, ownerWhatsapp: v } }))}
                            />

                            <TextArea
                                label="Mensagem de confirmação"
                                value={state.notifications.confirmationMessage}
                                rows={5}
                                onChange={(v) => setState((s) => ({ ...s, notifications: { ...s.notifications, confirmationMessage: v } }))}
                                placeholder="Use {cliente_nome} {data} {hora} {servico} {profissional} {endereco}"
                            />

                            <div style={{ fontSize: 12, opacity: 0.72 }}>
                                Variáveis: <b>{"{cliente_nome}"}</b> <b>{"{data}"}</b> <b>{"{hora}"}</b> <b>{"{servico}"}</b> <b>{"{profissional}"}</b> <b>{"{endereco}"}</b>
                            </div>
                        </div>
                    </div>
                </div>

                {/* RIGHT */}
                <div style={main}>
                    <div style={mainTopGrid}>
                        <SectionBlock title="Identidade visual" subtitle="Fundo, logo e posicionamento.">
                            <FilePicker
                                label="Imagem de fundo"
                                value={state.brand.bgUrl ?? ""}
                                onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, bgUrl: v?.trim() ? v.trim() : null } }))}
                                hint="Escolha uma imagem direto do dispositivo."
                            />

                            <Divider />

                            <FilePicker
                                label="Logo do estabelecimento"
                                value={state.brand.logoUrl ?? ""}
                                onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoUrl: v?.trim() ? v.trim() : null } }))}
                                hint="PNG com fundo transparente fica melhor."
                            />

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                                <Input
                                    label="Posição X"
                                    value={String(state.brand.logoX ?? 24)}
                                    onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoX: toNumOrNull(v) ?? 0 } }))}
                                />
                                <Input
                                    label="Posição Y"
                                    value={String(state.brand.logoY ?? 18)}
                                    onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoY: toNumOrNull(v) ?? 0 } }))}
                                />
                                <Input
                                    label="Tamanho"
                                    value={String(state.brand.logoSize ?? 64)}
                                    onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoSize: toNumOrNull(v) ?? 64 } }))}
                                />
                            </div>
                        </SectionBlock>

                        <SectionBlock title="Cores gerais" subtitle="Base visual principal do booking.">
                            <ColorPicker
                                label="Cor primária"
                                value={themeSafe.primary}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), primary: v } }))}
                            />
                            <ColorPicker
                                label="Cor de textos"
                                value={themeSafe.text}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), text: v } }))}
                            />
                            <ColorPicker
                                label="Cor de títulos"
                                value={themeSafe.title}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), title: v } }))}
                            />
                            <ColorPicker
                                label="Cor secundária (cards/base)"
                                value={themeSafe.secondary}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), secondary: v } }))}
                            />
                            <ColorPicker
                                label="Botões/seleções/pagamento"
                                value={themeSafe.choicePay}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), choicePay: v } }))}
                            />
                        </SectionBlock>

                        <SectionBlock title="Textos fora do card" subtitle="Etapas, títulos externos e textos fora dos blocos.">
                            <ColorPicker
                                label="Título fora do card"
                                value={themeSafe.outsideTitle || "#FFFFFF"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), outsideTitle: v } }))}
                            />
                            <ColorPicker
                                label="Texto fora do card"
                                value={themeSafe.outsideText || "#D1D5DB"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), outsideText: v } }))}
                            />
                        </SectionBlock>

                        <SectionBlock title="Textos sobre imagem" subtitle="Para hero e blocos com foto ao fundo.">
                            <ColorPicker
                                label="Texto do selo sobre imagem"
                                value={themeSafe.heroOverlayBadgeText || "#FFFFFF"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), heroOverlayBadgeText: v } }))}
                            />
                            <ColorPicker
                                label="Título sobre imagem"
                                value={themeSafe.heroOverlayTitle || "#FFFFFF"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), heroOverlayTitle: v } }))}
                            />
                            <ColorPicker
                                label="Subtítulo sobre imagem"
                                value={themeSafe.heroOverlaySubtitle || "#E5E7EB"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), heroOverlaySubtitle: v } }))}
                            />
                        </SectionBlock>

                        <SectionBlock title='Botão "Continuar"' subtitle="Controle visual próprio do CTA principal.">
                            <ColorPicker
                                label="Fundo do botão"
                                value={themeSafe.continueButtonBg || effectivePrimary}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), continueButtonBg: v } }))}
                            />
                            <ColorPicker
                                label="Texto do botão"
                                value={themeSafe.continueButtonText || "#08110c"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), continueButtonText: v } }))}
                            />
                            <ColorPicker
                                label="Borda do botão"
                                value={themeSafe.continueButtonBorder || "#FFFFFF"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), continueButtonBorder: v } }))}
                            />
                            <ColorPicker
                                label="Fundo do botão desabilitado"
                                value={themeSafe.continueButtonDisabledBg || "#4B5563"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), continueButtonDisabledBg: v } }))}
                            />
                            <ColorPicker
                                label="Texto do botão desabilitado"
                                value={themeSafe.continueButtonDisabledText || "#D1D5DB"}
                                onChange={(v) => setState((s) => ({ ...s, themeColors: { ...(s.themeColors as any), continueButtonDisabledText: v } }))}
                            />
                        </SectionBlock>

                        <SectionBlock title="Calendário" subtitle="Popup, dias, seleção e botões.">
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                <ColorPicker
                                    label="Fundo do calendário"
                                    value={themeSafe.calendar?.popupBg || "#0B0F14"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), popupBg: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Cabeçalho do calendário"
                                    value={themeSafe.calendar?.headerText || "#FFFFFF"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), headerText: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Texto dos dias"
                                    value={themeSafe.calendar?.dayText || "#FFFFFF"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), dayText: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Dias fora do mês"
                                    value={themeSafe.calendar?.mutedDayText || "#6B7280"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), mutedDayText: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Dias bloqueados"
                                    value={themeSafe.calendar?.blockedDayText || "#374151"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), blockedDayText: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Fundo do dia selecionado"
                                    value={themeSafe.calendar?.selectedDayBg || effectivePrimary}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), selectedDayBg: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Texto do dia selecionado"
                                    value={themeSafe.calendar?.selectedText || "#08110c"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), selectedText: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Borda do dia selecionado"
                                    value={themeSafe.calendar?.selectedDayBorder || effectivePrimary}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), selectedDayBorder: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Fundo dos botões do calendário"
                                    value={themeSafe.calendar?.buttonBg || "#111827"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), buttonBg: v },
                                            },
                                        }))
                                    }
                                />
                                <ColorPicker
                                    label="Texto dos botões do calendário"
                                    value={themeSafe.calendar?.navButtonText || "#FFFFFF"}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            themeColors: {
                                                ...(s.themeColors as any),
                                                calendar: { ...((s.themeColors as any)?.calendar ?? {}), buttonText: v },
                                            },
                                        }))
                                    }
                                />
                            </div>
                        </SectionBlock>
                    </div>

                    {/* Preview */}
                    <div style={{ marginTop: 14, position: "relative", minWidth: 0 }}>
                        <div style={previewShell}>
                            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                <div style={{ display: "grid", gap: 2 }}>
                                    <div style={{ fontWeight: 1000, fontSize: 13 }}>Prévia da página {pagina + 1}</div>
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Clique em um widget abaixo para editar.</div>
                                </div>

                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                    Booking: <b>/t/{slug}/booking</b>
                                </div>
                            </div>

                            <Divider />

                            <div style={{ ...heroPreview, ...previewBgStyle }}>
                                <div style={heroOverlay} />
                                {state.brand.logoUrl ? <img src={state.brand.logoUrl} alt="logo" style={previewLogoStyle as any} /> : null}

                                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: 6 }}>
                                    <div
                                        style={{
                                            display: "inline-flex",
                                            width: "fit-content",
                                            padding: "8px 12px",
                                            borderRadius: 999,
                                            border: "1px solid rgba(255,255,255,0.14)",
                                            background: "rgba(0,0,0,0.26)",
                                            color: themeSafe.heroOverlayBadgeText,
                                            fontWeight: 900,
                                            fontSize: 12,
                                        }}
                                    >
                                        Reserva premium
                                    </div>

                                    <div style={{ fontWeight: 1000, color: themeSafe.heroOverlayTitle, fontSize: 22 }}>
                                        {state.config.nome}
                                    </div>

                                    <div style={{ opacity: 0.9, fontSize: 13, color: themeSafe.heroOverlaySubtitle, maxWidth: 620 }}>
                                        Identidade clean: fundo + logo + paleta + textos sobre imagem. ✨
                                    </div>
                                </div>
                            </div>

                            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                                <div style={{ color: themeSafe.outsideTitle, fontSize: 18, fontWeight: 1000 }}>
                                    Etapa {pagina + 1}: {page.title}
                                </div>
                                <div style={{ color: themeSafe.outsideText, fontSize: 13 }}>
                                    Estes são exemplos de textos fora do card principal.
                                </div>

                                <div
                                    style={{
                                        borderRadius: 18,
                                        padding: 16,
                                        background: themeSafe.secondary,
                                        border: "1px solid rgba(255,255,255,0.10)",
                                    }}
                                >
                                    <div style={{ color: themeSafe.title, fontSize: 18, fontWeight: 1000 }}>Container principal</div>
                                    <div style={{ color: themeSafe.text, fontSize: 13, marginTop: 6 }}>
                                        Aqui você enxerga rapidamente como as cores do card/base vão aparecer.
                                    </div>

                                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                                        <button
                                            style={{
                                                padding: "12px 18px",
                                                borderRadius: 16,
                                                border: `1px solid ${themeSafe.continueButtonBorder}`,
                                                background: themeSafe.continueButtonBg,
                                                color: themeSafe.continueButtonText,
                                                fontWeight: 1000,
                                                cursor: "pointer",
                                            }}
                                        >
                                            Continuar →
                                        </button>

                                        <button
                                            style={{
                                                padding: "12px 18px",
                                                borderRadius: 16,
                                                border: "1px solid rgba(255,255,255,0.12)",
                                                background: themeSafe.continueButtonDisabledBg,
                                                color: themeSafe.continueButtonDisabledText,
                                                fontWeight: 1000,
                                                cursor: "not-allowed",
                                            }}
                                        >
                                            Continuar desabilitado
                                        </button>
                                    </div>

                                    <div
                                        style={{
                                            marginTop: 16,
                                            borderRadius: 18,
                                            padding: 14,
                                            background: themeSafe.calendar?.popupBg,
                                            border: "1px solid rgba(255,255,255,0.10)",
                                            maxWidth: 380,
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                            <button
                                                style={{
                                                    ...calendarPreviewBtn,
                                                    background: themeSafe.calendar?.buttonBg,
                                                    color: themeSafe.calendar?.navButtonText,
                                                }}
                                            >
                                                ‹
                                            </button>
                                            <div style={{ color: themeSafe.calendar?.headerText, fontWeight: 1000 }}>Março 2026</div>
                                            <button
                                                style={{
                                                    ...calendarPreviewBtn,
                                                    background: themeSafe.calendar?.buttonBg,
                                                    color: themeSafe.calendar?.navButtonText,
                                                }}
                                            >
                                                ›
                                            </button>
                                        </div>

                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
                                            {["1", "2", "3", "4", "5", "6", "7"].map((n, i) => (
                                                <div
                                                    key={n}
                                                    style={{
                                                        height: 34,
                                                        borderRadius: 12,
                                                        display: "grid",
                                                        placeItems: "center",
                                                        background:
                                                            i === 2 ? themeSafe.calendar?.selectedDayBg : "rgba(255,255,255,0.04)",
                                                        color:
                                                            i === 2
                                                                ? themeSafe.calendar?.selectedText
                                                                : i === 5
                                                                    ? themeSafe.calendar?.blockedDayText
                                                                    : themeSafe.calendar?.dayText,
                                                        border:
                                                            i === 2
                                                                ? `1px solid ${themeSafe.calendar?.selectedDayBorder}`
                                                                : "1px solid rgba(255,255,255,0.06)",
                                                        fontWeight: 900,
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {n}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {page.widgets.length === 0 ? (
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Nenhum widget nesta página.</div>
                                ) : (
                                    (page.widgets as any[]).map((w) => {
                                        const ww = w as EditorWidget;
                                        const isSel = selectedWidget === ww;

                                        return (
                                            <div
                                                key={String(w)}
                                                style={{
                                                    ...widgetTile,
                                                    borderColor: isSel ? "rgba(34,197,94,0.40)" : "rgba(255,255,255,0.12)",
                                                    boxShadow: isSel ? "0 0 0 3px rgba(34,197,94,0.14)" : "none",
                                                }}
                                                onClick={() => setSelectedWidget(ww)}
                                                role="button"
                                                tabIndex={0}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                                    <div style={{ minWidth: 0 }}>
                                                        <div style={{ fontWeight: 1000, color: isSel ? effectivePrimary : themeSafe.title }}>{human(ww)}</div>
                                                        <div style={{ fontSize: 12, opacity: 0.78, marginTop: 4, color: themeSafe.text }}>{desc(ww)}</div>
                                                    </div>

                                                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                                        <div style={{ ...chipStyle, borderColor: "rgba(255,255,255,0.12)" }}>
                                                            <span style={{ fontSize: 12, opacity: 0.9 }}>{isSel ? "Editando" : "Clique para editar"}</span>
                                                        </div>

                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeWidget(ww);
                                                            }}
                                                            style={tinyDanger}
                                                            title="Remover da página"
                                                        >
                                                            Remover
                                                        </button>
                                                    </div>
                                                </div>

                                                <div style={{ marginTop: 10, fontSize: 12, opacity: 0.72, color: themeSafe.text }}>
                                                    {ww === "pagamento" ? (
                                                        <span>✅ Mercado Pago mantido.</span>
                                                    ) : ww === "texto" ? (
                                                        <span>
                                                            Modo: <b>{state.textWidget.mode === "title" ? "Título" : "Texto"}</b> | alinhamento: {state.textWidget.align}
                                                        </span>
                                                    ) : ww === "slider_imagens" ? (
                                                        <span>
                                                            {state.slider.images.length} imagem(ns) | intervalo <b>{state.slider.intervalMs}ms</b> | fade <b>{state.slider.fadeMs}ms</b>
                                                        </span>
                                                    ) : ww === "espaco_festivo" ? (
                                                        <span>Editor premium com galeria, comodidades, diárias e descontos.</span>
                                                    ) : ww === "acomodacoes" ? (
                                                        <span>Múltiplas unidades com seleção premium.</span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {selectedWidget ? (
                            <div style={drawerWrap}>
                                <div style={drawer}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontWeight: 1000, color: themeSafe.title, fontSize: 13 }}>
                                                Editando: <span style={{ color: effectivePrimary }}>{human(selectedWidget)}</span>
                                            </div>
                                            <div style={{ fontSize: 12, opacity: 0.75, color: themeSafe.text }}>{desc(selectedWidget)}</div>
                                        </div>

                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button onClick={() => setSelectedWidget(null)} style={tinyBtn}>
                                                Fechar
                                            </button>
                                        </div>
                                    </div>

                                    <Divider />

                                    {DrawerEditor ? (
                                        <DrawerEditor state={state} setState={setState} />
                                    ) : (
                                        <div style={hintBox}>
                                            <div style={{ fontWeight: 950 }}>Sem editor configurado</div>
                                            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                                                Este widget está permitido na página, mas ainda não tem plugin de edição registrado neste editor-base.
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <div style={{ marginTop: 12, fontSize: 12, opacity: 0.72, textAlign: "center" }}>
                        Dica: adicione widgets na esquerda, clique na prévia para editar e salve no Neon ⭐
                    </div>
                </div>
            </div>
        </div>
    );
}

/* =======================
STYLES
======================= */

const screen: React.CSSProperties = {
    minHeight: "100vh",
    background:
        "radial-gradient(1200px 600px at 20% 0%, rgba(34,197,94,0.14) 0%, rgba(0,0,0,0) 60%), radial-gradient(900px 500px at 90% 10%, rgba(59,130,246,0.10) 0%, rgba(0,0,0,0) 60%), linear-gradient(180deg, #050807 0%, #070B0A 35%, #060908 100%)",
    color: "white",
};

const topbar: React.CSSProperties = {
    position: "sticky",
    top: 0,
    zIndex: 30,
    backdropFilter: "blur(14px)",
    background: "rgba(8,10,9,0.62)",
    borderBottom: "1px solid rgba(255,255,255,0.10)",
    padding: "14px 16px",
    display: "flex",
    justifyContent: "space-between",
    gap: 14,
    alignItems: "center",
    flexWrap: "wrap",
};

const brandMark: React.CSSProperties = {
    display: "grid",
    gap: 2,
    padding: "10px 12px",
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
};

const toastRow: React.CSSProperties = {
    padding: "10px 16px",
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
};

const toastOk: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    background: "rgba(34,197,94,0.12)",
    border: "1px solid rgba(34,197,94,0.22)",
    fontWeight: 900,
    fontSize: 12,
};

const toastErr: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    background: "rgba(248,113,113,0.12)",
    border: "1px solid rgba(248,113,113,0.22)",
    fontWeight: 900,
    fontSize: 12,
};

const layout: React.CSSProperties = {
    maxWidth: 1500,
    margin: "0 auto",
    padding: "16px",
    display: "grid",
    gridTemplateColumns: "420px 1fr",
    gap: 14,
    minWidth: 0,
};

const sidebar: React.CSSProperties = {
    display: "grid",
    gap: 12,
    position: "sticky",
    top: 86,
    alignSelf: "start",
    minWidth: 0,
};

const main: React.CSSProperties = {
    minWidth: 0,
};

const mainTopGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(320px, 1fr))",
    gap: 12,
    minWidth: 0,
};

const card: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    padding: 14,
    boxShadow: "0 16px 60px rgba(0,0,0,0.35)",
    minWidth: 0,
};

const sectionBlock: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    padding: 14,
    boxShadow: "0 16px 60px rgba(0,0,0,0.35)",
    minWidth: 0,
};

const cardTitleRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
};

const chipsWrap: React.CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
};

const chipAdd: React.CSSProperties = {
    padding: "8px 10px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.20)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
};

const listItem: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.16)",
    padding: 12,
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
    minWidth: 0,
};

const iconBtn: React.CSSProperties = {
    width: 32,
    height: 32,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    cursor: "pointer",
    fontWeight: 1000,
};

const iconBtnDanger: React.CSSProperties = {
    ...iconBtn,
    border: "1px solid rgba(248,113,113,0.24)",
    background: "rgba(248,113,113,0.12)",
};

const previewShell: React.CSSProperties = {
    borderRadius: 18,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
    padding: 14,
    boxShadow: "0 16px 60px rgba(0,0,0,0.35)",
    minWidth: 0,
};

const heroPreview: React.CSSProperties = {
    position: "relative",
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.30)",
    minHeight: 220,
    padding: 18,
    overflow: "hidden",
};

const heroOverlay: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background: "linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.70) 100%)",
    zIndex: 1,
};

const widgetTile: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.16)",
    padding: 12,
    cursor: "pointer",
    minWidth: 0,
};

const drawerWrap: React.CSSProperties = {
    position: "fixed",
    right: 18,
    bottom: 18,
    zIndex: 40,
    width: 560,
    maxWidth: "calc(100vw - 24px)",
};

const drawer: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(10,12,11,0.78)",
    backdropFilter: "blur(18px)",
    boxShadow: "0 22px 90px rgba(0,0,0,0.55)",
    padding: 14,
    maxHeight: "76vh",
    overflow: "auto",
};

const tinyBtn: React.CSSProperties = {
    padding: "8px 10px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
};

const tinyDanger: React.CSSProperties = {
    ...tinyBtn,
    border: "1px solid rgba(248,113,113,0.26)",
    background: "rgba(248,113,113,0.12)",
};

const hintBox: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 12,
};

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

const chipStyle: React.CSSProperties = {
    display: "flex",
    gap: 10,
    alignItems: "center",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.20)",
    minWidth: 0,
};

const filePreviewBox: React.CSSProperties = {
    minHeight: 120,
    borderRadius: 16,
    border: "1px dashed rgba(255,255,255,0.18)",
    background: "rgba(0,0,0,0.18)",
    display: "grid",
    placeItems: "center",
    overflow: "hidden",
    padding: 10,
};

const calendarPreviewBtn: React.CSSProperties = {
    width: 32,
    height: 32,
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.10)",
    cursor: "pointer",
    fontWeight: 1000,
};
