import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function makeId() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function toMs(v: any): number {
    // pg às vezes devolve numeric/bigint como string
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim()) {
        const s = v.trim();
        // "1710000000000"
        if (/^\d+(\.\d+)?$/.test(s)) {
            const n = Number(s);
            return Number.isFinite(n) ? n : 0;
        }
        // ISO
        const d = new Date(s);
        const ms = d.getTime();
        return Number.isFinite(ms) ? ms : 0;
    }
    if (v instanceof Date) {
        const ms = v.getTime();
        return Number.isFinite(ms) ? ms : 0;
    }
    return 0;
}

function normalizeTicket(row: any) {
    if (!row) return null;
    return {
        ...row,
        createdAt: toMs(row.createdAt),
    };
}

function normalizeMessages(rows: any[]) {
    const arr = Array.isArray(rows) ? rows : [];
    return arr.map((m) => ({
        ...m,
        createdAt: toMs(m?.createdAt),
    }));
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
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        // ticket
        const t = await db.query(
            `select id, subject, message, status,
              "tenantSlug" as "tenantSlug",
              "tenantName" as "tenantName",
              (extract(epoch from created_at) * 1000) as "createdAt"
       from "SupportMessage"
       where id = $1 and "tenantSlug" = $2
       limit 1`,
            [ticketId, tenant]
        );

        const ticketRaw = t?.rows?.[0] ?? null;
        if (!ticketRaw) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        await ensureSupportChatTable();

        // marca mensagens do admin como lidas pelo cliente
        await db.query(
            `update "SupportChatMessage"
       set "readByClient" = true
       where "ticketId" = $1
         and "tenantSlug" = $2
         and sender = 'admin'
         and "readByClient" = false`,
            [ticketId, tenant]
        );

        const msgs = await db.query(
            `select id, sender, message,
              "readByAdmin" as "readByAdmin",
              "readByClient" as "readByClient",
              (extract(epoch from created_at) * 1000) as "createdAt"
       from "SupportChatMessage"
       where "ticketId" = $1 and "tenantSlug" = $2
       order by created_at asc`,
            [ticketId, tenant]
        );

        const ticket = normalizeTicket(ticketRaw);
        const messages = normalizeMessages(msgs?.rows ?? []);

        return NextResponse.json({ ok: true, ticket, messages });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        const { id } = await ctx.params;
        const ticketId = String(id || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!ticketId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const body = await req.json().catch(() => ({}));
        const message = String(body?.message || "").trim();
        if (!message || message.length < 1) {
            return NextResponse.json({ ok: false, error: "MESSAGE_REQUIRED" }, { status: 400 });
        }

        // confirma ticket do tenant
        const t = await db.query(
            `select id from "SupportMessage" where id = $1 and "tenantSlug" = $2 limit 1`,
            [ticketId, tenant]
        );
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