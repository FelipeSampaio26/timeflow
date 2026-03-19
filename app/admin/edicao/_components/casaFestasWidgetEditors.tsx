"use client";

import React from "react";

import type { CommonState } from "./EditorBasetypes";
/* =========================
TIPOS
========================= */

export type GalleryConfig = {
    images?: string[];
};

export type PricingDiscount = {
    nights: number;
    percent: number;
};

export type PricingConfig = {
    basePricePerNight?: number;
    checkInFrom?: string;
    checkOutUntil?: string;
    discounts?: PricingDiscount[];
};

export type FestiveHeroConfig = {
    eyebrow?: string;
    headline?: string;
    subheadline?: string;
};



export type AmenityItem = {
    id: string;
    name: string;
    icon?: string;
    enabled?: boolean;
};

export type LocationConfig = {
    address?: string;
    mapsUrl?: string;
    imageUrl?: string;
};

export type HeroTextStyle = {
    text?: string;
    color?: string;
    align?: "left" | "center" | "right";
    fontSize?: number;
};

export type HeroConfig = {
    eyebrow?: HeroTextStyle;
    headline?: HeroTextStyle;
    subheadline?: HeroTextStyle;
    heroImageUrl?: string;
};

export type FestiveSpaceConfig = {
    enabled?: boolean;
    title?: string;
    description?: string;
    hero?: HeroConfig;
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];

    location?: LocationConfig;
};

export type AccommodationUnit = {
    id: string;
    name?: string;
    active?: boolean;
    description?: string;
    gallery?: GalleryConfig;
    pricing?: PricingConfig;
    amenities?: AmenityItem[];
};

export type AccommodationsConfig = {
    enabled?: boolean;
    title?: string;
    description?: string;
    hero?: HeroConfig;
    units?: AccommodationUnit[];

    location?: LocationConfig;
};

type Props = {
    festiveSpace?: FestiveSpaceConfig;
    accommodations?: AccommodationsConfig;
    onChangeFestiveSpace: (next: FestiveSpaceConfig) => void;
    onChangeAccommodations: (next: AccommodationsConfig) => void;
};

/* =========================
CATÁLOGO DE COMODIDADES
========================= */

const AMENITIES_CATALOG: AmenityItem[] = [
    { id: "wifi", name: "Wi-Fi", icon: "📶" },
    { id: "tv", name: "TV", icon: "📺" },
    { id: "pets", name: "Permitido animais", icon: "🐶" },
    { id: "parking", name: "Estacionamento gratuito", icon: "🚗" },
    { id: "kitchen", name: "Cozinha", icon: "🍳" },
    { id: "sound", name: "Som", icon: "🎵" },
    { id: "pool", name: "Piscina", icon: "🏊" },
    { id: "air", name: "Ar-condicionado", icon: "❄️" },
    { id: "sauna", name: "Sauna", icon: "♨️" },
    { id: "bbq", name: "Churrasqueira", icon: "🔥" },
    { id: "garden", name: "Jardim", icon: "🌿" },
    { id: "games", name: "Área de jogos", icon: "🎮" },
    { id: "party-room", name: "Salão de festas", icon: "🎉" },
    { id: "bar", name: "Bar", icon: "🍸" },
    { id: "security", name: "Segurança", icon: "🛡️" },
];

/* =========================
HELPERS
========================= */

function safeStr(v: any) {
    return String(v ?? "");
}

function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function pickImageFile(
    event: React.ChangeEvent<HTMLInputElement>,
    onDone: (dataUrl: string) => void
) {
    const file = event.target.files?.[0];
    if (!file) return;

    const dataUrl = await readFileAsDataUrl(file);
    onDone(dataUrl);

    event.target.value = "";
}

function clampInt(v: any, fallback: number, min: number, max: number) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
}

function clampFontSize(v: any, fallback: number, min = 10, max = 80) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
}

function normalizeHeroTextStyle(
    input?: HeroTextStyle,
    fallbackText = "",
    fallbackColor = "#FFFFFF",
    fallbackAlign: "left" | "center" | "right" = "left",
    fallbackFontSize = 16
): HeroTextStyle {
    return {
        text: safeStr(input?.text) || fallbackText,
        color: safeStr(input?.color) || fallbackColor,
        align:
            input?.align === "center" || input?.align === "right"
                ? input.align
                : fallbackAlign,
        fontSize: clampFontSize(input?.fontSize, fallbackFontSize, 10, 80),
    };
}

