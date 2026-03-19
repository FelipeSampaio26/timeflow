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

async function fileToDataUrl(file: File): Promise<string> {
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function getAdminKeyClient() {
    // ✅ prioriza o que normalmente você usa no DEV
    // (e mantém compatibilidade com os outros nomes)
    return (
        process.env.NEXT_PUBLIC_ADMIN_KEY_FOR_DEV ||
        process.env.NEXT_PUBLIC_TIMEFLOW_ADMIN_KEY ||
        process.env.NEXT_PUBLIC_ADMIN_KEY ||
        ""
    ).trim();
}

// ✅ client-side: segmento -> enum do banco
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

/* =======================
Labels/descrições (somente comuns)
======================= */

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
        slider_imagens: "Lista de URLs com intervalo e fade (transição suave).",
        termo: "Título + texto que expande ao clicar.",
        redes_sociais: "Instagram e TikTok via URL.",
        pagamento: "Mantido (Mercado Pago). No editor é só informativo.",
        localizacao: "Endereço + link Google Maps.",

        espaco_festivo: "Galeria, descrição, comodidades, diárias, check-in/check-out e descontos por quantidade de noites.",
        acomodacoes: "Cadastro de múltiplas unidades com fotos, descrição, comodidades, diárias e descontos.",
    };
    return map[String(w)] ?? "";
}

