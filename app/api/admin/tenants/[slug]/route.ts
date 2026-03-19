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

type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
    try {
        if (!isAuthorized(req)) {
            return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
        }

        const { slug } = await context.params;
        const safeSlug = String(slug ?? "").trim();

        if (!safeSlug) {
            return NextResponse.json({ error: "SLUG_REQUIRED" }, { status: 400 });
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
            WHERE slug = $1
            LIMIT 1
            `,
            [safeSlug]
        );

        const tenant = result.rows[0];

        if (!tenant) {
            return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                name: tenant.name,
                slug: tenant.slug,
                businessType: tenant.businessType ?? null,
                adminToken: tenant.adminToken ?? null,
                themeJson: safeJsonParse(tenant.themeJson),
                siteConfigJson: safeJsonParse(tenant.siteConfigJson),
                createdAt: tenant.createdAt ?? null,
                updatedAt: tenant.updatedAt ?? null,
            },
        });
    } catch (e: any) {
        console.error("ADMIN TENANT [slug] GET ERROR:", e);
        return NextResponse.json(
            {
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
    try {
        if (!isAuthorized(req)) {
            return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
        }

        const { slug } = await context.params;
        const routeSlug = String(slug ?? "").trim();

        if (!routeSlug) {
            return NextResponse.json({ error: "SLUG_REQUIRED" }, { status: 400 });
        }

        const body = (await req.json().catch(() => null)) as any;

        const existingResult = await db.query(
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
            WHERE slug = $1
            LIMIT 1
            `,
            [routeSlug]
        );

        const existing = existingResult.rows[0];

        if (!existing) {
            return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        const currentThemeJson = safeJsonParse(existing.themeJson);
        const currentSiteConfigJson = safeJsonParse(existing.siteConfigJson);

        const nextSlug = String(body?.slug ?? existing.slug ?? routeSlug).trim();
        const name = String(body?.name ?? existing.name ?? "").trim();

        if (!name) {
            return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
        }

        const businessType = normalizeBusinessType(
            body?.businessType ?? body?.segmento ?? existing.businessType ?? "barbearia"
        );

        const nextSiteConfigObject =
            body?.siteConfigJson === undefined
                ? currentSiteConfigJson
                : body?.siteConfigJson;

        const siteConfigJson =
            nextSiteConfigObject == null ? null : JSON.stringify(nextSiteConfigObject);

        const nextThemeObject =
            body?.themeJson === undefined
                ? currentThemeJson
                : body?.themeJson;

        const themeJson =
            nextThemeObject == null ? null : JSON.stringify(nextThemeObject);

        const updateResult = await db.query(
            `
            UPDATE "Tenant"
            SET
                slug = $1,
                name = $2,
                "businessType" = $3::"BusinessType",
                "themeJson" = $4::jsonb,
                "siteConfigJson" = $5::jsonb,
                "updatedAt" = NOW()
            WHERE slug = $6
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
            [nextSlug, name, businessType, themeJson, siteConfigJson, routeSlug]
        );

        const tenant = updateResult.rows[0];

        if (!tenant) {
            return NextResponse.json({ error: "UPDATE_FAILED" }, { status: 500 });
        }

        const updatedSiteConfig = safeJsonParse(tenant.siteConfigJson) ?? {};
        const adminSubscriptionConfig = updatedSiteConfig?.adminSubscriptionConfig ?? {};

        const whatsappModuleEnabled = Boolean(
            adminSubscriptionConfig?.modules?.["crm.whatsapp"]
        );

        const whatsappMonthlyLimitRaw = Number(
            adminSubscriptionConfig?.whatsapp?.monthlyLimit ?? 500
        );

        const whatsappMonthlyLimit =
            Number.isFinite(whatsappMonthlyLimitRaw) && whatsappMonthlyLimitRaw >= 0
                ? Math.floor(whatsappMonthlyLimitRaw)
                : 500;

        await db.query(
            `
            INSERT INTO whatsapp_settings (
                slug,
                is_enabled,
                monthly_limit,
                updated_at
            )
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT (slug)
            DO UPDATE SET
                is_enabled = EXCLUDED.is_enabled,
                monthly_limit = EXCLUDED.monthly_limit,
                updated_at = NOW()
            `,
            [tenant.slug, whatsappModuleEnabled, whatsappMonthlyLimit]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                name: tenant.name,
                slug: tenant.slug,
                businessType: tenant.businessType ?? null,
                adminToken: tenant.adminToken ?? null,
                themeJson: safeJsonParse(tenant.themeJson),
                siteConfigJson: updatedSiteConfig,
                createdAt: tenant.createdAt ?? null,
                updatedAt: tenant.updatedAt ?? null,
            },
        });
    } catch (e: any) {
        console.error("ADMIN TENANT [slug] PATCH ERROR:", e);
        return NextResponse.json(
            {
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}