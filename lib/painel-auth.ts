import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export type PainelAccessType = "admin" | "normal" | "master";
export type PainelRole = "admin" | "barber";

export type PainelSessionData = {
    memberId: string;
    tenantId: string;
    slug: string;
    name: string;
    login: string;
    role: PainelRole;
    type: PainelAccessType;
    photoUrl?: string;
};

const PAINEL_SESSION_COOKIE = "timeflow_painel_session";
const PAINEL_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 dias

function getSessionSecret() {
    const secret =
        process.env.PAINEL_SESSION_SECRET ||
        process.env.TIMEFLOW_ADMIN_KEY ||
        process.env.NEXTAUTH_SECRET ||
        "";

    if (!secret) {
        throw new Error(
            "PAINEL_SESSION_SECRET_MISSING: defina PAINEL_SESSION_SECRET no .env.local"
        );
    }

    return secret;
}

function toBase64Url(value: string) {
    return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value: string) {
    return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payloadBase64: string) {
    return createHmac("sha256", getSessionSecret())
        .update(payloadBase64)
        .digest("base64url");
}

function encodeSession(data: PainelSessionData) {
    const payloadBase64 = toBase64Url(JSON.stringify(data));
    const signature = signPayload(payloadBase64);
    return `${payloadBase64}.${signature}`;
}

function decodeSession(raw: string | undefined | null): PainelSessionData | null {
    try {
        if (!raw) return null;

        const [payloadBase64, signature] = raw.split(".");
        if (!payloadBase64 || !signature) return null;

        const expectedSignature = signPayload(payloadBase64);

        const a = Buffer.from(signature);
        const b = Buffer.from(expectedSignature);

        if (a.length !== b.length) return null;
        if (!timingSafeEqual(a, b)) return null;

        const json = fromBase64Url(payloadBase64);
        const parsed = JSON.parse(json) as PainelSessionData;

        if (!parsed?.memberId) return null;
        if (!parsed?.tenantId) return null;
        if (!parsed?.slug) return null;
        if (!parsed?.name) return null;
        if (!parsed?.login) return null;

        if (parsed?.role !== "admin" && parsed?.role !== "barber") return null;

        if (
            parsed?.type !== "admin" &&
            parsed?.type !== "normal" &&
            parsed?.type !== "master"
        ) {
            return null;
        }

        return {
            ...parsed,
            photoUrl: String(parsed?.photoUrl ?? ""),
        };
    } catch {
        return null;
    }
}

export async function createPainelSession(data: PainelSessionData) {
    const cookieStore = await cookies();
    const value = encodeSession({
        ...data,
        photoUrl: String(data?.photoUrl ?? ""),
    });

    cookieStore.set(PAINEL_SESSION_COOKIE, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: PAINEL_SESSION_MAX_AGE,
    });
}

export async function getPainelSession(): Promise<PainelSessionData | null> {
    const cookieStore = await cookies();
    const raw = cookieStore.get(PAINEL_SESSION_COOKIE)?.value;
    return decodeSession(raw);
}

export async function clearPainelSession() {
    const cookieStore = await cookies();
    cookieStore.set(PAINEL_SESSION_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
}

export async function requirePainelSession() {
    const session = await getPainelSession();

    if (!session) {
        return {
            ok: false as const,
            session: null,
        };
    }

    return {
        ok: true as const,
        session,
    };
}

export async function requirePainelTenantAccess(slug: string) {
    const session = await getPainelSession();

    if (!session) {
        return {
            ok: false as const,
            reason: "NO_SESSION" as const,
            session: null,
        };
    }

    if (session.type === "master") {
        return {
            ok: true as const,
            reason: null,
            session,
        };
    }

    if (session.slug !== slug) {
        return {
            ok: false as const,
            reason: "TENANT_MISMATCH" as const,
            session,
        };
    }

    return {
        ok: true as const,
        reason: null,
        session,
    };
}

export function isPainelAdmin(session: PainelSessionData | null | undefined) {
    return Boolean(session && (session.type === "admin" || session.type === "master"));
}

export function isPainelNormal(session: PainelSessionData | null | undefined) {
    return Boolean(session && session.type === "normal");
}

export function isPainelMaster(session: PainelSessionData | null | undefined) {
    return Boolean(session && session.type === "master");
}

export function canAccessPainelModule(
    session: PainelSessionData | null | undefined,
    moduleKey:
        | "agenda"
        | "historico"
        | "metas"
        | "vendas"
        | "comissoes"
        | "financeiro"
        | "relatorios"
        | "produtos"
        | "cadastros"
        | "assinaturas"
        | "configuracoes"
        | "suporte"
) {
    if (!session) return false;

    if (session.type === "master") return true;

    if (session.type === "admin") return true;

    if (session.type === "normal") {
        return [
            "agenda",
            "historico",
            "metas",
            "vendas",
            "comissoes",
        ].includes(moduleKey);
    }

    return false;
}