function uid(prefix = "id") {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeAmenities(list?: AmenityItem[]) {
    const map = new Map<string, AmenityItem>();

    for (const item of AMENITIES_CATALOG) {
        map.set(item.id, {
            ...item,
            enabled: false,
        });
    }

    for (const item of list ?? []) {
        const current = map.get(item.id);
        map.set(item.id, {
            ...(current ?? {}),
            ...item,
            id: item.id,
            name: item.name || current?.name || "Comodidade",
            enabled: item.enabled !== false,
        });
    }

    return Array.from(map.values());
}

function normalizeFestiveSpace(input?: FestiveSpaceConfig): FestiveSpaceConfig {
    return {
        enabled: input?.enabled === true,
        title: safeStr(input?.title),
        description: safeStr(input?.description),

        hero: {
            eyebrow: normalizeHeroTextStyle(
                input?.hero?.eyebrow,
                "",
                "#FFFFFF",
                "left",
                14
            ),
            headline: normalizeHeroTextStyle(
                input?.hero?.headline,
                "",
                "#FFFFFF",
                "left",
                40
            ),
            subheadline: normalizeHeroTextStyle(
                input?.hero?.subheadline,
                "",
                "#FFFFFF",
                "left",
                18
            ),
            heroImageUrl: safeStr(input?.hero?.heroImageUrl),
        },

        gallery: {
            images: Array.isArray(input?.gallery?.images) ? input!.gallery!.images! : [""],
        },
        pricing: {
            basePricePerNight: Number(input?.pricing?.basePricePerNight ?? 0),
            checkInFrom: safeStr(input?.pricing?.checkInFrom || "14:00"),
            checkOutUntil: safeStr(input?.pricing?.checkOutUntil || "12:00"),
            discounts: Array.isArray(input?.pricing?.discounts)
                ? input!.pricing!.discounts!.slice(0, 2).map((d) => ({
                    nights: clampInt(d?.nights, 1, 1, 60),
                    percent: clampInt(d?.percent, 0, 0, 100),
                }))
                : [],
        },
        amenities: normalizeAmenities(input?.amenities),

        location: {
            address: safeStr(input?.location?.address),
            mapsUrl: safeStr(input?.location?.mapsUrl),
            imageUrl: safeStr(input?.location?.imageUrl),
        },

    };
}

function normalizeUnit(input?: AccommodationUnit): AccommodationUnit {
    return {
        id: safeStr(input?.id) || uid("unit"),
        name: safeStr(input?.name),
        active: input?.active !== false,
        description: safeStr(input?.description),
        gallery: {
            images: Array.isArray(input?.gallery?.images) ? input!.gallery!.images! : [""],
        },
        pricing: {
            basePricePerNight: Number(input?.pricing?.basePricePerNight ?? 0),
            checkInFrom: safeStr(input?.pricing?.checkInFrom || "14:00"),
            checkOutUntil: safeStr(input?.pricing?.checkOutUntil || "12:00"),
            discounts: Array.isArray(input?.pricing?.discounts)
                ? input!.pricing!.discounts!.slice(0, 2).map((d) => ({
                    nights: clampInt(d?.nights, 1, 1, 60),
                    percent: clampInt(d?.percent, 0, 0, 100),
                }))
                : [],
        },
        amenities: normalizeAmenities(input?.amenities),
    };
}

function normalizeAccommodations(input?: AccommodationsConfig): AccommodationsConfig {
    return {
        enabled: input?.enabled === true,
        title: safeStr(input?.title),

        hero: {
            eyebrow: normalizeHeroTextStyle(
                input?.hero?.eyebrow,
                "",
                "#FFFFFF",
                "left",
                14
            ),
            headline: normalizeHeroTextStyle(
                input?.hero?.headline,
                "",
                "#FFFFFF",
                "left",
                40
            ),
            subheadline: normalizeHeroTextStyle(
                input?.hero?.subheadline,
                "",
                "#FFFFFF",
                "left",
                18
            ),
            heroImageUrl: safeStr(input?.hero?.heroImageUrl),


        },

        location: {
            address: safeStr(input?.location?.address),
            mapsUrl: safeStr(input?.location?.mapsUrl),
            imageUrl: safeStr(input?.location?.imageUrl),
        },

        units: Array.isArray(input?.units) && input!.units!.length > 0
            ? input!.units!.map(normalizeUnit)
            : [normalizeUnit()],
    };
}
/* =========================
COMPONENTE PRINCIPAL
========================= */

export default function CasaFestaWidgetsEditors({
    festiveSpace,
    accommodations,
    onChangeFestiveSpace,
    onChangeAccommodations,
}: Props) {
    const fs = normalizeFestiveSpace(festiveSpace);
    const acc = normalizeAccommodations(accommodations);

    return (
        <div style={{ display: "grid", gap: 16 }}>
            <FestiveSpaceEditor
                value={fs}
                onChange={onChangeFestiveSpace}
            />

            <AccommodationsEditor
                value={acc}
                onChange={onChangeAccommodations}
            />
        </div>
    );
}

/* =========================
EDITOR: ESPAÇO FESTIVO
========================= */

function FestiveSpaceEditor({
    value,
    onChange,
}: {
    value: FestiveSpaceConfig;
    onChange: (next: FestiveSpaceConfig) => void;
}) {
    function patch(partial: Partial<FestiveSpaceConfig>) {
        onChange({
            ...value,
            ...partial,
        });
    }

    function patchPricing(partial: Partial<PricingConfig>) {
        patch({
            pricing: {
                ...value.pricing,
                ...partial,
            },
        });
    }

    function patchHero(partial: Partial<HeroConfig>) {
        patch({
            hero: {
                ...(value.hero ?? {}),
                ...partial,
            },
        });
    }

    function updateGallery(index: number, url: string) {
        const next = [...(value.gallery?.images ?? [""])];
        next[index] = url;
        patch({
            gallery: { images: next },
        });
    }

    function addGalleryImage() {
        patch({
            gallery: {
                images: [...(value.gallery?.images ?? []), ""],
            },
        });
    }

    function removeGalleryImage(index: number) {
        const next = [...(value.gallery?.images ?? [])];
        next.splice(index, 1);
        patch({
            gallery: {
                images: next.length ? next : [""],
            },
        });
    }

    function setDiscount(index: number, field: "nights" | "percent", raw: string) {
        const next = [...(value.pricing?.discounts ?? [])];
        while (next.length <= index) {
            next.push({ nights: 1, percent: 0 });
        }

        next[index] = {
            ...next[index],
            [field]: clampInt(raw, field === "nights" ? 1 : 0, field === "nights" ? 1 : 0, field === "nights" ? 60 : 100),
        };

        patchPricing({ discounts: next.slice(0, 2) });
    }

    function removeDiscount(index: number) {
        const next = [...(value.pricing?.discounts ?? [])];
        next.splice(index, 1);
        patchPricing({ discounts: next });
    }

    function addDiscount() {
        const current = [...(value.pricing?.discounts ?? [])];
        if (current.length >= 2) return;
        current.push({ nights: 1, percent: 0 });
        patchPricing({ discounts: current });
    }

    function toggleAmenity(id: string) {
        const next = normalizeAmenities(value.amenities).map((item) =>
            item.id === id ? { ...item, enabled: !item.enabled } : item
        );
        patch({ amenities: next });
    }

    return (
        <SectionCard
            title="Espaço festivo"
            subtitle="Widget premium para casas e espaços de festa, inspirado no estilo de hospedagem."
        >
            <div style={grid2}>
                <ToggleField
                    label="Ativar widget"
                    checked={value.enabled === true}
                    onChange={(checked) => patch({ enabled: checked })}
                />

                <InputField
                    label="Título"
                    value={value.title ?? ""}
                    onChange={(v) => patch({ title: v })}
                    placeholder="Ex.: Espaço Festivo"
                />
                <SubSection title="Localização do espaço">
                    <div style={{ display: "grid", gap: 10 }}>
                        <InputField
                            label="Endereço"
                            value={value.location?.address ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        address: v,
                                    },
                                })
                            }
                        />

                        <InputField
                            label="Link do Google Maps"
                            value={value.location?.mapsUrl ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        mapsUrl: v,
                                    },
                                })
                            }
                            placeholder="https://maps.google.com/..."
                        />

                        <ImagePickerField
                            label="Imagem do mapa"
                            value={value.location?.imageUrl ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        imageUrl: v,
                                    },
                                })
                            }
                        />
                    </div>
                </SubSection>

            </div>

            <TextAreaField
                label="Descrição do local"
                value={value.description ?? ""}
                onChange={(v) => patch({ description: v })}
                placeholder="Descreva o ambiente, diferenciais, clima do local, regras, estrutura..."
                rows={5}
            />

            <SubSection title="Textos e imagem da capa premium">
                <div style={{ display: "grid", gap: 12 }}>
                    <HeroTextStyleEditor
                        label="Selo pequeno acima do título"
                        value={value.hero?.eyebrow}
                        onChange={(next) => patchHero({ eyebrow: next })}
                    />

                    <HeroTextStyleEditor
                        label="Frase principal da capa"
                        value={value.hero?.headline}
                        onChange={(next) => patchHero({ headline: next })}
                        multiline
                    />

                    <HeroTextStyleEditor
                        label="Frase de apoio / slogan"
                        value={value.hero?.subheadline}
                        onChange={(next) => patchHero({ subheadline: next })}
                        multiline
                    />

                    <ImagePickerField
                        label="Imagem da hero premium"
                        value={value.hero?.heroImageUrl ?? ""}
                        onChange={(v) => patchHero({ heroImageUrl: v })}
                    />
                </div>
            </SubSection>

            <SubSection title="Galeria de fotos">
                <div style={{ display: "grid", gap: 8 }}>
                    {(value.gallery?.images ?? []).map((img, index) => (
                        <div
                            key={`festive_img_${index}`}
                            style={{
                                display: "grid",
                                gap: 10,
                                padding: 10,
                                borderRadius: 14,
                                border: "1px solid rgba(255,255,255,0.08)",
                                background: "rgba(255,255,255,0.03)",
                            }}
                        >
                            {img ? (
                                <div
                                    style={{
                                        width: "100%",
                                        maxWidth: 320,
                                        height: 180,
                                        borderRadius: 12,
                                        overflow: "hidden",
                                        border: "1px solid rgba(255,255,255,0.12)",
                                    }}
                                >
                                    <img
                                        src={img}
                                        alt={`Imagem ${index + 1}`}
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            objectFit: "cover",
                                            display: "block",
                                        }}
                                    />
                                </div>
                            ) : null}

                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <label style={ghostBtn}>
                                    Escolher arquivo
                                    <input
                                        type="file"
                                        accept="image/*"
                                        style={{ display: "none" }}
                                        onChange={(e) => pickImageFile(e, (dataUrl) => updateGallery(index, dataUrl))}
                                    />
                                </label>

                                <button type="button" onClick={() => removeGalleryImage(index)} style={dangerBtn}>
                                    Remover
                                </button>
                            </div>
                        </div>
                    ))}

                    <button type="button" onClick={addGalleryImage} style={ghostBtn}>
                        + Adicionar foto
                    </button>
                </div>
            </SubSection>

            <SubSection title="Preço e estadia">
                <div style={grid3}>
                    <NumberField
                        label="Preço por diária"
                        value={Number(value.pricing?.basePricePerNight ?? 0)}
                        onChange={(v) => patchPricing({ basePricePerNight: Number(v) })}
                    />

                    <InputField
                        label="Check-in"
                        value={value.pricing?.checkInFrom ?? "14:00"}
                        onChange={(v) => patchPricing({ checkInFrom: v })}
                        placeholder="14:00"
                    />

                    <InputField
                        label="Check-out"
                        value={value.pricing?.checkOutUntil ?? "12:00"}
                        onChange={(v) => patchPricing({ checkOutUntil: v })}
                        placeholder="12:00"
                    />
                </div>

                <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                    <div style={miniTitle}>Descontos por quantidade de diárias</div>

                    {(value.pricing?.discounts ?? []).map((discount, index) => (
                        <div key={`festive_discount_${index}`} style={gridDiscount}>
                            <NumberField
                                label={`Qtd. de diárias ${index + 1}`}
                                value={discount.nights}
                                onChange={(v) => setDiscount(index, "nights", v)}
                            />

                            <NumberField
                                label={`Desconto % ${index + 1}`}
                                value={discount.percent}
                                onChange={(v) => setDiscount(index, "percent", v)}
                            />

                            <button type="button" onClick={() => removeDiscount(index)} style={dangerBtn}>
                                Remover
                            </button>
                        </div>
                    ))}

                    <button type="button" onClick={addDiscount} disabled={(value.pricing?.discounts ?? []).length >= 2} style={ghostBtn}>
                        + Adicionar desconto
                    </button>
                </div>
            </SubSection>

            <SubSection title="O que o lugar oferece">
                <div style={amenitiesGrid}>
                    {normalizeAmenities(value.amenities).map((item) => {
                        const active = item.enabled === true;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => toggleAmenity(item.id)}
                                style={{
                                    ...amenityBtn,
                                    ...(active ? amenityBtnActive : null),
                                }}
                            >
                                <span style={{ fontSize: 18 }}>{item.icon ?? "•"}</span>
                                <span>{item.name}</span>
                            </button>
                        );
                    })}
                </div>
            </SubSection>
        </SectionCard>
    );
}

