export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { applyStockMovementsIfApproved } from "@/lib/stock";
import { NextResponse } from "next/server";
import { getTenantToken } from "../../mercadopago/_tenantTokens";
import { db } from "@/lib/db";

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

function buildSearchUrl(externalReference: string) {
    return (
        "https://api.mercadopago.com/v1/payments/search" +
        `?external_reference=${encodeURIComponent(externalReference)}` +
        "&sort=date_created&criteria=desc&limit=1"
    );
}

async function fetchLatestByExternalReference(
    accessToken: string,
    externalReference: string
) {
    const resp = await fetch(buildSearchUrl(externalReference), {
        headers: {
            Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
    });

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

    const results = Array.isArray(data?.results) ? data.results : [];
    return { ok: true as const, results };
}

async function fetchPaymentById(
    accessToken: string,
    paymentId: string | number
) {
    const resp = await fetch(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(
            String(paymentId)
        )}`,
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



export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const tenantSlug = String(url.searchParams.get("tenant") || "").trim();
        const draftIdRaw = String(url.searchParams.get("draftId") || "").trim();

        if (!tenantSlug) {
            return NextResponse.json(
                { ok: false, error: "tenant obrigatório" },
                { status: 400 }
            );
        }

        if (!draftIdRaw) {
            return NextResponse.json(
                { ok: false, error: "draftId obrigatório" },
                { status: 400 }
            );
        }

        const draftId = draftIdRaw.replace(/^ref:\s*/i, "").trim();
        const timeflowRef = `timeflow:${tenantSlug}:${draftId}`;

        const tok = getTenantToken(tenantSlug);
        if (!tok?.access_token) {
            return NextResponse.json(
                { ok: false, status: "not_connected", draftId },
                { status: 400 }
            );
        }

        let found = await fetchLatestByExternalReference(
            tok.access_token,
            timeflowRef
        );

        if (found.ok && found.results.length === 0) {
            found = await fetchLatestByExternalReference(
                tok.access_token,
                draftId
            );
        }

        if (!found.ok) {
            return NextResponse.json(
                {
                    ok: false,
                    error: "Falha ao consultar MP",
                    details: found.details,
                },
                { status: 500 }
            );
        }

        if (!found.results.length) {
            await upsertPaymentStatus({
                draftId,
                tenantSlug,
                status: "pending",
                paymentId: null,
                amount: null,
                mpCreatedAt: null,
                mpApprovedAt: null,
            });

            return NextResponse.json({
                ok: true,
                status: "pending",
                draftId,
                paymentId: null,
                bookingUpdated: false,
                bookingUpdatedCount: 0,
                saleUpdated: false,
                saleUpdatedCount: 0,
                source: "mp_empty",
            });
        }

        const p = found.results[0];
        const status = mapStatus(p?.status);
        const paymentId = p?.id ?? null;

        let amount =
            typeof p?.transaction_amount === "number" &&
                Number.isFinite(p.transaction_amount)
                ? p.transaction_amount
                : null;

        let amountSource: "search" | "payment_by_id" | "none" =
            amount != null ? "search" : "none";

        let mpCreatedAt = toEpochMsFromMpDate(p?.date_created);
        let mpApprovedAt = toEpochMsFromMpDate(p?.date_approved);

        if (
            (amount == null || mpApprovedAt == null || mpCreatedAt == null) &&
            paymentId != null
        ) {
            const full = await fetchPaymentById(tok.access_token, paymentId);

            if (full.ok) {
                const pay = full.payment as any;

                if (amount == null) {
                    const a = pay?.transaction_amount;
                    if (typeof a === "number" && Number.isFinite(a)) {
                        amount = a;
                        amountSource = "payment_by_id";
                    }
                }

                if (mpCreatedAt == null) {
                    mpCreatedAt = toEpochMsFromMpDate(pay?.date_created);
                }

                if (mpApprovedAt == null) {
                    mpApprovedAt = toEpochMsFromMpDate(pay?.date_approved);
                }
            }
        }

        if (mpApprovedAt == null) {
            mpApprovedAt = mpCreatedAt;
        }

        await upsertPaymentStatus({
            draftId,
            tenantSlug,
            status,
            paymentId,
            amount,
            mpCreatedAt,
            mpApprovedAt,
        });

        const bkStatus = mapToBookingStatus(status);
        const updatedBookingCount = await updateBookingIfExists(
            tenantSlug,
            draftId,
            bkStatus,
            paymentId
        );

        const updatedSaleCount = await updateSaleIfExists(
            tenantSlug,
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
            tenantSlug,
            draftId,
            status
        );

        return NextResponse.json({
            ok: true,
            status,
            draftId,
            paymentId,
            amount,
            amountSource,
            mpCreatedAt,
            mpApprovedAt,
            bookingUpdated: updatedBookingCount > 0,
            bookingUpdatedCount: updatedBookingCount,
            saleUpdated: updatedSaleCount > 0,
            saleUpdatedCount: updatedSaleCount,
            source: "mp",
            usedExternalReference: p?.external_reference ?? null,
        });
    } catch (err: any) {
        console.error("payments/status error:", err?.message || err);
        return NextResponse.json(
            {
                ok: false,
                error: err?.message || "Erro interno no status",
            },
            { status: 500 }
        );
    }
}