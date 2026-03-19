import { randomUUID } from "crypto";
import { db } from "@/lib/db";

export type WhatsappLogStatus =
    | "sent"
    | "blocked"
    | "error";

export async function createWhatsappMessageLog(args: {
    tenantSlug: string;
    bookingId?: string | null;
    phone: string;
    message: string;
    type: string;
    status: WhatsappLogStatus;
    reason?: string | null;
}) {
    const id = `wlog_${randomUUID()}`;
    const createdAt = Date.now();

    await db.query(
        `
        INSERT INTO whatsapp_message_logs (
            id,
            tenant_slug,
            booking_id,
            phone,
            message,
            type,
            status,
            reason,
            created_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        `,
        [
            id,
            String(args.tenantSlug || "").trim(),
            args.bookingId ? String(args.bookingId).trim() : null,
            String(args.phone || "").trim(),
            String(args.message || "").trim(),
            String(args.type || "").trim(),
            String(args.status || "").trim(),
            args.reason ? String(args.reason).trim() : null,
            createdAt,
        ]
    );

    return { ok: true as const, id };
}

export async function listWhatsappMessageLogsByTenant(tenantSlug: string) {
    const result = await db.query(
        `
        SELECT *
        FROM whatsapp_message_logs
        WHERE tenant_slug = $1
        ORDER BY created_at DESC
        LIMIT 100
        `,
        [String(tenantSlug || "").trim()]
    );

    return result.rows;
}