/* =========================
EDITOR: ACOMODAÇÕES
========================= */

function AccommodationsEditor({
    value,
    onChange,
}: {
    value: AccommodationsConfig;
    onChange: (next: AccommodationsConfig) => void;
}) {
    function patch(partial: Partial<AccommodationsConfig>) {
        onChange({
            ...value,
            ...partial,
        });
    }

    function patchHero(partial: Partial<HeroConfig>) {
        patch({
            hero: {
                ...(value.hero ?? {}),
                ...partial,
            },
        });
    }

    function updateUnit(index: number, nextUnit: AccommodationUnit) {
        const next = [...(value.units ?? [])];
        next[index] = nextUnit;
        patch({ units: next });
    }

    function addUnit() {
        patch({
            units: [...(value.units ?? []), normalizeUnit()],
        });
    }

    function removeUnit(index: number) {
        const next = [...(value.units ?? [])];
        next.splice(index, 1);
        patch({
            units: next.length ? next : [normalizeUnit()],
        });
    }

    return (
        <SectionCard
            title="Acomodações"
            subtitle="Widget pensado para pousadas, chácaras e hospedagens com mais de uma unidade."
        >
            <div style={grid2}>
                <ToggleField
                    label="Ativar widget"
                    checked={value.enabled === true}
                    onChange={(checked) => patch({ enabled: checked })}
                />

                <InputField
                    label="Título"
                    value={value.title ?? ""}
                    onChange={(v) => patch({ title: v })}
                    placeholder="Ex.: Acomodações"
                />

                <SubSection title="Localização do espaço">
                    <div style={{ display: "grid", gap: 10 }}>
                        <InputField
                            label="Endereço"
                            value={value.location?.address ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        address: v,
                                    },
                                })
                            }
                        />

                        <InputField
                            label="Link do Google Maps"
                            value={value.location?.mapsUrl ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        mapsUrl: v,
                                    },
                                })
                            }
                            placeholder="https://maps.google.com/..."
                        />

                        <ImagePickerField
                            label="Imagem do mapa"
                            value={value.location?.imageUrl ?? ""}
                            onChange={(v) =>
                                patch({
                                    location: {
                                        ...(value.location ?? {}),
                                        imageUrl: v,
                                    },
                                })
                            }
                        />
                    </div>
                </SubSection>

            </div>

            <TextAreaField
                label="Descrição do local"
                value={value.description ?? ""}
                onChange={(v) => patch({ description: v })}
                placeholder="Descreva o ambiente, diferenciais, clima do local, regras, estrutura..."
                rows={5}
            />

            <SubSection title="Textos e imagem da capa premium">
                <div style={{ display: "grid", gap: 12 }}>
                    <HeroTextStyleEditor
                        label="Selo pequeno acima do título"
                        value={value.hero?.eyebrow}
                        onChange={(next) => patchHero({ eyebrow: next })}
                    />

                    <HeroTextStyleEditor
                        label="Frase principal da capa"
                        value={value.hero?.headline}
                        onChange={(next) => patchHero({ headline: next })}
                        multiline
                    />

                    <HeroTextStyleEditor
                        label="Frase de apoio / slogan"
                        value={value.hero?.subheadline}
                        onChange={(next) => patchHero({ subheadline: next })}
                        multiline
                    />

                    <ImagePickerField
                        label="Imagem da hero premium"
                        value={value.hero?.heroImageUrl ?? ""}
                        onChange={(v) => patchHero({ heroImageUrl: v })}
                    />
                </div>
            </SubSection>

            <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                {(value.units ?? []).map((unit, index) => (
                    <AccommodationUnitEditor
                        key={unit.id}
                        value={unit}
                        index={index}
                        onChange={(nextUnit) => updateUnit(index, nextUnit)}
                        onRemove={() => removeUnit(index)}
                    />
                ))}
            </div>

            <div style={{ marginTop: 12 }}>
                <button type="button" onClick={addUnit} style={ghostBtn}>
                    + Adicionar acomodação
                </button>
            </div>
        </SectionCard>
    );
}

