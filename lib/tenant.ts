// lib/tenant.ts
import { getTenantBySlug, type Segmento, type TenantConfig } from "@/data/demoTenants";

export type TenantBrand = {
    logoUrl: string | null;
    bgUrl: string | null;
    primaryColor: string | null;
    logoX: number | null;
    logoY: number | null;
    logoSize: number | null;
};

export type TenantDbResponse = {
    tenant: {
        id: string;
        name: string;
        slug: string;
        themeJson: any | null;
        siteConfigJson: any | null;
        brand?: TenantBrand;
    };
};

export type TenantResolved = {
    slug: string;
    name?: string;
    segmento: Segmento;
    siteConfigJson?: any;
    raw?: TenantDbResponse["tenant"];
};

function normalizeSegmento(v: any): Segmento {
    const s = String(v ?? "").trim().toLowerCase();
    if (s === "barbearia") return "barbearia";
    if (s === "odonto") return "odonto";
    if (s === "casa_festas") return "casa_festas";
    if (s === "salao") return "salao";
    return "barbearia";
}

export async function loadTenantBySlug(slug: string): Promise<TenantResolved> {
    // 1) tenta Neon via API pública
    try {
        const res = await fetch(`/api/public/tenant/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (res.ok) {
            const data = (await res.json()) as TenantDbResponse;
            const t = data?.tenant;

            const site = t?.siteConfigJson ?? {};
            const segmento = normalizeSegmento(site?.segmento);

            return {
                slug,
                name: t?.name ?? slug,
                segmento,
                siteConfigJson: site,
                raw: t,
            };
        }
    } catch {
        // fallback
    }

    // 2) fallback demoTenants
    const demo = getTenantBySlug(slug) as TenantConfig | null;

    return {
        slug,
        name: demo?.nome ?? slug,
        segmento: normalizeSegmento(demo?.segmento ?? "barbearia"),
        siteConfigJson: demo ?? null,
        raw: undefined,
    };
}