import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();
        const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 30)));

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });

        const rows = await db.query(
            `select id, subject, status,
              extract(epoch from created_at) * 1000 as "createdAt"
       from "SupportMessage"
       where "tenantSlug" = $1
       order by created_at desc
       limit ${limit}`,
            [tenant]
        );

        return NextResponse.json({ ok: true, tickets: rows?.rows ?? [] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}