import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const tenant = String(body.tenant || "").trim();
        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });

        await db.query(
            `update support_tickets
       set client_seen_at = now(), updated_at = now()
       where tenant_slug = $1
         and admin_reply is not null
         and status = 'open'`,
            [tenant]
        );

        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}