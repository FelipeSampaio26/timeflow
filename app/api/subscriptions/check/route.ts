export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function onlyDigits(v: any) { return String(v ?? "").replace(/\D+/g, ""); }
function ym() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

export async function GET(req: Request) {
    const url = new URL(req.url);
    const tenantSlug = String(url.searchParams.get("tenant") ?? "").trim();
    const cpf = onlyDigits(url.searchParams.get("cpf"));

    if (!tenantSlug) return NextResponse.json({ ok: false, error: "tenant obrigatório" }, { status: 400 });
    if (!cpf || cpf.length < 11) return NextResponse.json({ ok: false, error: "cpf inválido" }, { status: 400 });

    const sub = await db.query(
        `select tenant_slug, cpf, plan_id, plan_name, bookings_per_month, status
     from subscriptions
     where tenant_slug=$1 and cpf=$2
     limit 1`,
        [tenantSlug, cpf]
    );

    const s = sub.rows?.[0] ?? null;
    if (!s) return NextResponse.json({ ok: true, hasSubscription: false });

    const month = ym();

    const usage = await db.query(
        `select used_count from subscription_usage
     where tenant_slug=$1 and cpf=$2 and year_month=$3
     limit 1`,
        [tenantSlug, cpf, month]
    );

    const used = Number(usage.rows?.[0]?.used_count ?? 0);
    const limit = Number(s.bookings_per_month ?? 0);
    const remaining = Math.max(0, limit - used);

    return NextResponse.json({
        ok: true,
        hasSubscription: true,
        status: s.status,
        plan: {
            id: s.plan_id,
            name: s.plan_name,
            bookingsPerMonth: limit,
        },
        month,
        used,
        remaining,
    });
}