/* =======================
UI bits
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
    onChange,
    hint,
}: {
    label: string;
    value: string;
    onChange: (v: string | null) => void;
    hint?: string;
}) {
    const inputRef = useRef<HTMLInputElement | null>(null);

    async function handleFile(file?: File | null) {
        if (!file) return;
        const dataUrl = await fileToDataUrl(file);
        onChange(dataUrl);
    }

    return (
        <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>

            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <div style={uploadPreviewBox}>
                {value ? (
                    <img
                        src={value}
                        alt={label}
                        style={{
                            width: "100%",
                            height: 150,
                            objectFit: "cover",
                            borderRadius: 14,
                            display: "block",
                        }}
                    />
                ) : (
                    <div style={{ fontSize: 12, opacity: 0.72 }}>
                        Nenhuma imagem selecionada.
                    </div>
                )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    style={tinyBtn}
                >
                    Escolher arquivo
                </button>

                {value ? (
                    <button
                        type="button"
                        onClick={() => {
                            onChange(null);
                            if (inputRef.current) inputRef.current.value = "";
                        }}
                        style={tinyDanger}
                    >
                        Remover
                    </button>
                ) : null}
            </div>

            {hint ? <div style={{ fontSize: 12, opacity: 0.68 }}>{hint}</div> : null}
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

    // preserva o siteConfigJson do Neon para não apagar campos "exclusivos" ao salvar aqui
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

        const themeColors: ThemeColors = {
            primary: "#22c55e",
            text: "#E5E7EB",
            title: "#FFFFFF",
            secondary: "#0B1220",
            choicePay: "#22c55e",
            calendar: { number: "#E5E7EB", selected: "#22c55e" },
        };

        return {
            config: fallbackConfig,
            brand,
            themeColors,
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
                acanycommodations: {},
                customerGate: {
                    enabled: false,
                },
                products: {
                    enabled: false, // 👈 NOVO
                },
            } as any
        };
    });

    const [selectedWidget, setSelectedWidget] = useState<EditorWidget | null>(null);
    const [pagina, setPagina] = useState<number>(0);
    const [status, setStatus] = useState<string>("");
    const [loadingDb, setLoadingDb] = useState(false);
    const [dbErr, setDbErr] = useState("");

    const page = state.config.bookingFlow.pages[pagina];

    const effectivePrimary = useMemo(() => clampColor(state.themeColors.primary, "#22c55e"), [state.themeColors.primary]);
    const customerGateEnabled = !!state.siteConfigJson?.customerGate?.enabled;
    const productsEnabled = !!state.siteConfigJson?.products?.enabled;
    // ======= Preview styles =======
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

    /* =======================
    DB load/save
    ======================= */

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

            // ✅ evita "Unexpected end of JSON input"
            let data: any = null;
            try {
                data = await res.json();
            } catch {
                throw new Error(`Resposta inválida da API (não veio JSON). HTTP ${res.status}`);
            }

            if (!res.ok) {
                const err = (data as any)?.error;
                if (res.status === 404 && err === "TENANT_NOT_FOUND") {
                    setDbErr("");
                    setStatus("Tenant ainda não existe no Neon. Clique em Salvar (Neon) para criar ✅");
                    setTimeout(() => setStatus(""), 3500);
                    return;
                }
                throw new Error(err ?? `Falha ao carregar tenant (HTTP ${res.status})`);
            }

            const t = (data as any)?.tenant;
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

            const themeColorsFromDb = site && typeof site === "object" && site.themeColors ? site.themeColors : null;
            const customerFieldsFromDb = site && typeof site === "object" && site.customerFields ? site.customerFields : null;
            const sliderFromDb = site && typeof site === "object" && site.slider ? site.slider : null;
            const termsFromDb = site && typeof site === "object" && site.terms ? site.terms : null;
            const socialsFromDb = site && typeof site === "object" && site.socials ? site.socials : null;
            const locationFromDb = site && typeof site === "object" && site.location ? site.location : null;
            const notificationsFromDb = site && typeof site === "object" && site.notifications ? site.notifications : null;
            const textFromDb = site && typeof site === "object" && site.textWidget ? site.textWidget : null;

            // prioridade: brand primary -> themeColors.primary -> themeJson.primary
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
                        theme: { ...(prev.config.theme ?? {}), primary: pc || (prev.config.theme?.primary ?? "#22c55e") },
                    },
                };

                // themeColors
                if (themeColorsFromDb) {
                    next.themeColors = {
                        primary: clampColor(themeColorsFromDb?.primary, pc || "#22c55e"),
                        text: clampColor(themeColorsFromDb?.text, "#E5E7EB"),
                        title: clampColor(themeColorsFromDb?.title, "#FFFFFF"),
                        secondary: clampColor(themeColorsFromDb?.secondary, "#0B1220"),
                        choicePay: clampColor(themeColorsFromDb?.choicePay, clampColor(themeColorsFromDb?.primary, pc || "#22c55e")),
                        calendar: {
                            number: clampColor(themeColorsFromDb?.calendar?.number, "#E5E7EB"),
                            selected: clampColor(themeColorsFromDb?.calendar?.selected, clampColor(themeColorsFromDb?.primary, pc || "#22c55e")),
                        },
                    };
                } else {
                    next.themeColors = { ...prev.themeColors, primary: clampColor(pc || prev.themeColors.primary, "#22c55e") };
                }

                // customerFields
                if (customerFieldsFromDb) {
                    next.customerFields = {
                        cpfRequired: !!customerFieldsFromDb?.cpfRequired,
                        emailRequired: !!customerFieldsFromDb?.emailRequired,
                    };
                }

                // slider
                if (sliderFromDb) {
                    next.slider = {
                        images: Array.isArray(sliderFromDb?.images) ? sliderFromDb.images.map((x: any) => safeStr(x)).filter(Boolean) : [],
                        intervalMs: Number.isFinite(Number(sliderFromDb?.intervalMs)) ? Number(sliderFromDb.intervalMs) : 3500,
                        fadeMs: Number.isFinite(Number(sliderFromDb?.fadeMs)) ? Number(sliderFromDb.fadeMs) : 450,
                    };
                }

                // terms
                if (termsFromDb) {
                    next.terms = { title: safeStr(termsFromDb?.title) || "Termos e condições", text: safeStr(termsFromDb?.text) || "" };
                }

                // socials
                if (socialsFromDb) {
                    next.socials = { instagram: safeStr(socialsFromDb?.instagram), tiktok: safeStr(socialsFromDb?.tiktok) };
                }

                // location
                if (locationFromDb) {
                    next.location = { address: safeStr(locationFromDb?.address), mapsUrl: safeStr(locationFromDb?.mapsUrl) };
                }

                // notifications
                if (notificationsFromDb) {
                    next.notifications = {
                        ownerEmail: safeStr(notificationsFromDb?.ownerEmail),
                        ownerWhatsapp: safeStr(notificationsFromDb?.ownerWhatsapp),
                        confirmationMessage: safeStr(notificationsFromDb?.confirmationMessage),
                    };
                }

                // text widget
                if (textFromDb) {
                    next.textWidget = {
                        mode: textFromDb?.mode === "text" ? "text" : "title",
                        content: safeStr(textFromDb?.content),
                        align: textFromDb?.align === "center" ? "center" : "left",
                    };
                }

                // brand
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

            const primary = clampColor(state.themeColors.primary, "#22c55e");

            const nextConfigToSave: TenantConfig = {
                ...state.config,
                segmento: normalizeSegmentoClient(schema.segmento),
                theme: { ...(state.config.theme ?? {}), primary },
            };

            // 🔒 preserva o JSON existente e só atualiza o que é do editor comum
            const siteConfigJson = {
                ...(siteRaw && typeof siteRaw === "object" ? siteRaw : {}),
                ...(state as any).siteConfigJson, // ✅ ADICIONE ESTA LINHA (logo após o siteRaw)
                bookingFlow: nextConfigToSave.bookingFlow,
                theme: nextConfigToSave.theme ?? null,
                segmento: normalizeSegmentoClient(schema.segmento),

                themeColors: {
                    primary,
                    text: clampColor(state.themeColors.text, "#E5E7EB"),
                    title: clampColor(state.themeColors.title, "#FFFFFF"),
                    secondary: clampColor(state.themeColors.secondary, "#0B1220"),
                    choicePay: clampColor(state.themeColors.choicePay, primary),
                    calendar: {
                        number: clampColor(state.themeColors.calendar?.number, "#E5E7EB"),
                        selected: clampColor(state.themeColors.calendar?.selected, primary),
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

            if (!res.ok) throw new Error((data as any)?.error ?? `Falha ao salvar (HTTP ${res.status})`);

            setState((s) => ({ ...s, config: nextConfigToSave, themeColors: { ...s.themeColors, primary } }));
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

        // reseta só o que é do editor comum
        setState((s) => ({
            ...s,
            config: { ...original, segmento: normalizeSegmentoClient(schema.segmento) },
            brand: { ...s.brand, logoUrl: null, bgUrl: null, primaryColor: original.theme.primary ?? "#22c55e", logoX: 24, logoY: 18, logoSize: 64 },
            themeColors: {
                primary: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
                text: "#E5E7EB",
                title: "#FFFFFF",
                secondary: "#0B1220",
                choicePay: clampColor(original.theme.primary ?? "#22c55e", "#22c55e"),
                calendar: { number: "#E5E7EB", selected: clampColor(original.theme.primary ?? "#22c55e", "#22c55e") },
            },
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
                customerGate: {
                    enabled: false,
                },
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
        // debug local (não mexe no Neon)
        saveTenantConfig(slug, state as any);
        setStatus("Salvo LOCAL ✅ (debug)");
        setTimeout(() => setStatus(""), 2000);
    }

    // widgets disponíveis (vêm do schema do editor)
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
                        <div style={{ fontWeight: 950, fontSize: 14, color: state.themeColors.title }}>
                            {state.config.nome}
                            <span style={{ opacity: 0.65, fontWeight: 800, marginLeft: 8 }}>({slug})</span>
                        </div>
                        <div style={{ fontSize: 12, opacity: 0.72, color: state.themeColors.text }}>
                            Editor premium (comum). Clique em um widget na prévia para editar.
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
                        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>Dica: pág 1 escolhas, pág 2 info, pág 3 dados/termos.</div>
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
                    <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.2fr 1fr", gap: 12, minWidth: 0 }}>
                        <div style={card}>
                            <div style={cardTitleRow}>
                                <div style={{ display: "grid", gap: 2 }}>
                                    <div style={{ fontWeight: 1000, fontSize: 13 }}>Fundo</div>
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Imagem de fundo do booking.</div>
                                </div>
                            </div>

                            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                                <FilePicker
                                    label="Imagem do fundo"
                                    value={state.brand.bgUrl ?? ""}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            brand: { ...s.brand, bgUrl: v?.trim() ? v.trim() : null },
                                        }))
                                    }
                                    hint="Escolha uma imagem direto do dispositivo."
                                />
                            </div>
                        </div>

                        <div style={card}>
                            <div style={cardTitleRow}>
                                <div style={{ display: "grid", gap: 2 }}>
                                    <div style={{ fontWeight: 1000, fontSize: 13 }}>Logo do estabelecimento</div>
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Imagem + posição e tamanho (px).</div>
                                </div>
                            </div>

                            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                                <FilePicker
                                    label="Logo"
                                    value={state.brand.logoUrl ?? ""}
                                    onChange={(v) =>
                                        setState((s) => ({
                                            ...s,
                                            brand: { ...s.brand, logoUrl: v?.trim() ? v.trim() : null },
                                        }))
                                    }
                                    hint="PNG com fundo transparente fica melhor."
                                />

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, minWidth: 0 }}>
                                    <Input
                                        label="X"
                                        value={String(state.brand.logoX ?? 24)}
                                        onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoX: toNumOrNull(v) ?? 0 } }))}
                                    />
                                    <Input
                                        label="Y"
                                        value={String(state.brand.logoY ?? 18)}
                                        onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoY: toNumOrNull(v) ?? 0 } }))}
                                    />
                                    <Input
                                        label="Tamanho"
                                        value={String(state.brand.logoSize ?? 64)}
                                        onChange={(v) => setState((s) => ({ ...s, brand: { ...s.brand, logoSize: toNumOrNull(v) ?? 64 } }))}
                                    />
                                </div>
                            </div>
                        </div>

                        <div style={card}>
                            <div style={cardTitleRow}>
                                <div style={{ display: "grid", gap: 2 }}>
                                    <div style={{ fontWeight: 1000, fontSize: 13 }}>Cores</div>
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Paleta (clean e profissional).</div>
                                </div>
                            </div>

                            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                                <ColorPicker label="Cor primária" value={state.themeColors.primary} onChange={(v) => setState((s) => ({ ...s, themeColors: { ...s.themeColors, primary: v } }))} />
                                <ColorPicker label="Cor de textos" value={state.themeColors.text} onChange={(v) => setState((s) => ({ ...s, themeColors: { ...s.themeColors, text: v } }))} />
                                <ColorPicker label="Cor de títulos" value={state.themeColors.title} onChange={(v) => setState((s) => ({ ...s, themeColors: { ...s.themeColors, title: v } }))} />
                                <ColorPicker label="Cor secundária (cards/base)" value={state.themeColors.secondary} onChange={(v) => setState((s) => ({ ...s, themeColors: { ...s.themeColors, secondary: v } }))} />
                                <ColorPicker label="Botões/seleções/pagamento" value={state.themeColors.choicePay} onChange={(v) => setState((s) => ({ ...s, themeColors: { ...s.themeColors, choicePay: v } }))} />
                            </div>
                        </div>
                    </div>

                    <div style={card}>
                        <div style={cardTitleRow}>
                            <div style={{ display: "grid", gap: 2 }}>
                                <div style={{ fontWeight: 1000, fontSize: 13 }}>Cadastro de clientes</div>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                    Quando ativado, o booking abre com CPF + cadastro antes do fluxo normal.
                                </div>
                            </div>
                        </div>

                        <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
                            <div
                                style={{
                                    borderRadius: 16,
                                    border: "1px solid rgba(255,255,255,0.10)",
                                    background: "rgba(0,0,0,0.16)",
                                    padding: 14,
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: 12,
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 950, color: customerGateEnabled ? effectivePrimary : "white" }}>
                                        Identificação por CPF
                                    </div>
                                    <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                                        Cliente entra com CPF ou faz cadastro com nome, CPF, endereço, e-mail, telefone e nascimento.
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setState((s) => ({
                                            ...s,
                                            siteConfigJson: {
                                                ...(s.siteConfigJson ?? {}),
                                                customerGate: {
                                                    ...(s.siteConfigJson?.customerGate ?? {}),
                                                    enabled: !s.siteConfigJson?.customerGate?.enabled,
                                                },
                                            },
                                        }))
                                    }
                                    style={{
                                        padding: "10px 14px",
                                        borderRadius: 999,
                                        border: customerGateEnabled
                                            ? "1px solid rgba(34,197,94,0.35)"
                                            : "1px solid rgba(255,255,255,0.14)",
                                        background: customerGateEnabled
                                            ? "rgba(34,197,94,0.18)"
                                            : "rgba(0,0,0,0.22)",
                                        color: customerGateEnabled ? "#dcfce7" : "white",
                                        fontWeight: 950,
                                        cursor: "pointer",
                                        minWidth: 120,
                                    }}
                                >
                                    {customerGateEnabled ? "Ativado ✅" : "Desativado"}
                                </button>
                            </div>

                            <div style={{ fontSize: 12, opacity: 0.72 }}>
                                Esse toggle salva em <b>siteConfigJson.customerGate.enabled</b> e será lido no booking da barbearia/odonto.
                            </div>
                        </div>
                    </div>

                    <div style={card}>
                        <div style={cardTitleRow}>
                            <div style={{ display: "grid", gap: 2 }}>
                                <div style={{ fontWeight: 1000, fontSize: 13 }}>Loja (produtos)</div>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                    Permite adicionar produtos ao agendamento (venda junto).
                                </div>
                            </div>
                        </div>

                        <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
                            <div
                                style={{
                                    borderRadius: 16,
                                    border: "1px solid rgba(255,255,255,0.10)",
                                    background: "rgba(0,0,0,0.16)",
                                    padding: 14,
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: 12,
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 950, color: productsEnabled ? effectivePrimary : "white" }}>
                                        Venda de produtos no booking
                                    </div>
                                    <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                                        Mostra produtos cadastrados no painel e permite adicionar ao pedido.
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setState((s) => ({
                                            ...s,
                                            siteConfigJson: {
                                                ...(s.siteConfigJson ?? {}),
                                                products: {
                                                    ...(s.siteConfigJson?.products ?? {}),
                                                    enabled: !s.siteConfigJson?.products?.enabled,
                                                },
                                            },
                                        }))
                                    }
                                    style={{
                                        padding: "10px 14px",
                                        borderRadius: 999,
                                        border: productsEnabled
                                            ? "1px solid rgba(34,197,94,0.35)"
                                            : "1px solid rgba(255,255,255,0.14)",
                                        background: productsEnabled
                                            ? "rgba(34,197,94,0.18)"
                                            : "rgba(0,0,0,0.22)",
                                        color: productsEnabled ? "#dcfce7" : "white",
                                        fontWeight: 950,
                                        cursor: "pointer",
                                        minWidth: 120,
                                    }}
                                >
                                    {productsEnabled ? "Ativado 🛒" : "Desativado"}
                                </button>
                            </div>

                            <div style={{ fontSize: 12, opacity: 0.72 }}>
                                Esse toggle salva em <b>siteConfigJson.products.enabled</b> e será lido no booking.
                            </div>
                        </div>
                    </div>

                    {/* Preview */}
                    <div style={{ marginTop: 12, position: "relative", minWidth: 0 }}>
                        <div style={previewShell}>
                            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                                <div style={{ display: "grid", gap: 2 }}>
                                    <div style={{ fontWeight: 1000, fontSize: 13 }}>Prévia da página {pagina + 1}</div>
                                    <div style={{ fontSize: 12, opacity: 0.75 }}>Clique em um widget abaixo para editar (abre painel).</div>
                                </div>

                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                    Booking: <b>/t/{slug}/booking</b>
                                </div>
                            </div>

                            <Divider />

                            {/* Hero Premium */}
                            <div style={{ ...heroPreviewPremium, ...previewBgStyle }}>
                                <div style={heroOverlayPremium} />
                                {state.brand.logoUrl ? <img src={state.brand.logoUrl} alt="logo" style={previewLogoStyle as any} /> : null}

                                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: 8 }}>
                                    <div style={heroBadgePreview}>
                                        <span style={heroBadgeDot(effectivePrimary)} />
                                        Prévia premium
                                    </div>

                                    {customerGateEnabled ? (
                                        <div
                                            style={{
                                                display: "inline-flex",
                                                width: "fit-content",
                                                alignItems: "center",
                                                gap: 8,
                                                padding: "8px 12px",
                                                borderRadius: 999,
                                                border: "1px solid rgba(34,197,94,0.28)",
                                                background: "rgba(34,197,94,0.14)",
                                                color: "#dcfce7",
                                                fontWeight: 900,
                                                fontSize: 12,
                                            }}
                                        >
                                            Cadastro por CPF ativado
                                        </div>
                                    ) : null}

                                    <div style={{ fontWeight: 1000, color: state.themeColors.title, fontSize: 24, lineHeight: 1.05 }}>
                                        {state.config.nome}
                                    </div>

                                    <div
                                        style={{
                                            opacity: 0.9,
                                            fontSize: 13,
                                            maxWidth: 520,
                                            color: state.themeColors.text,
                                            lineHeight: 1.5,
                                        }}
                                    >
                                        Fundo, logo, paleta e widgets em uma apresentação mais elegante e próxima do resultado final.
                                    </div>

                                    <div style={previewMiniStats}>
                                        <div style={previewMiniCard}>
                                            <div style={previewMiniLabel}>Etapa</div>
                                            <div style={previewMiniValue}>{pagina + 1}/3</div>
                                        </div>

                                        <div style={previewMiniCard}>
                                            <div style={previewMiniLabel}>Widgets</div>
                                            <div style={previewMiniValue}>{page.widgets.length}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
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
                                                    ...widgetTilePremium,
                                                    borderColor: isSel ? "rgba(34,197,94,0.40)" : "rgba(255,255,255,0.12)",
                                                    boxShadow: isSel
                                                        ? "0 0 0 3px rgba(34,197,94,0.14), 0 18px 40px rgba(0,0,0,0.18)"
                                                        : "0 12px 30px rgba(0,0,0,0.14)",
                                                }}
                                                onClick={() => setSelectedWidget(ww)}
                                                role="button"
                                                tabIndex={0}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                                                    <div style={{ minWidth: 0 }}>
                                                        <div style={{ fontWeight: 1000, color: isSel ? effectivePrimary : state.themeColors.title }}>{human(ww)}</div>
                                                        <div style={{ fontSize: 12, opacity: 0.78, marginTop: 4, color: state.themeColors.text }}>{desc(ww)}</div>
                                                    </div>

                                                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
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

                                                <div style={{ marginTop: 10, fontSize: 12, opacity: 0.72, color: state.themeColors.text }}>
                                                    {ww === "pagamento" ? (
                                                        <span>✅ Mercado Pago mantido (aqui é só informativo).</span>
                                                    ) : ww === "texto" ? (
                                                        <span>
                                                            Modo: <b>{state.textWidget.mode === "title" ? "Título" : "Texto"}</b> | alinhamento: {state.textWidget.align}
                                                        </span>
                                                    ) : ww === "slider_imagens" ? (
                                                        <span>
                                                            {state.slider.images.length} imagem(ns) | intervalo <b>{state.slider.intervalMs}ms</b> | fade <b>{state.slider.fadeMs}ms</b>
                                                        </span>
                                                    ) : ww === "espaco_festivo" ? (
                                                        <span>Editor premium de hospedagem/evento com galeria, comodidades, diárias e descontos.</span>
                                                    ) : ww === "acomodacoes" ? (
                                                        <span>Editor de múltiplas unidades com estrutura compacta e seleção premium.</span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Drawer */}
                        {selectedWidget ? (
                            <div style={drawerWrap}>
                                <div style={drawer}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontWeight: 1000, color: state.themeColors.title, fontSize: 13 }}>
                                                Editando: <span style={{ color: effectivePrimary }}>{human(selectedWidget)}</span>
                                            </div>
                                            <div style={{ fontSize: 12, opacity: 0.75, color: state.themeColors.text }}>{desc(selectedWidget)}</div>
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
                                                Este widget está permitido na página, mas não tem “plugin” de edição registrado neste editor-base.
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <div style={{ marginTop: 12, fontSize: 12, opacity: 0.72, textAlign: "center" }}>
                        Dica: adicione widgets na esquerda, clique na prévia para editar, e salve no Neon ⭐
                    </div>
                </div>
            </div>
        </div>
    );
}

