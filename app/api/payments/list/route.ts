export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function toNumberOrNull(v: any): number | null {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string") {
        const t = v.trim();
        if (!t) return null;
        const n = Number(t);
        return Number.isFinite(n) ? n : null;
    }
    return null;
}

function normalizeRow(raw: any) {
    const draftId = String(raw?.draft_id ?? "").trim();
    const tenantSlug = String(raw?.tenant_slug ?? "").trim();

    const paymentIdRaw = raw?.payment_id ?? null;
    const paymentId = paymentIdRaw != null && String(paymentIdRaw).trim() ? String(paymentIdRaw).trim() : null;

    return {
        ...raw,

        draftId,
        tenantSlug,
        paymentId,
        status: String(raw?.status ?? "pending").toLowerCase(),

        amount: toNumberOrNull(raw?.amount),

        mpCreatedAt: toNumberOrNull(raw?.mp_created_at),

        // ✅ NOVO
        mpApprovedAt: toNumberOrNull(raw?.mp_approved_at),

        createdAt: toNumberOrNull(raw?.created_at),
        updatedAt: toNumberOrNull(raw?.updated_at),
    };
}

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const tenant = String(url.searchParams.get("tenant") || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "tenant obrigatório" }, { status: 400 });

        const res = await db.query(
            `select * from payments where tenant_slug = $1 order by updated_at desc limit 200`,
            [tenant]
        );

        const rows = Array.isArray(res.rows) ? res.rows : [];
        const payments = rows.map(normalizeRow);

        return NextResponse.json({ ok: true, tenant, payments });
    } catch (err: any) {
        console.error("payments/list error:", err?.message || err);
        return NextResponse.json({ ok: false, error: err?.message || "PAYMENTS_LIST_FAILED" }, { status: 500 });
    }
}