function AccommodationUnitEditor({
    value,
    index,
    onChange,
    onRemove,
}: {
    value: AccommodationUnit;
    index: number;
    onChange: (next: AccommodationUnit) => void;
    onRemove: () => void;
}) {
    function patch(partial: Partial<AccommodationUnit>) {
        onChange({
            ...value,
            ...partial,
        });
    }

    function patchPricing(partial: Partial<PricingConfig>) {
        patch({
            pricing: {
                ...value.pricing,
                ...partial,
            },
        });
    }

    function updateGallery(index: number, url: string) {
        const next = [...(value.gallery?.images ?? [""])];
        next[index] = url;
        patch({
            gallery: { images: next },
        });
    }

    function addGalleryImage() {
        patch({
            gallery: {
                images: [...(value.gallery?.images ?? []), ""],
            },
        });
    }

    function removeGalleryImage(index: number) {
        const next = [...(value.gallery?.images ?? [])];
        next.splice(index, 1);
        patch({
            gallery: {
                images: next.length ? next : [""],
            },
        });
    }

    function setDiscount(index: number, field: "nights" | "percent", raw: string) {
        const next = [...(value.pricing?.discounts ?? [])];
        while (next.length <= index) {
            next.push({ nights: 1, percent: 0 });
        }

        next[index] = {
            ...next[index],
            [field]: clampInt(raw, field === "nights" ? 1 : 0, field === "nights" ? 1 : 0, field === "nights" ? 60 : 100),
        };

        patchPricing({ discounts: next.slice(0, 2) });
    }

    function removeDiscount(index: number) {
        const next = [...(value.pricing?.discounts ?? [])];
        next.splice(index, 1);
        patchPricing({ discounts: next });
    }

    function addDiscount() {
        const current = [...(value.pricing?.discounts ?? [])];
        if (current.length >= 2) return;
        current.push({ nights: 1, percent: 0 });
        patchPricing({ discounts: current });
    }

    function toggleAmenity(id: string) {
        const next = normalizeAmenities(value.amenities).map((item) =>
            item.id === id ? { ...item, enabled: !item.enabled } : item
        );
        patch({ amenities: next });
    }

    return (
        <div style={unitCard}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <div style={{ fontWeight: 900 }}>Acomodação {index + 1}</div>
                <button type="button" onClick={onRemove} style={dangerBtn}>
                    Remover
                </button>
            </div>

            <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
                <div style={grid2}>
                    <InputField
                        label="Nome da acomodação"
                        value={value.name ?? ""}
                        onChange={(v) => patch({ name: v })}
                        placeholder="Ex.: Chalé Luxo"
                    />

                    <ToggleField
                        label="Ativa"
                        checked={value.active !== false}
                        onChange={(checked) => patch({ active: checked })}
                    />
                </div>

                <TextAreaField
                    label="Descrição"
                    value={value.description ?? ""}
                    onChange={(v) => patch({ description: v })}
                    placeholder="Descreva a acomodação..."
                    rows={4}
                />

                <SubSection title="Galeria">
                    <div style={{ display: "grid", gap: 8 }}>
                        {(value.gallery?.images ?? []).map((img, i) => (
                            <div
                                key={`${value.id}_img_${i}`}
                                style={{
                                    display: "grid",
                                    gap: 10,
                                    padding: 10,
                                    borderRadius: 14,
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    background: "rgba(255,255,255,0.03)",
                                }}
                            >
                                {img ? (
                                    <div
                                        style={{
                                            width: "100%",
                                            maxWidth: 320,
                                            height: 180,
                                            borderRadius: 12,
                                            overflow: "hidden",
                                            border: "1px solid rgba(255,255,255,0.12)",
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
                                            }}
                                        />
                                    </div>
                                ) : null}

                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <label style={ghostBtn}>
                                        Escolher arquivo
                                        <input
                                            type="file"
                                            accept="image/*"
                                            style={{ display: "none" }}
                                            onChange={(e) => pickImageFile(e, (dataUrl) => updateGallery(i, dataUrl))}
                                        />
                                    </label>

                                    <button type="button" onClick={() => removeGalleryImage(i)} style={dangerBtn}>
                                        Remover
                                    </button>
                                </div>
                            </div>
                        ))}

                        <button type="button" onClick={addGalleryImage} style={ghostBtn}>
                            + Adicionar foto
                        </button>
                    </div>
                </SubSection>

                <SubSection title="Preço e estadia">
                    <div style={grid3}>
                        <NumberField
                            label="Preço por diária"
                            value={Number(value.pricing?.basePricePerNight ?? 0)}
                            onChange={(v) => patchPricing({ basePricePerNight: Number(v) })}
                        />

                        <InputField
                            label="Check-in"
                            value={value.pricing?.checkInFrom ?? "14:00"}
                            onChange={(v) => patchPricing({ checkInFrom: v })}
                            placeholder="14:00"
                        />

                        <InputField
                            label="Check-out"
                            value={value.pricing?.checkOutUntil ?? "12:00"}
                            onChange={(v) => patchPricing({ checkOutUntil: v })}
                            placeholder="12:00"
                        />
                    </div>

                    <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                        <div style={miniTitle}>Descontos por diárias</div>

                        {(value.pricing?.discounts ?? []).map((discount, i) => (
                            <div key={`${value.id}_discount_${i}`} style={gridDiscount}>
                                <NumberField
                                    label={`Qtd. de diárias ${i + 1}`}
                                    value={discount.nights}
                                    onChange={(v) => setDiscount(i, "nights", v)}
                                />

                                <NumberField
                                    label={`Desconto % ${i + 1}`}
                                    value={discount.percent}
                                    onChange={(v) => setDiscount(i, "percent", v)}
                                />

                                <button type="button" onClick={() => removeDiscount(i)} style={dangerBtn}>
                                    Remover
                                </button>
                            </div>
                        ))}

                        <button type="button" onClick={addDiscount} disabled={(value.pricing?.discounts ?? []).length >= 2} style={ghostBtn}>
                            + Adicionar desconto
                        </button>
                    </div>
                </SubSection>

                <SubSection title="O que a acomodação oferece">
                    <div style={amenitiesGrid}>
                        {normalizeAmenities(value.amenities).map((item) => {
                            const active = item.enabled === true;
                            return (
                                <button
                                    key={`${value.id}_${item.id}`}
                                    type="button"
                                    onClick={() => toggleAmenity(item.id)}
                                    style={{
                                        ...amenityBtn,
                                        ...(active ? amenityBtnActive : null),
                                    }}
                                >
                                    <span style={{ fontSize: 18 }}>{item.icon ?? "•"}</span>
                                    <span>{item.name}</span>
                                </button>
                            );
                        })}
                    </div>
                </SubSection>
            </div>
        </div>
    );
}

