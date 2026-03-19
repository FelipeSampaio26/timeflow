import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });

        const rows =
            (
                await db.query(
                    `select id, subject, status, "createdAt", "updatedAt", "lastMessageAt", "unreadClient"
           from "SupportTicket"
           where "tenantSlug" = $1
           order by "lastMessageAt" desc
           limit 50`,
                    [tenant]
                )
            )?.rows ?? [];

        return NextResponse.json({ ok: true, tickets: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}