import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        const { id } = await ctx.params;
        const bookingId = String(id || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!bookingId) return NextResponse.json({ ok: false, error: "ID_REQUIRED" }, { status: 400 });

        const body = await req.json().catch(() => ({}));
        const dateISO = String(body?.dateISO || "").trim();
        const time = String(body?.time || "").trim();

        if (!dateISO) return NextResponse.json({ ok: false, error: "DATE_REQUIRED" }, { status: 400 });
        if (!time) return NextResponse.json({ ok: false, error: "TIME_REQUIRED" }, { status: 400 });

        // confirma booking do tenant
        const exists = await db.query(
            `select id from "Booking" where id = $1 and "tenantSlug" = $2 limit 1`,
            [bookingId, tenant]
        );
        if (!exists?.rows?.[0]?.id) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

        // valida conflito (mesmo tenant + dateISO + time)
        const conflict = await db.query(
            `
      select id
      from "Booking"
      where "tenantSlug" = $1
        and "dateISO" = $2
        and time = $3
        and id <> $4
      limit 1
      `,
            [tenant, dateISO, time, bookingId]
        );
        if (conflict?.rows?.[0]?.id) {
            return NextResponse.json({ ok: false, error: "SLOT_UNAVAILABLE" }, { status: 409 });
        }

        // tenta conflito em bloqueio (se existir)
        try {
            const b = await db.query(
                `
        select id
        from "BookingBlock"
        where "tenantSlug" = $1
          and "dateISO" = $2
          and time = $3
          and (("bookingId" is null) or ("bookingId" <> $4))
        limit 1
        `,
                [tenant, dateISO, time, bookingId]
            );
            if (b?.rows?.[0]?.id) {
                return NextResponse.json({ ok: false, error: "SLOT_BLOCKED" }, { status: 409 });
            }
        } catch {
            // sem tabela de bloqueio, segue
        }

        // atualiza booking
        await db.query(
            `update "Booking" set "dateISO" = $1, time = $2 where id = $3 and "tenantSlug" = $4`,
            [dateISO, time, bookingId, tenant]
        );

        // tenta sincronizar bloqueio (se existir)
        try {
            // remove bloqueio antigo do booking e cria/atualiza o novo (se você usa essa tabela)
            await db.query(`delete from "BookingBlock" where "bookingId" = $1`, [bookingId]);
            await db.query(
                `insert into "BookingBlock" (id, "tenantSlug", "dateISO", time, "bookingId")
         values ($1, $2, $3, $4, $5)`,
                [`bb_${Date.now()}`, tenant, dateISO, time, bookingId]
            );
        } catch {
            // se não existir tabela, ok
        }

        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}