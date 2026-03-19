import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function requireAdmin(req: Request) {
    const key = req.headers.get("x-admin-key") || "";
    const serverKey = process.env.TIMEFLOW_ADMIN_KEY || "";
    if (!serverKey || key !== serverKey) return false;
    return true;
}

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

    await db.query(`create index if not exists "SupportChatMessage_ticket_idx" on "SupportChatMessage" ("ticketId");`);
    await db.query(`create index if not exists "SupportChatMessage_tenant_idx" on "SupportChatMessage" ("tenantSlug");`);
}

export async function GET(req: Request) {
    try {
        if (!requireAdmin(req)) {
            return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
        }

        const url = new URL(req.url);
        const status = (url.searchParams.get("status") || "open").trim(); // open | done | all
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 20)));

        const where = status === "all" ? "" : `where status = $1`;
        const params: any[] = [];
        if (status !== "all") params.push(status);

        const q = `
      select id,
             "tenantSlug" as "tenantSlug",
             "tenantName" as "tenantName",
             subject, message, status,
             extract(epoch from created_at) * 1000 as "createdAt"
      from "SupportMessage"
      ${where}
      order by created_at desc
      limit ${limit}
    `;

        const rows = await db.query(q, params);
        const tickets = rows?.rows ?? rows ?? [];

        // ✅ notificação no admin (quantos tickets abertos)
        const newOpenCount =
            (await db.query(`select count(*)::int as total from "SupportMessage" where status = 'open'`))?.rows?.[0]?.total ?? 0;

        // ✅ badge “mensagens novas do cliente”
        let unreadCount = 0;
        try {
            await ensureSupportChatTable();
            unreadCount =
                (await db.query(
                    `select count(*)::int as total
           from "SupportChatMessage"
           where sender = 'client'
             and "readByAdmin" = false`
                ))?.rows?.[0]?.total ?? 0;
        } catch {
            unreadCount = 0;
        }

        return NextResponse.json({ ok: true, tickets, newOpenCount, unreadCount });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}