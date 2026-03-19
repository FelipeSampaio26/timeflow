import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function makeId() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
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
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const t = await db.query(
            `select id, "tenantSlug" as "tenantSlug", subject, message, status,
              extract(epoch from created_at) * 1000 as "createdAt"
       from "SupportMessage"
       where id = $1 and "tenantSlug" = $2
       limit 1`,
            [ticketId, tenant]
        );

        const ticket = t?.rows?.[0] ?? null;
        if (!ticket) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        await ensureSupportChatTable();

        // marca mensagens do admin como lidas pelo cliente
        await db.query(
            `update "SupportChatMessage"
       set "readByClient" = true
       where "ticketId" = $1
         and sender = 'admin'
         and "readByClient" = false`,
            [ticketId]
        );

        const msgs = await db.query(
            `select id, sender, message,
              extract(epoch from created_at) * 1000 as "createdAt"
       from "SupportChatMessage"
       where "ticketId" = $1
       order by created_at asc`,
            [ticketId]
        );

        return NextResponse.json({ ok: true, ticket, messages: msgs?.rows ?? [] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        const body = await req.json().catch(() => ({}));
        const tenant = String(body?.tenant || "").trim();
        const message = String(body?.message || "").trim();

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });
        if (!message) return NextResponse.json({ ok: false, error: "MESSAGE_REQUIRED" }, { status: 400 });

        // garante que ticket é desse tenant
        const t = await db.query(`select id from "SupportMessage" where id = $1 and "tenantSlug" = $2 limit 1`, [ticketId, tenant]);
        if (!t?.rows?.[0]?.id) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        await ensureSupportChatTable();

        await db.query(
            `insert into "SupportChatMessage"
       (id, "ticketId", "tenantSlug", sender, message, "readByAdmin", "readByClient")
       values ($1, $2, $3, 'client', $4, false, true)`,
            [makeId(), ticketId, tenant, message]
        );

        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}