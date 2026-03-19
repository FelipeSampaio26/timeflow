import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function makeId() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

/** MVP: cria tabela de chat se não existir */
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

async function tryGetTenantName(tenantSlug: string): Promise<string | null> {
    try {
        const r = await db.query(`select name from "Tenant" where slug = $1 limit 1`, [tenantSlug]);
        const nm = r?.rows?.[0]?.name;
        return nm ? String(nm).trim() : null;
    } catch {
        return null;
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));

        const tenant = String(body?.tenant || "").trim();
        const subject = String(body?.subject || "").trim();
        const message = String(body?.message || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!subject || subject.length < 3) return NextResponse.json({ ok: false, error: "SUBJECT_REQUIRED" }, { status: 400 });
        if (!message || message.length < 10) return NextResponse.json({ ok: false, error: "MESSAGE_TOO_SHORT" }, { status: 400 });

        const id = makeId();

        // ✅ tenta descobrir nome do tenant automaticamente
        const tenantName = (await tryGetTenantName(tenant)) ?? null;

        // ✅ ticket (sua tabela atual)
        await db.query(
            `insert into "SupportMessage" (id, "tenantSlug", "tenantName", subject, message, status)
       values ($1, $2, $3, $4, $5, 'open')`,
            [id, tenant, tenantName, subject, message]
        );

        // ✅ primeira mensagem vira chat também (para o mini chat)
        await ensureSupportChatTable();
        await db.query(
            `insert into "SupportChatMessage" (id, "ticketId", "tenantSlug", sender, message, "readByAdmin", "readByClient")
       values ($1, $2, $3, 'client', $4, false, true)`,
            [makeId(), id, tenant, message]
        );

        return NextResponse.json({ ok: true, id });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}