/* =======================
Styles (premium glass)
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
    maxWidth: 1480,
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

const card: React.CSSProperties = {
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
    minHeight: 140,
    padding: 14,
    overflow: "hidden",
};

const heroOverlay: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.72) 100%)",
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
    width: 520,
    maxWidth: "calc(100vw - 24px)",
};

const drawer: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(10,12,11,0.78)",
    backdropFilter: "blur(18px)",
    boxShadow: "0 22px 90px rgba(0,0,0,0.55)",
    padding: 14,
    maxHeight: "70vh",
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

const uploadPreviewBox: React.CSSProperties = {
    minHeight: 120,
    borderRadius: 16,
    border: "1px dashed rgba(255,255,255,0.18)",
    background: "rgba(0,0,0,0.18)",
    display: "grid",
    placeItems: "center",
    overflow: "hidden",
    padding: 10,
};

const heroPreviewPremium: React.CSSProperties = {
    position: "relative",
    borderRadius: 22,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.30)",
    minHeight: 190,
    padding: 18,
    overflow: "hidden",
    boxShadow: "0 18px 44px rgba(0,0,0,0.24)",
};

const heroOverlayPremium: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background:
        "linear-gradient(180deg, rgba(0,0,0,0.24) 0%, rgba(0,0,0,0.46) 55%, rgba(0,0,0,0.76) 100%)",
    zIndex: 1,
};

const heroBadgePreview: React.CSSProperties = {
    display: "inline-flex",
    width: "fit-content",
    alignItems: "center",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.28)",
    color: "white",
    fontWeight: 900,
    fontSize: 12,
    backdropFilter: "blur(10px)",
};

function heroBadgeDot(color: string): React.CSSProperties {
    return {
        width: 8,
        height: 8,
        borderRadius: 999,
        background: color,
        boxShadow: `0 0 0 6px ${color}22`,
        flexShrink: 0,
    };
}

const previewMiniStats: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 140px))",
    gap: 10,
    marginTop: 6,
};

const previewMiniCard: React.CSSProperties = {
    borderRadius: 16,
    padding: "12px 14px",
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.22)",
    backdropFilter: "blur(10px)",
};

const previewMiniLabel: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 900,
    opacity: 0.66,
    textTransform: "uppercase",
    letterSpacing: 0.6,
};

const previewMiniValue: React.CSSProperties = {
    fontSize: 20,
    fontWeight: 1000,
    marginTop: 4,
};

const widgetTilePremium: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.16) 100%)",
    padding: 14,
    cursor: "pointer",
    minWidth: 0,
    transition: "all .18s ease",
};