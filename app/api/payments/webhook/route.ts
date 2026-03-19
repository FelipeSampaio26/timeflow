export const runtime = "nodejs";
export const dynamic = "force-dynamic";


import { NextResponse } from "next/server";
import { getTenantToken, tenantTokens } from "../../mercadopago/_tenantTokens";
import { db } from "@/lib/db";
import { applyStockMovementsIfApproved } from "@/lib/stock";

type MpStatus = "approved" | "rejected" | "cancelled" | "pending";
type BookingPayStatus = "PENDENTE" | "PAGO" | "RECUSADO" | "CANCELADO";
type SaleStatus = "paid" | "pending" | "cancelled";

function mapStatus(mpStatus: string | undefined): MpStatus {
    const s = String(mpStatus || "").toLowerCase();

    if (s === "approved") return "approved";
    if (s === "rejected") return "rejected";
    if (s === "cancelled") return "cancelled";

    return "pending";
}

function mapToBookingStatus(st: MpStatus): BookingPayStatus {
    if (st === "approved") return "PAGO";
    if (st === "rejected") return "RECUSADO";
    if (st === "cancelled") return "CANCELADO";
    return "PENDENTE";
}

function mapToSaleStatus(st: MpStatus): SaleStatus {
    if (st === "approved") return "paid";
    if (st === "rejected" || st === "cancelled") return "cancelled";
    return "pending";
}

function toEpochMsFromMpDate(dateLike: any): number | null {
    const s = String(dateLike ?? "").trim();
    if (!s) return null;

    const t = new Date(s).getTime();
    return Number.isFinite(t) ? t : null;
}

async function upsertPaymentStatus(args: {
    draftId: string;
    tenantSlug: string;
    status: MpStatus;
    paymentId?: string | number | null;
    amount?: number | null;
    mpCreatedAt?: number | null;
    mpApprovedAt?: number | null;
}) {
    const now = Date.now();

    await db.query(
        `
        insert into payments (
            draft_id,
            tenant_slug,
            status,
            payment_id,
            amount,
            mp_created_at,
            mp_approved_at,
            created_at,
            updated_at
        )
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        on conflict (draft_id)
        do update set
            tenant_slug = excluded.tenant_slug,
            status = excluded.status,
            payment_id = coalesce(excluded.payment_id, payments.payment_id),
            amount = coalesce(excluded.amount, payments.amount),
            mp_created_at = coalesce(excluded.mp_created_at, payments.mp_created_at),
            mp_approved_at = coalesce(excluded.mp_approved_at, payments.mp_approved_at),
            updated_at = excluded.updated_at
        `,
        [
            args.draftId,
            args.tenantSlug,
            args.status,
            args.paymentId != null ? String(args.paymentId) : null,
            typeof args.amount === "number" && Number.isFinite(args.amount)
                ? args.amount
                : null,
            typeof args.mpCreatedAt === "number" && Number.isFinite(args.mpCreatedAt)
                ? args.mpCreatedAt
                : null,
            typeof args.mpApprovedAt === "number" && Number.isFinite(args.mpApprovedAt)
                ? args.mpApprovedAt
                : null,
            now,
            now,
        ]
    );
}

async function updateBookingIfExists(
    tenantSlug: string,
    draftId: string,
    newStatus: BookingPayStatus,
    paymentId?: string | number | null
) {
    const now = Date.now();

    const r = await db.query(
        `
        update bookings
           set payment_status = $1,
               payment_id = coalesce($2, payment_id),
               updated_at = $3
         where tenant_slug = $4
           and payment_draft_id = $5
        `,
        [
            newStatus,
            paymentId != null ? String(paymentId) : null,
            now,
            tenantSlug,
            draftId,
        ]
    );

    return r.rowCount ?? 0;
}

async function updateSaleIfExists(
    tenantSlug: string,
    draftId: string,
    mpStatus: MpStatus,
    paymentId?: string | number | null
) {
    const tenantRes = await db.query(
        `
        select id
          from "Tenant"
         where slug = $1
         limit 1
        `,
        [tenantSlug]
    );

    const tenantId = tenantRes.rows?.[0]?.id;
    if (!tenantId) return 0;

    const saleStatus = mapToSaleStatus(mpStatus);

    const r = await db.query(
        `
        update sales
           set mp_status = $1,
               payment_id = coalesce($2, payment_id),
               sale_status = $3,
               updated_at = NOW()
         where tenant_id = $4
           and payment_draft_id = $5
        `,
        [
            mpStatus,
            paymentId != null ? String(paymentId) : null,
            saleStatus,
            tenantId,
            draftId,
        ]
    );

    return r.rowCount ?? 0;
}

function findTenantSlugByUserId(userId: string | number | null): string | null {
    if (userId == null) return null;

    const uid = String(userId);

    for (const [slug, tok] of tenantTokens.entries()) {
        if (String(tok?.user_id ?? "") === uid) {
            return slug;
        }
    }

    return null;
}

