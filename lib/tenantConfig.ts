import type { TenantConfig } from "@/data/demoTenants";

const key = (slug: string) => `timeflow:tenantConfig:${slug}`;

export function saveTenantConfig(slug: string, config: TenantConfig) {
    if (typeof window === "undefined") return;
    localStorage.setItem(key(slug), JSON.stringify(config));
}

export function loadTenantConfig(slug: string): TenantConfig | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(key(slug));
    if (!raw) return null;

    try {
        return JSON.parse(raw) as TenantConfig;
    } catch {
        return null;
    }
}

export function clearTenantConfig(slug: string) {
    if (typeof window === "undefined") return;
    localStorage.removeItem(key(slug));
}