function HeroTextStyleEditor({
    label,
    value,
    onChange,
    multiline = false,
}: {
    label: string;
    value?: HeroTextStyle;
    onChange: (next: HeroTextStyle) => void;
    multiline?: boolean;
}) {
    const current = normalizeHeroTextStyle(value);

    function patch(partial: Partial<HeroTextStyle>) {
        onChange({
            ...current,
            ...partial,
        });
    }

    return (
        <div style={subSection}>
            <div style={miniTitle}>{label}</div>

            <div style={{ display: "grid", gap: 12 }}>
                {multiline ? (
                    <TextAreaField
                        label="Texto"
                        value={current.text ?? ""}
                        onChange={(v) => patch({ text: v })}
                        rows={4}
                    />
                ) : (
                    <InputField
                        label="Texto"
                        value={current.text ?? ""}
                        onChange={(v) => patch({ text: v })}
                    />
                )}

                <div style={grid3}>
                    <label style={field}>
                        <span style={labelStyle}>Cor</span>

                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                            <input
                                type="color"
                                value={current.color ?? "#ffffff"}
                                onChange={(e) => patch({ color: e.target.value })}
                                style={{
                                    width: 44,
                                    height: 36,
                                    border: "none",
                                    background: "transparent",
                                    cursor: "pointer",
                                }}
                            />

                            <input
                                value={current.color ?? "#ffffff"}
                                onChange={(e) => patch({ color: e.target.value })}
                                style={{
                                    ...input,
                                    fontSize: 12,
                                }}
                            />
                        </div>
                    </label>

                    <label style={field}>
                        <span style={labelStyle}>Alinhamento</span>
                        <select
                            value={current.align ?? "left"}
                            onChange={(e) =>
                                patch({
                                    align: e.target.value as "left" | "center" | "right",
                                })
                            }
                            style={input}
                        >
                            <option value="left">Esquerda</option>
                            <option value="center">Centro</option>
                            <option value="right">Direita</option>
                        </select>
                    </label>

                    <NumberField
                        label="Tamanho da fonte"
                        value={Number(current.fontSize ?? 16)}
                        onChange={(v) => patch({ fontSize: clampFontSize(v, 16, 10, 80) })}
                    />
                </div>
            </div>
        </div>
    );
}

