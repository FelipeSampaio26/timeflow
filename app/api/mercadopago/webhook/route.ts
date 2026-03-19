export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { updateBookingPaymentStatus, getBookingByDraftId } from "@/lib/bookingsStore";

function mapToBookingStatus(mpStatus: string) {
    const s = String(mpStatus || "").toLowerCase();
    if (s === "approved") return "PAGO";
    if (s === "rejected") return "RECUSADO";
    if (s === "cancelled") return "CANCELADO";
    return "PENDENTE";
}

function normalizeSubscriptionStatus(status: unknown) {
    const s = String(status ?? "").trim().toLowerCase();

    if (
        s === "authorized" ||
        s === "paused" ||
        s === "cancelled" ||
        s === "pending" ||
        s === "active"
    ) {
        return s;
    }

    return s || "pending";
}

function mapSubscriptionStatusToBillingStatus(status: string) {
    const s = normalizeSubscriptionStatus(status);

    if (s === "authorized" || s === "active") return "active";
    if (s === "paused" || s === "pending") return "pending";
    if (s === "cancelled") return "past_due";

    return "pending";
}

function parseBookingExternalRef(ref: string) {
    const m = String(ref || "").match(/^timeflow:([^:]+):(.+)$/i);
    if (!m) return null;
    return { tenantSlug: m[1], draftId: m[2] };
}

