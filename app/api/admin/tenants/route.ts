import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type MasterSessionData = {
    id: string;
    name: string;
    email: string;
    login: string;
    active?: boolean;
};

const MASTER_SESSION_COOKIE = "timeflow_master_session";

function safeJsonParse(value: any) {
    if (!value) return null;
    if (typeof value === "object") return value;

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

function getSessionSecret() {
    return (
        process.env.MASTER_SESSION_SECRET ||
        process.env.PAINEL_SESSION_SECRET ||
        process.env.TIMEFLOW_ADMIN_KEY ||
        process.env.NEXTAUTH_SECRET ||
        ""
    );
}

function signPayload(payloadBase64: string) {
    const secret = getSessionSecret();
    if (!secret) return "";

    return createHmac("sha256", secret)
        .update(payloadBase64)
        .digest("base64url");
}

function decodeMasterSession(raw: string | undefined | null): MasterSessionData | null {
    try {
        if (!raw) return null;

        const [payloadBase64, signature] = raw.split(".");
        if (!payloadBase64 || !signature) return null;

        const expectedSignature = signPayload(payloadBase64);
        if (!expectedSignature) return null;

        const a = Buffer.from(signature);
        const b = Buffer.from(expectedSignature);

        if (a.length !== b.length) return null;
        if (!timingSafeEqual(a, b)) return null;

        const json = Buffer.from(payloadBase64, "base64url").toString("utf8");
        const parsed = JSON.parse(json) as MasterSessionData;

        if (!parsed?.id) return null;
        if (!parsed?.login) return null;

        return parsed;
    } catch {
        return null;
    }
}

function hasLegacyAdminKey(req: NextRequest) {
    const key = req.headers.get("x-admin-key") || "";
    if (!process.env.TIMEFLOW_ADMIN_KEY) return false;
    return key === process.env.TIMEFLOW_ADMIN_KEY;
}

function getMasterSessionFromRequest(req: NextRequest) {
    const raw = req.cookies.get(MASTER_SESSION_COOKIE)?.value;
    return decodeMasterSession(raw);
}

function isAuthorized(req: NextRequest) {
    if (hasLegacyAdminKey(req)) return true;

    const session = getMasterSessionFromRequest(req);
    return Boolean(session);
}

function normalizeBusinessType(
    input: any
): "BARBEARIA" | "SALAO" | "ODONTO" | "ESPACO_FESTAS" {
    const raw = String(input ?? "").trim();
    if (!raw) return "BARBEARIA";

    const upper = raw
        .toUpperCase()
        .replace(/\s+/g, "_")
        .replace(/-/g, "_");

    if (upper === "BARBEARIA") return "BARBEARIA";
    if (upper === "SALAO" || upper === "SALÃO") return "SALAO";
    if (upper === "ODONTO" || upper === "ODONTOLOGIA") return "ODONTO";
    if (
        upper === "ESPACO_FESTAS" ||
        upper === "ESPAÇO_FESTAS" ||
        upper === "ESPACO_DE_FESTAS"
    ) {
        return "ESPACO_FESTAS";
    }

    return "BARBEARIA";
}

function genAdminToken() {
    return `adm_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
}

export async function GET(req: NextRequest) {
    try {
        if (!isAuthorized(req)) {
            return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
        }

        const result = await db.query(
            `
            SELECT
                id,
                name,
                slug,
                "businessType",
                "themeJson",
                "siteConfigJson",
                "adminToken",
                "createdAt",
                "updatedAt"
            FROM "Tenant"
            ORDER BY "updatedAt" DESC NULLS LAST, "createdAt" DESC NULLS LAST
            LIMIT 200
            `
        );

        const tenants = result.rows.map((t: any) => ({
            id: t.id,
            name: t.name,
            slug: t.slug,
            businessType: t.businessType ?? null,
            adminToken: t.adminToken ?? null,
            themeJson: safeJsonParse(t.themeJson),
            siteConfigJson: safeJsonParse(t.siteConfigJson),
            createdAt: t.createdAt ?? null,
            updatedAt: t.updatedAt ?? null,
        }));

        return NextResponse.json({
            ok: true,
            tenants,
        });
    } catch (e: any) {
        console.error("ADMIN TENANTS GET ERROR:", e);
        return NextResponse.json(
            {
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        if (!isAuthorized(req)) {
            return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
        }

        const body = (await req.json().catch(() => null)) as any;

        const slug = String(body?.slug ?? "").trim();
        const name = String(body?.name ?? "").trim();

        if (!slug) {
            return NextResponse.json({ error: "SLUG_REQUIRED" }, { status: 400 });
        }

        if (!name) {
            return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
        }

        const businessType = normalizeBusinessType(
            body?.businessType ?? body?.segmento ?? "barbearia"
        );

        const siteConfigJson =
            body?.siteConfigJson == null ? null : JSON.stringify(body.siteConfigJson);

        const themeJson =
            body?.themeJson == null ? null : JSON.stringify(body.themeJson);

        const adminToken = genAdminToken();

        const insert = await db.query(
            `
            INSERT INTO "Tenant" (
                slug,
                name,
                "businessType",
                "themeJson",
                "siteConfigJson",
                "adminToken"
            )
            VALUES ($1, $2, $3::"BusinessType", $4::jsonb, $5::jsonb, $6)
            RETURNING
                id,
                name,
                slug,
                "businessType",
                "themeJson",
                "siteConfigJson",
                "adminToken",
                "createdAt",
                "updatedAt"
            `,
            [slug, name, businessType, themeJson, siteConfigJson, adminToken]
        );

        const t = insert.rows[0];

        if (!t) {
            return NextResponse.json({ error: "CREATE_FAILED" }, { status: 500 });
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: t.id,
                name: t.name,
                slug: t.slug,
                businessType: t.businessType ?? null,
                adminToken: t.adminToken ?? null,
                themeJson: safeJsonParse(t.themeJson),
                siteConfigJson: safeJsonParse(t.siteConfigJson),
                createdAt: t.createdAt ?? null,
                updatedAt: t.updatedAt ?? null,
            },
        });
    } catch (e: any) {
        console.error("ADMIN TENANTS POST ERROR:", e);
        return NextResponse.json(
            {
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}