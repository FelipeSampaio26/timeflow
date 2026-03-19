import fs from "fs";
import path from "path";

type TenantToken = {
    access_token: string;
    refresh_token: string;
    expires_at: number; // timestamp em ms
    user_id: string | number | null;
};

const g = globalThis as any;

// arquivo simples no projeto (dev)
const TOKENS_FILE = path.join(process.cwd(), ".timeflow-mp-tokens.json");

function readFromDisk(): Record<string, TenantToken> {
    try {
        if (!fs.existsSync(TOKENS_FILE)) return {};
        const raw = fs.readFileSync(TOKENS_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return {};
        return parsed as Record<string, TenantToken>;
    } catch {
        return {};
    }
}

function writeToDisk(all: Record<string, TenantToken>) {
    try {
        fs.writeFileSync(TOKENS_FILE, JSON.stringify(all, null, 2), "utf-8");
    } catch {
        // se falhar, seguimos só em memória
    }
}

// ✅ Map em memória + “backup” em disco
if (!g.__timeflowTenantTokens) {
    const initial = readFromDisk();
    const m = new Map<string, TenantToken>();
    Object.entries(initial).forEach(([k, v]) => m.set(k, v));
    g.__timeflowTenantTokens = m;
}

export const tenantTokens: Map<string, TenantToken> = g.__timeflowTenantTokens;

export function setTenantToken(tenantSlug: string, token: TenantToken) {
    tenantTokens.set(tenantSlug, token);

    // salva no disco
    const all: Record<string, TenantToken> = readFromDisk();
    all[tenantSlug] = token;
    writeToDisk(all);

    return token;
}

export function getTenantToken(tenantSlug: string) {
    const mem = tenantTokens.get(tenantSlug);
    if (mem) return mem;

    // fallback: tenta disco
    const all = readFromDisk();
    const disk = all[tenantSlug] ?? null;
    if (disk) tenantTokens.set(tenantSlug, disk);
    return disk;
}

export function clearTenantToken(tenantSlug: string) {
    tenantTokens.delete(tenantSlug);
    const all = readFromDisk();
    delete all[tenantSlug];
    writeToDisk(all);
}