function parseSubscriptionExternalRef(ref: string) {
    const m = String(ref || "").match(/^timeflow-sub:([^:]+):(.+)$/i);
    if (!m) return null;
    return { tenantSlug: m[1], nonce: m[2] };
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

async function ensureWebhookLogsTable() {
    await db.query(`
        CREATE TABLE IF NOT EXISTS timeflow_mp_webhook_logs (
            id TEXT PRIMARY KEY,
            topic TEXT,
            action TEXT,
            resource_id TEXT,
            event_type TEXT,
            payload_json JSONB,
            created_at BIGINT NOT NULL
        )
    `);
}

async function saveWebhookLog(params: {
    topic: string;
    action: string;
    resourceId: string;
    eventType: string;
    payload: any;
}) {
    await ensureWebhookLogsTable();

    await db.query(
        `
        INSERT INTO timeflow_mp_webhook_logs (
            id,
            topic,
            action,
            resource_id,
            event_type,
            payload_json,
            created_at
        )
        VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
        `,
        [
            randomUUID(),
            params.topic,
            params.action,
            params.resourceId,
            params.eventType,
            JSON.stringify(params.payload ?? {}),
            Date.now(),
        ]
    );
}

async function getTenantAccessToken(tenantSlug: string) {
    await ensureConnectionsTable();

    const result = await db.query(
        `
        SELECT access_token
        FROM timeflow_mp_connections
        WHERE scope_type = 'tenant'
          AND scope_key = $1
          AND connected = true
        LIMIT 1
        `,
        [tenantSlug]
    );

    const row = result.rows[0];
    return row?.access_token ? String(row.access_token) : null;
}

async function getAdminAccessToken() {
    await ensureConnectionsTable();

    const result = await db.query(
        `
        SELECT access_token
        FROM timeflow_mp_connections
        WHERE scope_type = 'admin'
          AND scope_key = 'timeflow'
          AND connected = true
        LIMIT 1
        `
    );

    const row = result.rows[0];
    return row?.access_token ? String(row.access_token) : null;
}

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT
            id,
            name,
            slug,
            "siteConfigJson",
            "updatedAt"
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

async function updateTenantSubscriptionBySlug(params: {
    tenantSlug: string;
    mpData: any;
    externalReference: string;
}) {
    const tenant = await getTenantBySlug(params.tenantSlug);

    if (!tenant) {
        return {
            ok: false as const,
            error: "TENANT_NOT_FOUND" as const,
        };
    }

    const siteConfigJson = safeJsonParse(tenant.siteConfigJson) ?? {};
    const adminBilling = siteConfigJson?.adminBilling ?? {};
    const currentSubscription = siteConfigJson?.adminBillingSubscription ?? {};

    const subscriptionStatus = normalizeSubscriptionStatus(params.mpData?.status);
    const billingStatus = mapSubscriptionStatusToBillingStatus(subscriptionStatus);

    const nextSiteConfig = {
        ...siteConfigJson,
        adminBilling: {
            ...adminBilling,
            status: billingStatus,
            subscriptionOwner: "timeflow",
            subscriptionGateway: "mercado_pago",
        },
        adminBillingSubscription: {
            ...currentSubscription,
            provider: "mercado_pago",
            status: subscriptionStatus,
            preapprovalId: String(params.mpData?.id ?? currentSubscription?.preapprovalId ?? ""),
            payerEmail: String(
                params.mpData?.payer_email ??
                currentSubscription?.payerEmail ??
                ""
            ),
            initPoint: String(
                currentSubscription?.initPoint ??
                params.mpData?.init_point ??
                params.mpData?.sandbox_init_point ??
                ""
            ),
            externalReference: params.externalReference,
            reason: String(
                params.mpData?.reason ??
                currentSubscription?.reason ??
                ""
            ),
            autoRecurring:
                params.mpData?.auto_recurring ??
                currentSubscription?.autoRecurring ??
                null,
            nextPaymentDate:
                params.mpData?.next_payment_date ??
                currentSubscription?.nextPaymentDate ??
                null,
            lastModified: Date.now(),
            raw: params.mpData,
            updatedAt: Date.now(),
            createdAt:
                currentSubscription?.createdAt ??
                Date.now(),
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
        [JSON.stringify(nextSiteConfig), params.tenantSlug]
    );

    return {
        ok: true as const,
        tenant: update.rows[0] ?? null,
        billingStatus,
        subscriptionStatus,
    };
}

async function handleBookingPaymentWebhook(args: {
    paymentId: string;
    topic: string;
    hintedExternalRef?: string;
}) {
    let parsed = parseBookingExternalRef(String(args.hintedExternalRef || ""));

    if (!parsed) {
        return {
            ok: true,
            received: true,
            ignored: "missing_external_reference",
            paymentId: args.paymentId,
            topic: args.topic,
        };
    }

    const tenantToken = await getTenantAccessToken(parsed.tenantSlug);

    if (!tenantToken) {
        return {
            ok: true,
            received: true,
            ignored: "tenant_token_not_found",
            paymentId: args.paymentId,
            topic: args.topic,
            tenantSlug: parsed.tenantSlug,
        };
    }

    const mpResp = await fetch(`https://api.mercadopago.com/v1/payments/${args.paymentId}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${tenantToken}`,
            "Content-Type": "application/json",
        },
        cache: "no-store",
    });

    const mpData = await mpResp.json().catch(() => null);

    if (!mpResp.ok) {
        return {
            ok: true,
            received: true,
            ignored: "payment_lookup_failed",
            paymentId: args.paymentId,
            topic: args.topic,
            details: mpData,
        };
    }

    const externalReference = String(mpData?.external_reference ?? "");
    parsed = parseBookingExternalRef(externalReference);

    if (!parsed) {
        return {
            ok: true,
            received: true,
            ignored: "invalid_external_reference",
            paymentId: args.paymentId,
            topic: args.topic,
        };
    }

    const booking = getBookingByDraftId(parsed.draftId);

    if (!booking) {
        return {
            ok: true,
            received: true,
            ignored: "booking_not_found",
            paymentId: args.paymentId,
            topic: args.topic,
            tenantSlug: parsed.tenantSlug,
            draftId: parsed.draftId,
        };
    }

    const nextStatus = mapToBookingStatus(String(mpData?.status ?? ""));

    updateBookingPaymentStatus(parsed.draftId, nextStatus, {
        paymentId: String(mpData?.id ?? args.paymentId),
        mpStatus: String(mpData?.status ?? ""),
        mpStatusDetail: String(mpData?.status_detail ?? ""),
        raw: mpData,
    });

    return {
        ok: true,
        received: true,
        updated: true,
        kind: "booking_payment",
        paymentId: String(mpData?.id ?? args.paymentId),
        topic: args.topic,
        tenantSlug: parsed.tenantSlug,
        draftId: parsed.draftId,
        bookingStatus: nextStatus,
    };
}

