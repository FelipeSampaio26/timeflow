import { NextResponse } from "next/server";
import { db } from "@/lib/db";

async function ensureSupportChatTable() {
    await db.query(`
    create table if not exists "SupportChatMessage" (
      id text primary key,
      "ticketId" text not null,
      "tenantSlug" text not null,
      sender text not null,
      message text not null,
      "readByAdmin" boolean not null default false,
      "readByClient" boolean not null default false,
      created_at timestamptz not null default now()
    );
  `);
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();
        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });

        let unread = 0;
        try {
            await ensureSupportChatTable();
            unread =
                (await db.query(
                    `select count(*)::int as total
           from "SupportChatMessage"
           where "tenantSlug" = $1
             and sender = 'admin'
             and "readByClient" = false`,
                    [tenant]
                ))?.rows?.[0]?.total ?? 0;
        } catch {
            unread = 0;
        }

        return NextResponse.json({ ok: true, unread });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}