async function findTenantSlugByPaymentId(paymentId: string): Promise<string | null> {
    try {
        const r = await db.query(
            `
            select tenant_slug
              from payments
             where payment_id = $1
             limit 1
            `,
            [String(paymentId)]
        );

        return r?.rows?.[0]?.tenant_slug ?? null;
    } catch {
        return null;
    }
}

function parseExternalReference(externalRef: any): {
    tenantSlug: string | null;
    draftId: string | null;
} {
    const s = String(externalRef ?? "").trim();
    const m = s.match(/^timeflow:([^:]+):(.+)$/i);

    if (!m) {
        return { tenantSlug: null, draftId: null };
    }

    return {
        tenantSlug: m[1],
        draftId: m[2],
    };
}

async function fetchPaymentById(accessToken: string, paymentId: string) {
    const resp = await fetch(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`,
            },
            cache: "no-store",
        }
    );

    const text = await resp.text();
    let data: any = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = { raw: text };
    }

    if (!resp.ok) {
        return { ok: false as const, details: data };
    }

    return { ok: true as const, payment: data };
}


export async function POST(req: Request) {
    try {
        const url = new URL(req.url);
        const body = await req.json().catch(() => ({} as any));

        const paymentId = String(
            url.searchParams.get("id") ||
            url.searchParams.get("data.id") ||
            body?.data?.id ||
            body?.id ||
            ""
        ).trim();

        const userId =
            url.searchParams.get("user_id") ||
            url.searchParams.get("userId") ||
            body?.user_id ||
            body?.userId ||
            null;

        if (!paymentId) {
            return NextResponse.json(
                { ok: false, error: "payment id não encontrado" },
                { status: 400 }
            );
        }

        let tenantSlug = findTenantSlugByUserId(userId);

        if (!tenantSlug) {
            tenantSlug = await findTenantSlugByPaymentId(paymentId);
        }

        if (!tenantSlug) {
            return NextResponse.json({
                ok: true,
                ignored: true,
                reason: "tenant_not_resolved",
                paymentId,
            });
        }

        const tok = getTenantToken(tenantSlug);

        if (!tok?.access_token) {
            return NextResponse.json({
                ok: true,
                ignored: true,
                reason: "tenant_no_token",
                tenantSlug,
                paymentId,
            });
        }

        const full = await fetchPaymentById(tok.access_token, paymentId);

        if (!full.ok) {
            return NextResponse.json(
                {
                    ok: false,
                    error: "falha ao buscar payment no MP",
                    details: full.details,
                },
                { status: 500 }
            );
        }

        const pay = full.payment as any;
        const status = mapStatus(pay?.status);

        const amount =
            typeof pay?.transaction_amount === "number" &&
                Number.isFinite(pay.transaction_amount)
                ? pay.transaction_amount
                : null;

        const mpCreatedAt = toEpochMsFromMpDate(pay?.date_created);
        const mpApprovedAt =
            toEpochMsFromMpDate(pay?.date_approved) ?? mpCreatedAt;

        const { tenantSlug: trTenant, draftId } = parseExternalReference(
            pay?.external_reference
        );

        const finalTenant = trTenant || tenantSlug;

        if (!draftId) {
            return NextResponse.json({
                ok: true,
                partial: true,
                reason: "no_draftId",
                tenantSlug: finalTenant,
                paymentId,
                status,
            });
        }

        await upsertPaymentStatus({
            draftId,
            tenantSlug: finalTenant,
            status,
            paymentId,
            amount,
            mpCreatedAt,
            mpApprovedAt,
        });

        const bkStatus = mapToBookingStatus(status);
        const updatedBookingCount = await updateBookingIfExists(
            finalTenant,
            draftId,
            bkStatus,
            paymentId
        );

        const updatedSaleCount = await updateSaleIfExists(
            finalTenant,
            draftId,
            status,
            paymentId
        );

        await db.query(
            `
    UPDATE booking_holds
    SET status = 'converted',
        updated_at = NOW()
    WHERE payment_draft_id = $1
    `,
            [draftId]
        );

        await applyStockMovementsIfApproved(
            finalTenant,
            draftId,
            status
        );

        return NextResponse.json({
            ok: true,
            tenantSlug: finalTenant,
            draftId,
            paymentId,
            status,
            bookingUpdated: updatedBookingCount > 0,
            bookingUpdatedCount: updatedBookingCount,
            saleUpdated: updatedSaleCount > 0,
            saleUpdatedCount: updatedSaleCount,
        });
    } catch (e: any) {
        console.error("payments/webhook error:", e);
        return NextResponse.json(
            { ok: false, error: e?.message ?? "server_error" },
            { status: 500 }
        );
    }
}