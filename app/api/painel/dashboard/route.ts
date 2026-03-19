import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function todayISO_SP() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** MVP: cria tabela de chat se não existir (não quebra nada do que você já tem) */
async function ensureSupportChatTable() {
    await db.query(`
    create table if not exists "SupportChatMessage" (
      id text primary key,
      "ticketId" text not null,
      "tenantSlug" text not null,
      sender text not null, -- 'client' | 'admin'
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
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        if (!tenant) {
            return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        }

        const todayISO = todayISO_SP();

        // 🔥 futuros (>= hoje)
        const futuros =
            (await db.query(
                `select count(*)::int as total
         from "Booking"
         where "tenantSlug" = $1
           and "dateISO" >= $2`,
                [tenant, todayISO]
            ))?.rows?.[0]?.total ?? 0;

        // 🔥 somente hoje
        const hoje =
            (await db.query(
                `select count(*)::int as total
         from "Booking"
         where "tenantSlug" = $1
           and "dateISO" = $2`,
                [tenant, todayISO]
            ))?.rows?.[0]?.total ?? 0;

        // ✅ chamados abertos
        const openTickets =
            (await db.query(
                `select count(*)::int as total
         from "SupportMessage"
         where "tenantSlug" = $1
           and status = 'open'`,
                [tenant]
            ))?.rows?.[0]?.total ?? 0;

        // ✅ mensagens do admin não lidas pelo cliente (badge/card)
        let unreadFromAdmin = 0;
        try {
            await ensureSupportChatTable();
            unreadFromAdmin =
                (await db.query(
                    `select count(*)::int as total
           from "SupportChatMessage"
           where "tenantSlug" = $1
             and sender = 'admin'
             and "readByClient" = false`,
                    [tenant]
                ))?.rows?.[0]?.total ?? 0;
        } catch {
            unreadFromAdmin = 0;
        }

        return NextResponse.json({
            ok: true,
            futuros,
            hoje,
            openTickets,
            unreadFromAdmin,
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}