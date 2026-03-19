import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function id() {
    return "st_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const tenant = String(body.tenant || "").trim();
        const subject = String(body.subject || "").trim();
        const message = String(body.message || "").trim();
        const tenantName = body.tenantName ? String(body.tenantName).trim() : null;

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!subject) return NextResponse.json({ ok: false, error: "SUBJECT_REQUIRED" }, { status: 400 });
        if (!message) return NextResponse.json({ ok: false, error: "MESSAGE_REQUIRED" }, { status: 400 });

        const ticketId = id();

        await db.query(
            `insert into support_tickets (id, tenant_slug, tenant_name, subject, message, status)
       values ($1,$2,$3,$4,$5,'open')`,
            [ticketId, tenant, tenantName, subject, message]
        );

        return NextResponse.json({ ok: true, id: ticketId });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}