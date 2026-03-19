import { NextRequest, NextResponse } from "next/server";
import {
    listBookingsForWhatsappReminder,
    markWhatsappReminderSent,
} from "@/lib/bookingsReminder";
import { sendWhatsappMessage } from "@/lib/sendWhatsappMessage";
import { db } from "@/lib/db";

function buildReminderMessage(args: {
    customerName: string;
    serviceName: string;
    dateISO: string;
    time: string;
}) {
    const firstName =
        String(args.customerName || "").trim().split(" ")[0] || "Cliente";

    return `Olá, ${firstName}! Passando para lembrar que seu agendamento de ${args.serviceName} é hoje às ${args.time}.`;
}

function isAuthorized(req: NextRequest) {
    const key = req.headers.get("x-job-key") || "";
    return Boolean(
        process.env.TIMEFLOW_ADMIN_KEY &&
        key === process.env.TIMEFLOW_ADMIN_KEY
    );
}

function bookingDateTimeToTimestamp(dateISO: string, time: string) {
    const iso = `${dateISO}T${time}:00`;
    const date = new Date(iso);
    return date.getTime();
}

export async function POST(req: NextRequest) {
    try {
        if (!isAuthorized(req)) {
            return NextResponse.json(
                { ok: false, error: "UNAUTHORIZED" },
                { status: 401 }
            );
        }

        const now = Date.now();
        const targetMs = now + 60 * 60 * 1000;
        const windowStartMs = targetMs - 5 * 60 * 1000;
        const windowEndMs = targetMs + 5 * 60 * 1000;

        const rawResult = await db.query(
            `
            SELECT
                id,
                tenant_slug,
                customer_name,
                customer_phone,
                service_name,
                date_iso,
                time,
                payment_status,
                whatsapp_reminder_sent_at
            FROM bookings
            WHERE payment_status = 'PAGO'
              AND COALESCE(customer_phone, '') <> ''
              AND whatsapp_reminder_sent_at IS NULL
            ORDER BY date_iso ASC, time ASC
            `
        );

        const debugCandidates = rawResult.rows.map((row) => {
            const ts = bookingDateTimeToTimestamp(row.date_iso, row.time);

            return {
                id: row.id,
                tenantSlug: row.tenant_slug,
                customerName: row.customer_name,
                phone: row.customer_phone,
                serviceName: row.service_name,
                dateISO: row.date_iso,
                time: row.time,
                paymentStatus: row.payment_status,
                whatsappReminderSentAt: row.whatsapp_reminder_sent_at,
                bookingTimestamp: ts,
                bookingDateLocal:
                    Number.isFinite(ts) ? new Date(ts).toString() : "INVALID_DATE",
                insideWindow: ts >= windowStartMs && ts <= windowEndMs,
            };
        });

        const bookings = await listBookingsForWhatsappReminder(
            windowStartMs,
            windowEndMs
        );

        const results: any[] = [];

        for (const booking of bookings) {
            const message = buildReminderMessage({
                customerName: booking.customer_name,
                serviceName: booking.service_name,
                dateISO: booking.date_iso,
                time: booking.time,
            });

            const sendResult = await sendWhatsappMessage({
                slug: booking.tenant_slug,
                phone: booking.customer_phone,
                message,
                type: "automatic",
                bookingId: booking.id,
            });

            if (sendResult.ok) {
                await markWhatsappReminderSent(booking.id);
            }

            results.push({
                bookingId: booking.id,
                tenantSlug: booking.tenant_slug,
                phone: booking.customer_phone,
                ok: sendResult.ok,
                error: sendResult.ok ? null : sendResult.error,
                reason: sendResult.ok ? null : sendResult.reason ?? null,
            });
        }

        return NextResponse.json({
            ok: true,
            debug: {
                now,
                nowLocal: new Date(now).toString(),
                targetMs,
                targetLocal: new Date(targetMs).toString(),
                windowStartMs,
                windowStartLocal: new Date(windowStartMs).toString(),
                windowEndMs,
                windowEndLocal: new Date(windowEndMs).toString(),
                totalCandidatesBeforeWindow: debugCandidates.length,
                candidates: debugCandidates,
            },
            totalFound: bookings.length,
            processed: results.length,
            results,
        });
    } catch (e: any) {
        console.error("WHATSAPP REMINDERS JOB ERROR:", e);

        return NextResponse.json(
            {
                ok: false,
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}