/* =========================
UI BASE
========================= */

function ImagePickerField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <label style={field}>
            <span style={labelStyle}>{label}</span>

            <div style={{ display: "grid", gap: 10 }}>
                {value ? (
                    <div
                        style={{
                            width: "100%",
                            maxWidth: 320,
                            height: 180,
                            borderRadius: 14,
                            overflow: "hidden",
                            border: "1px solid rgba(255,255,255,0.12)",
                            background: "rgba(255,255,255,0.04)",
                        }}
                    >
                        <img
                            src={value}
                            alt={label}
                            style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                display: "block",
                            }}
                        />
                    </div>
                ) : null}

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <label style={ghostBtn}>
                        Escolher arquivo
                        <input
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={(e) => pickImageFile(e, onChange)}
                        />
                    </label>

                    {value ? (
                        <button
                            type="button"
                            onClick={() => onChange("")}
                            style={dangerBtn}
                        >
                            Remover imagem
                        </button>
                    ) : null}
                </div>
            </div>
        </label>
    );
}

function SectionCard({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle?: string;
    children: React.ReactNode;
}) {
    return (
        <div style={sectionCard}>
            <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 20, fontWeight: 900 }}>{title}</div>
                {subtitle ? (
                    <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>{subtitle}</div>
                ) : null}
            </div>
            {children}
        </div>
    );
}

