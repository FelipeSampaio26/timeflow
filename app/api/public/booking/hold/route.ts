import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";

function hhmmToMin(hhmm: string) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
}

export async function POST(req: NextRequest) {
    const client = await db.connect();

    try {
        const body = await req.json();

        const {
            tenantSlug,
            staffName,
            dateISO,
            time,
            durationMinutes = 60,
            gapMinutes = 15,
            customerName,
            customerPhone,
        } = body;

        if (!tenantSlug || !staffName || !dateISO || !time) {
            return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
        }

        await client.query("BEGIN");

        // 🔒 trava por slot (evita corrida)
        await client.query(
            `SELECT pg_advisory_xact_lock(hashtext($1))`,
            [`${tenantSlug}:${staffName}:${dateISO}:${time}`]
        );

        const candidateStart = hhmmToMin(time);
        const candidateEnd = candidateStart + durationMinutes + gapMinutes;

        // 🔥 verifica bookings reais
        const existing = await client.query(
            `
            SELECT time
            FROM bookings
            WHERE tenant_slug = $1
              AND staff_name = $2
              AND date_iso = $3
              AND payment_status != 'CANCELADO'
            `,
            [tenantSlug, staffName, dateISO]
        );

        for (const row of existing.rows) {
            const bookedStart = hhmmToMin(row.time);
            const bookedEnd = bookedStart + durationMinutes + gapMinutes;

            if (
                (candidateStart >= bookedStart && candidateStart < bookedEnd) ||
                (candidateEnd > bookedStart && candidateStart < bookedStart)
            ) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { error: "Horário já ocupado." },
                    { status: 409 }
                );
            }
        }

        // 🔥 verifica holds ativas
        const holds = await client.query(
            `
            SELECT time
            FROM booking_holds
            WHERE tenant_slug = $1
              AND staff_name = $2
              AND date_iso = $3
              AND status = 'active'
              AND expires_at > NOW()
            `,
            [tenantSlug, staffName, dateISO]
        );

        for (const row of holds.rows) {
            const holdStart = hhmmToMin(row.time);
            const holdEnd = holdStart + durationMinutes + gapMinutes;

            if (
                (candidateStart >= holdStart && candidateStart < holdEnd) ||
                (candidateEnd > holdStart && candidateStart < holdStart)
            ) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { error: "Horário reservado por outro cliente." },
                    { status: 409 }
                );
            }
        }

        const holdId = randomUUID();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

        await client.query(
            `
            INSERT INTO booking_holds (
                id,
                tenant_slug,
                staff_name,
                date_iso,
                time,
                service_duration_minutes,
                gap_minutes,
                customer_name,
                customer_phone,
                expires_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            `,
            [
                holdId,
                tenantSlug,
                staffName,
                dateISO,
                time,
                durationMinutes,
                gapMinutes,
                customerName,
                customerPhone,
                expiresAt,
            ]
        );

        await client.query("COMMIT");

        return NextResponse.json({
            ok: true,
            holdId,
            expiresAt,
        });
    } catch (err: any) {
        await client.query("ROLLBACK");
        console.error(err);
        return NextResponse.json(
            { error: "Erro ao segurar horário" },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}