async function handleSubscriptionWebhook(args: {
    preapprovalId: string;
    topic: string;
    hintedExternalRef?: string;
}) {
    const adminToken = await getAdminAccessToken();

    if (!adminToken) {
        return {
            ok: true,
            received: true,
            ignored: "admin_token_not_found",
            preapprovalId: args.preapprovalId,
            topic: args.topic,
        };
    }

    const mpResp = await fetch(
        `https://api.mercadopago.com/preapproval/${args.preapprovalId}`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${adminToken}`,
                "Content-Type": "application/json",
            },
            cache: "no-store",
        }
    );

    const mpData = await mpResp.json().catch(() => null);

    if (!mpResp.ok) {
        return {
            ok: true,
            received: true,
            ignored: "preapproval_lookup_failed",
            preapprovalId: args.preapprovalId,
            topic: args.topic,
            details: mpData,
        };
    }

    const externalReference = String(
        mpData?.external_reference ?? args.hintedExternalRef ?? ""
    );

    const parsed = parseSubscriptionExternalRef(externalReference);

    if (!parsed) {
        return {
            ok: true,
            received: true,
            ignored: "invalid_subscription_external_reference",
            preapprovalId: args.preapprovalId,
            topic: args.topic,
            externalReference,
        };
    }

    const updated = await updateTenantSubscriptionBySlug({
        tenantSlug: parsed.tenantSlug,
        mpData,
        externalReference,
    });

    if (!updated.ok) {
        return {
            ok: true,
            received: true,
            ignored: updated.error,
            preapprovalId: args.preapprovalId,
            topic: args.topic,
            tenantSlug: parsed.tenantSlug,
        };
    }

    return {
        ok: true,
        received: true,
        updated: true,
        kind: "subscription",
        preapprovalId: String(mpData?.id ?? args.preapprovalId),
        topic: args.topic,
        tenantSlug: parsed.tenantSlug,
        subscriptionStatus: updated.subscriptionStatus,
        billingStatus: updated.billingStatus,
    };
}

export async function POST(req: Request) {
    try {
        const url = new URL(req.url);
        const topic = String(
            url.searchParams.get("topic") ||
            url.searchParams.get("type") ||
            ""
        ).trim().toLowerCase();

        const body = await req.json().catch(() => ({}));

        const hintedExternalRef =
            body?.data?.external_reference ??
            body?.external_reference ??
            body?.resource?.external_reference ??
            "";

        const dataId =
            body?.data?.id ??
            body?.id ??
            url.searchParams.get("id");

        const action = String(body?.action ?? "").trim().toLowerCase();

        const isSubscriptionEvent =
            topic === "preapproval" ||
            topic === "subscription_preapproval" ||
            action.includes("preapproval");

        await saveWebhookLog({
            topic,
            action,
            resourceId: String(dataId ?? ""),
            eventType: isSubscriptionEvent ? "subscription" : "payment",
            payload: body,
        });

        if (isSubscriptionEvent) {
            if (!dataId) {
                return NextResponse.json({
                    ok: true,
                    ignored: "no_preapproval_id",
                    topic,
                });
            }

            const result = await handleSubscriptionWebhook({
                preapprovalId: String(dataId),
                topic,
                hintedExternalRef: String(hintedExternalRef || ""),
            });

            return NextResponse.json(result);
        }

        if (!dataId) {
            return NextResponse.json({ ok: true, ignored: "no_payment_id", topic });
        }

        const result = await handleBookingPaymentWebhook({
            paymentId: String(dataId),
            topic,
            hintedExternalRef: String(hintedExternalRef || ""),
        });

        return NextResponse.json(result);
    } catch (e: any) {
        console.error("MP WEBHOOK ERROR:", e);
        return NextResponse.json(
            { ok: false, error: e?.message ?? "WEBHOOK_ERROR" },
            { status: 500 }
        );
    }
}