function SubSection({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div style={subSection}>
            <div style={miniTitle}>{title}</div>
            {children}
        </div>
    );
}

function InputField({
    label,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}) {
    return (
        <label style={field}>
            <span style={labelStyle}>{label}</span>
            <input
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                style={input}
            />
        </label>
    );
}

function NumberField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: number;
    onChange: (value: string) => void;
}) {
    return (
        <label style={field}>
            <span style={labelStyle}>{label}</span>
            <input
                type="number"
                value={Number.isFinite(value) ? value : 0}
                onChange={(e) => onChange(e.target.value)}
                style={input}
            />
        </label>
    );
}

function TextAreaField({
    label,
    value,
    onChange,
    placeholder,
    rows = 4,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    rows?: number;
}) {
    return (
        <label style={field}>
            <span style={labelStyle}>{label}</span>
            <textarea
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                rows={rows}
                style={textarea}
            />
        </label>
    );
}

function ToggleField({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <label style={{ ...field, justifyContent: "space-between", alignItems: "center" }}>
            <span style={labelStyle}>{label}</span>
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
        </label>
    );
}

/* =========================
STYLES
========================= */

const sectionCard: React.CSSProperties = {
    borderRadius: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 16,
    boxShadow: "0 18px 50px rgba(0,0,0,0.20)",
};

