export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

async function ensureConnectionsTable() {
    await db.query(`
        CREATE TABLE IF NOT EXISTS timeflow_mp_connections (
            id TEXT PRIMARY KEY,
            scope_type TEXT NOT NULL,
            scope_key TEXT NOT NULL,
            access_token TEXT NOT NULL,
            refresh_token TEXT NOT NULL,
            expires_at BIGINT NOT NULL,
            user_id TEXT,
            public_key TEXT,
            connected BOOLEAN NOT NULL DEFAULT true,
            created_at BIGINT NOT NULL,
            updated_at BIGINT NOT NULL,
            UNIQUE(scope_type, scope_key)
        )
    `);
}

async function getAdminMpConnection() {
    await ensureConnectionsTable();

    const result = await db.query(
        `
        SELECT
            access_token,
            refresh_token,
            expires_at,
            user_id,
            connected
        FROM timeflow_mp_connections
        WHERE scope_type = 'admin'
          AND scope_key = 'timeflow'
        LIMIT 1
        `
    );

    return result.rows[0] ?? null;
}

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT
            id,
            name,
            slug,
            "siteConfigJson",
            "businessType"
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

function safeJsonParse(value: any) {
    if (!value) return null;
    if (typeof value === "object") return value;

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

function normalizeBilling(siteConfigJson: any) {
    const billing = siteConfigJson?.adminBilling ?? {};

    const planName = String(billing?.planName ?? "").trim() || "TimeFlow";
    const recurringValue = Number(String(billing?.recurringValue ?? 0).replace(",", "."));
    const dueDay = Number(billing?.dueDay ?? 5);

    return {
        planName,
        recurringValue: Number.isFinite(recurringValue) ? recurringValue : 0,
        dueDay: Number.isFinite(dueDay) && dueDay >= 1 && dueDay <= 31 ? Math.floor(dueDay) : 5,
    };
}

function getBackUrl(status: "success" | "pending" | "failure", slug: string) {
    const base = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "";
    if (!base) return null;
    return `${base}/painel/${encodeURIComponent(slug)}/minha-assinatura?mp_status=${status}`;
}

export async function POST(_req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;
        const safeSlug = String(slug ?? "").trim();

        if (!safeSlug) {
            return NextResponse.json({ error: "SLUG_REQUIRED" }, { status: 400 });
        }

        const tenant = await getTenantBySlug(safeSlug);

        if (!tenant) {
            return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        const siteConfigJson = safeJsonParse(tenant.siteConfigJson) ?? {};
        const billing = normalizeBilling(siteConfigJson);

        if (!billing.recurringValue || billing.recurringValue <= 0) {
            return NextResponse.json(
                { error: "RECURRING_VALUE_NOT_CONFIGURED" },
                { status: 400 }
            );
        }

        const adminMp = await getAdminMpConnection();

        if (!adminMp || adminMp.connected !== true || !adminMp.access_token) {
            return NextResponse.json(
                { error: "TIMEFLOW_MP_NOT_CONNECTED" },
                { status: 400 }
            );
        }

        const now = Date.now();
        const externalReference = `timeflow-sub:${safeSlug}:${now}`;

        const payerEmail =
            String(siteConfigJson?.contact?.email ?? "").trim() ||
            String(siteConfigJson?.email ?? "").trim() ||
            "";

        const reason = `${billing.planName} - ${tenant.name || safeSlug}`;

        const body: any = {
            reason,
            auto_recurring: {
                frequency: 1,
                frequency_type: "months",
                transaction_amount: Number(billing.recurringValue),
                currency_id: "BRL",
            },
            back_url: getBackUrl("success", safeSlug),
            external_reference: externalReference,
            status: "pending",
        };

        if (payerEmail) {
            body.payer_email = payerEmail;
        }

        const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${String(adminMp.access_token)}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            cache: "no-store",
        });

        const mpData = await mpRes.json().catch(() => null);

        if (!mpRes.ok) {
            return NextResponse.json(
                {
                    error: "MP_SUBSCRIPTION_CREATE_FAILED",
                    details: mpData,
                },
                { status: 500 }
            );
        }

        const nextSiteConfig = {
            ...siteConfigJson,
            adminBilling: {
                ...(siteConfigJson?.adminBilling ?? {}),
                planName: billing.planName,
                recurringValue: billing.recurringValue,
                dueDay: billing.dueDay,
                status:
                    String(mpData?.status ?? "").trim().toLowerCase() || "pending",
                subscriptionOwner: "timeflow",
                subscriptionGateway: "mercado_pago",
            },
            adminBillingSubscription: {
                provider: "mercado_pago",
                status: String(mpData?.status ?? "").trim().toLowerCase() || "pending",
                preapprovalId: String(mpData?.id ?? ""),
                payerEmail,
                initPoint:
                    String(mpData?.init_point ?? "") ||
                    String(mpData?.sandbox_init_point ?? ""),
                externalReference,
                reason,
                autoRecurring: mpData?.auto_recurring ?? null,
                raw: mpData,
                createdAt: now,
                updatedAt: now,
            },
        };

        const update = await db.query(
            `
            UPDATE "Tenant"
            SET
                "siteConfigJson" = $1::jsonb,
                "updatedAt" = NOW()
            WHERE slug = $2
            RETURNING
                id,
                name,
                slug,
                "siteConfigJson",
                "updatedAt"
            `,
            [JSON.stringify(nextSiteConfig), safeSlug]
        );

        const updatedTenant = update.rows[0];

        return NextResponse.json({
            ok: true,
            tenant: {
                id: updatedTenant?.id ?? tenant.id,
                name: updatedTenant?.name ?? tenant.name,
                slug: updatedTenant?.slug ?? tenant.slug,
                siteConfigJson: safeJsonParse(updatedTenant?.siteConfigJson) ?? nextSiteConfig,
                updatedAt: updatedTenant?.updatedAt ?? null,
            },
            subscription: {
                id: String(mpData?.id ?? ""),
                status: String(mpData?.status ?? ""),
                initPoint:
                    String(mpData?.init_point ?? "") ||
                    String(mpData?.sandbox_init_point ?? ""),
                payerEmail,
                externalReference,
            },
        });
    } catch (e: any) {
        console.error("ASSINAR RECORRENCIA ERROR:", e);
        return NextResponse.json(
            { error: e?.message ?? "SERVER_ERROR" },
            { status: 500 }
        );
    }
}