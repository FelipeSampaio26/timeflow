import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();
        const status = String(searchParams.get("status") || "all").trim(); // all | open | done
        const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });

        const where = status === "all" ? "" : `and status = $3`;
        const params: any[] = status === "all" ? [tenant, limit] : [tenant, limit, status];

        const q = `
      select id,
             subject,
             message,
             status,
             "tenantSlug" as "tenantSlug",
             "tenantName" as "tenantName",
             extract(epoch from created_at) * 1000 as "createdAt"
      from "SupportMessage"
      where "tenantSlug" = $1
      ${where}
      order by created_at desc
      limit $2
    `;

        const rows = await db.query(q, params);

        return NextResponse.json({ ok: true, tickets: rows?.rows ?? [] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}