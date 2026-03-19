import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function buildSlots() {
    // MVP: 08:00 até 20:00 de 30 em 30 (você pode mudar pra 15 se quiser)
    const out: string[] = [];
    for (let h = 8; h <= 20; h++) {
        for (const m of [0, 30]) {
            if (h === 20 && m > 0) continue;
            out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
        }
    }
    return out;
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();
        const date = String(searchParams.get("date") || "").trim(); // YYYY-MM-DD
        const bookingId = String(searchParams.get("bookingId") || "").trim();

        if (!tenant) return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        if (!date) return NextResponse.json({ ok: false, error: "DATE_REQUIRED" }, { status: 400 });

        const baseSlots = buildSlots();

        // 1) bookings ocupados (ignora o booking atual)
        let busyTimes: string[] = [];
        try {
            const q = await db.query(
                `
        select time
        from "Booking"
        where "tenantSlug" = $1
          and "dateISO" = $2
          and (id <> $3 or $3 = '')
      `,
                [tenant, date, bookingId]
            );
            busyTimes = (q?.rows ?? []).map((r: any) => String(r.time || "").trim()).filter(Boolean);
        } catch {
            // se sua tabela não for "Booking", não explode (me diga o nome real que eu ajusto)
            busyTimes = [];
        }

        // 2) bloqueios (se existir)
        let blockedTimes: string[] = [];
        try {
            const q2 = await db.query(
                `
        select time
        from "BookingBlock"
        where "tenantSlug" = $1
          and "dateISO" = $2
          and (("bookingId" is null) or ("bookingId" <> $3) or $3 = '')
      `,
                [tenant, date, bookingId]
            );
            blockedTimes = (q2?.rows ?? []).map((r: any) => String(r.time || "").trim()).filter(Boolean);
        } catch {
            blockedTimes = [];
        }

        const busy = new Set([...busyTimes, ...blockedTimes]);

        const slots = baseSlots.filter((s) => !busy.has(s));

        return NextResponse.json({ ok: true, slots });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e?.message ?? "INTERNAL_ERROR" }, { status: 500 });
    }
}