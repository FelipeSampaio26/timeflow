import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function requireAdmin(req: Request) {
    const key = req.headers.get("x-admin-key") || "";
    const serverKey = process.env.TIMEFLOW_ADMIN_KEY || "";
    if (!serverKey || key !== serverKey) return false;
    return true;
}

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

    await db.query(`create index if not exists "SupportChatMessage_ticket_idx" on "SupportChatMessage" ("ticketId");`);
    await db.query(`create index if not exists "SupportChatMessage_tenant_idx" on "SupportChatMessage" ("tenantSlug");`);
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        if (!requireAdmin(req)) return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const t = await db.query(
            `select id, "tenantSlug" as "tenantSlug", "tenantName" as "tenantName",
              subject, message, status,
              extract(epoch from created_at) * 1000 as "createdAt"
       from "SupportMessage"
       where id = $1
       limit 1`,
            [ticketId]
        );

        const ticket = t?.rows?.[0] ?? null;
        if (!ticket) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        await ensureSupportChatTable();

        // marca mensagens do cliente como lidas pelo admin
        await db.query(
            `update "SupportChatMessage"
       set "readByAdmin" = true
       where "ticketId" = $1
         and sender = 'client'
         and "readByAdmin" = false`,
            [ticketId]
        );

        const msgs = await db.query(
            `select id, sender, message,
              "readByAdmin" as "readByAdmin",
              "readByClient" as "readByClient",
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
        if (!requireAdmin(req)) return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const body = await req.json().catch(() => ({}));
        const message = String(body?.message || "").trim();
        if (!message || message.length < 1) return NextResponse.json({ ok: false, error: "MESSAGE_REQUIRED" }, { status: 400 });

        // pega tenantSlug do ticket
        const t = await db.query(`select "tenantSlug" from "SupportMessage" where id = $1 limit 1`, [ticketId]);
        const tenantSlug = String(t?.rows?.[0]?.tenantSlug || "").trim();
        if (!tenantSlug) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        await ensureSupportChatTable();

        await db.query(
            `insert into "SupportChatMessage"
       (id, "ticketId", "tenantSlug", sender, message, "readByAdmin", "readByClient")
       values ($1, $2, $3, 'admin', $4, true, false)`,
            [makeId(), ticketId, tenantSlug, message]
        );

        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        if (!requireAdmin(req)) return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });

        const { id } = await ctx.params;
        const safeId = String(id || "").trim();
        if (!safeId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const body = await req.json().catch(() => ({}));
        const nextStatus = String(body?.status || "done").trim(); // done | open

        if (nextStatus !== "done" && nextStatus !== "open") {
            return NextResponse.json({ ok: false, error: "INVALID_STATUS" }, { status: 400 });
        }

        await db.query(`update "SupportMessage" set status = $1 where id = $2`, [nextStatus, safeId]);
        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}