const subSection: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(0,0,0,0.12)",
    padding: 14,
    marginTop: 12,
};

const unitCard: React.CSSProperties = {
    borderRadius: 18,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.04)",
    padding: 14,
};

const field: React.CSSProperties = {
    display: "grid",
    gap: 6,
};

const labelStyle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 700,
    opacity: 0.9,
};

const input: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.20)",
    color: "white",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "inherit",
};

const textarea: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.20)",
    color: "white",
    outline: "none",
    resize: "vertical",
    boxSizing: "border-box",
    fontFamily: "inherit",
};

const row: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr auto",
    gap: 8,
};

const grid2: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0,1fr))",
    gap: 12,
};

const grid3: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0,1fr))",
    gap: 12,
};

const gridDiscount: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0,1fr)) auto",
    gap: 10,
    alignItems: "end",
};

const amenitiesGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 10,
};

const amenityBtn: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "12px 14px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    cursor: "pointer",
    fontWeight: 700,
    textAlign: "left",
};

const amenityBtnActive: React.CSSProperties = {
    border: "1px solid rgba(34,197,94,0.55)",
    background: "rgba(34,197,94,0.12)",
    boxShadow: "0 0 0 2px rgba(34,197,94,0.14) inset",
};

const miniTitle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 900,
    marginBottom: 10,
};

const ghostBtn: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.04)",
    color: "white",
    cursor: "pointer",
    fontWeight: 800,
};

const dangerBtn: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid rgba(248,113,113,0.25)",
    background: "rgba(248,113,113,0.10)",
    color: "white",
    cursor: "pointer",
    fontWeight: 800,
};

/* =========================
BRIDGE COM EDITOR BASE
========================= */

type DrawerEditorProps = {
    state: CommonState;
    setState: React.Dispatch<React.SetStateAction<CommonState>>;
};

function FestiveSpaceDrawerEditor({ state, setState }: DrawerEditorProps) {
    return (
        <FestiveSpaceEditor
            value={normalizeFestiveSpace((state.siteConfigJson as any)?.festiveSpace)}
            onChange={(next) =>
                setState((s) => ({
                    ...s,
                    siteConfigJson: {
                        ...(s.siteConfigJson ?? {}),
                        festiveSpace: next,
                    },
                }))
            }
        />
    );
}

function AccommodationsDrawerEditor({ state, setState }: DrawerEditorProps) {
    return (
        <AccommodationsEditor
            value={normalizeAccommodations((state.siteConfigJson as any)?.accommodations)}
            onChange={(next) =>
                setState((s) => ({
                    ...s,
                    siteConfigJson: {
                        ...(s.siteConfigJson ?? {}),
                        accommodations: next,
                    },
                }))
            }
        />
    );
}

export const casaFestasWidgetEditors = {
    espaco_festivo: FestiveSpaceDrawerEditor,
    acomodacoes: AccommodationsDrawerEditor,
};