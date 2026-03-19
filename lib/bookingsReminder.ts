import { db } from "@/lib/db";

export type ReminderBookingRow = {
    id: string;
    tenant_slug: string;
    customer_name: string;
    customer_phone: string;
    service_name: string;
    date_iso: string;
    time: string;
    payment_status: string;
    whatsapp_reminder_sent_at: number | null;
};

function bookingDateTimeToTimestamp(dateISO: string, time: string) {
    const iso = `${dateISO}T${time}:00`;
    const date = new Date(iso);
    return date.getTime();
}

export async function listBookingsForWhatsappReminder(
    windowStartMs: number,
    windowEndMs: number
): Promise<ReminderBookingRow[]> {
    const result = await db.query(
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

    return result.rows.filter((row) => {
        const ts = bookingDateTimeToTimestamp(row.date_iso, row.time);
        return ts >= windowStartMs && ts <= windowEndMs;
    });
}

export async function markWhatsappReminderSent(bookingId: string) {
    const now = Date.now();

    const result = await db.query(
        `
        UPDATE bookings
        SET
            whatsapp_reminder_sent_at = $1,
            updated_at = $2
        WHERE id = $3
        RETURNING id
        `,
        [now, now, bookingId]
    );

    return {
        ok: Number(result.rowCount ?? 0) > 0,
    };
}