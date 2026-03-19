import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export type MasterSessionData = {
    id: string;
    name: string;
    email: string;
    login: string;
    active: boolean;
    type: "master";
};

export const MASTER_SESSION_COOKIE = "timeflow_master_session";
const MASTER_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function getSessionSecret() {
    const secret =
        process.env.MASTER_SESSION_SECRET ||
        process.env.PAINEL_SESSION_SECRET ||
        process.env.TIMEFLOW_ADMIN_KEY ||
        process.env.NEXTAUTH_SECRET ||
        "";

    if (!secret) {
        throw new Error(
            "MASTER_SESSION_SECRET_MISSING: defina MASTER_SESSION_SECRET ou PAINEL_SESSION_SECRET no .env.local"
        );
    }

    return secret;
}

function signPayload(payloadBase64: string) {
    return createHmac("sha256", getSessionSecret())
        .update(payloadBase64)
        .digest("base64url");
}

export function encodeMasterSession(data: MasterSessionData) {
    const payloadBase64 = Buffer.from(
        JSON.stringify(data),
        "utf8"
    ).toString("base64url");

    const signature = signPayload(payloadBase64);

    return `${payloadBase64}.${signature}`;
}

export function decodeMasterSession(
    raw: string | undefined | null
): MasterSessionData | null {
    try {
        if (!raw) return null;

        const [payloadBase64, signature] = raw.split(".");
        if (!payloadBase64 || !signature) return null;

        const expectedSignature = signPayload(payloadBase64);

        const a = Buffer.from(signature);
        const b = Buffer.from(expectedSignature);

        if (a.length !== b.length) return null;
        if (!timingSafeEqual(a, b)) return null;

        const json = Buffer.from(payloadBase64, "base64url").toString("utf8");
        const parsed = JSON.parse(json) as MasterSessionData;

        if (!parsed?.id) return null;
        if (!parsed?.login) return null;
        if (parsed?.type !== "master") return null;

        return parsed;
    } catch {
        return null;
    }
}

export async function createMasterSession(data: MasterSessionData) {
    const cookieStore = await cookies();
    const value = encodeMasterSession(data);

    cookieStore.set(MASTER_SESSION_COOKIE, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: MASTER_SESSION_MAX_AGE,
    });
}

export async function getMasterSession(): Promise<MasterSessionData | null> {
    const cookieStore = await cookies();
    const raw = cookieStore.get(MASTER_SESSION_COOKIE)?.value;

    return decodeMasterSession(raw);
}

export async function clearMasterSession() {
    const cookieStore = await cookies();

    cookieStore.set(MASTER_SESSION_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
}

export async function requireMasterSession() {
    const session = await getMasterSession();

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