import { db } from "@/lib/db";

export type PaymentStatus = "PENDENTE" | "PAGO" | "RECUSADO" | "CANCELADO";

export type Booking = {
    id: string;
    tenantSlug: string;

    staffName: string;
    serviceName: string;

    dateISO: string; // YYYY-MM-DD
    time: string; // HH:MM

    customerName: string;
    customerPhone: string;
    customerCpf?: string;
    customerEmail?: string;

    paymentStatus: PaymentStatus;

    paymentDraftId?: string;
    paymentId?: string | number;
    mpStatus?: string;
    mpStatusDetail?: string;
    paymentRaw?: any;

    whatsappReminderSentAt?: number | null;

    createdAt: number;
    updatedAt: number;
};

type CreateBookingInput = Omit<
    Booking,
    "id" | "createdAt" | "updatedAt" | "whatsappReminderSentAt"
>;

type CreateBookingResult =
    | { ok: true; booking: Booking }
    | { ok: false; error: "SLOT_TAKEN" | "UNKNOWN" };

type UpdateBookingPaymentExtra = {
    paymentDraftId?: string;
    paymentId?: string | number;
    mpStatus?: string;
    mpStatusDetail?: string;
    raw?: any;
};

function makeId() {
    return `bk_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function mapRowToBooking(row: any): Booking {
    return {
        id: String(row.id),
        tenantSlug: String(row.tenant_slug),

        staffName: String(row.staff_name),
        serviceName: String(row.service_name),

        dateISO: String(row.date_iso),
        time: String(row.time),

        customerName: String(row.customer_name),
        customerPhone: String(row.customer_phone),
        customerCpf: row.customer_cpf ?? undefined,
        customerEmail: row.customer_email ?? undefined,

        paymentStatus: String(row.payment_status) as PaymentStatus,

        paymentDraftId: row.payment_draft_id ?? undefined,
        paymentId: row.payment_id ?? undefined,
        mpStatus: row.mp_status ?? undefined,
        mpStatusDetail: row.mp_status_detail ?? undefined,
        paymentRaw: row.payment_raw ?? undefined,

        whatsappReminderSentAt:
            row.whatsapp_reminder_sent_at != null
                ? Number(row.whatsapp_reminder_sent_at)
                : null,

        createdAt: Number(row.created_at),
        updatedAt: Number(row.updated_at),
    };
}

export async function listBookings(): Promise<Booking[]> {
    const result = await db.query(
        `
        SELECT *
        FROM bookings
        ORDER BY created_at DESC
        `
    );

    return result.rows.map(mapRowToBooking);
}

export async function listBookingsByTenant(tenantSlug: string): Promise<Booking[]> {
    const safeSlug = String(tenantSlug || "").trim();

    const result = await db.query(
        `
        SELECT *
        FROM bookings
        WHERE tenant_slug = $1
        ORDER BY created_at DESC
        `,
        [safeSlug]
    );

    return result.rows.map(mapRowToBooking);
}

export async function getBookingById(id: string): Promise<Booking | null> {
    const safeId = String(id || "").trim();

    const result = await db.query(
        `
        SELECT *
        FROM bookings
        WHERE id = $1
        LIMIT 1
        `,
        [safeId]
    );

    const row = result.rows[0];
    return row ? mapRowToBooking(row) : null;
}

export async function getBookingByDraftId(draftId: string): Promise<Booking | null> {
    const clean = String(draftId || "").replace(/^ref:\s*/i, "").trim();

    const result = await db.query(
        `
        SELECT *
        FROM bookings
        WHERE payment_draft_id = $1
        LIMIT 1
        `,
        [clean]
    );

    const row = result.rows[0];
    return row ? mapRowToBooking(row) : null;
}

export async function createBooking(
    input: CreateBookingInput
): Promise<CreateBookingResult> {
    try {
        const now = Date.now();
        const id = makeId();

        const tenantSlug = String(input.tenantSlug || "").trim();
        const staffName = String(input.staffName || "").trim();
        const serviceName = String(input.serviceName || "").trim();
        const dateISO = String(input.dateISO || "").trim();
        const time = String(input.time || "").trim();
        const customerName = String(input.customerName || "").trim();
        const customerPhone = String(input.customerPhone || "").trim();
        const customerCpf = input.customerCpf ? String(input.customerCpf).trim() : null;
        const customerEmail = input.customerEmail ? String(input.customerEmail).trim() : null;
        const paymentStatus = String(input.paymentStatus || "PENDENTE").trim() as PaymentStatus;
        const paymentDraftId = input.paymentDraftId
            ? String(input.paymentDraftId).trim()
            : null;
        const paymentId =
            input.paymentId != null ? String(input.paymentId).trim() : null;
        const mpStatus = input.mpStatus ? String(input.mpStatus).trim() : null;
        const mpStatusDetail = input.mpStatusDetail
            ? String(input.mpStatusDetail).trim()
            : null;
        const paymentRaw = input.paymentRaw ?? null;

        const insertResult = await db.query(
            `
            INSERT INTO bookings (
                id,
                tenant_slug,
                staff_name,
                service_name,
                date_iso,
                time,
                customer_name,
                customer_phone,
                customer_cpf,
                customer_email,
                payment_status,
                payment_draft_id,
                payment_id,
                mp_status,
                mp_status_detail,
                payment_raw,
                whatsapp_reminder_sent_at,
                created_at,
                updated_at
            )
            SELECT
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                $11, $12, $13, $14, $15, $16, NULL, $17, $18
            WHERE NOT EXISTS (
                SELECT 1
                FROM bookings
                WHERE tenant_slug = $19
                  AND date_iso = $20
                  AND time = $21
            )
            RETURNING *
            `,
            [
                id,
                tenantSlug,
                staffName,
                serviceName,
                dateISO,
                time,
                customerName,
                customerPhone,
                customerCpf,
                customerEmail,
                paymentStatus,
                paymentDraftId,
                paymentId,
                mpStatus,
                mpStatusDetail,
                paymentRaw,
                now,
                now,
                tenantSlug,
                dateISO,
                time,
            ]
        );

        const row = insertResult.rows[0];

        if (!row) {
            return { ok: false, error: "SLOT_TAKEN" };
        }

        return {
            ok: true,
            booking: mapRowToBooking(row),
        };
    } catch (error) {
        console.error("createBooking error:", error);
        return { ok: false, error: "UNKNOWN" };
    }
}

export async function updateBookingPaymentStatus(
    bookingId: string,
    paymentStatus: PaymentStatus,
    extra?: UpdateBookingPaymentExtra
) {
    const safeBookingId = String(bookingId || "").trim();

    const current = await getBookingById(safeBookingId);
    if (!current) {
        return { ok: false as const, error: "NOT_FOUND" as const };
    }

    const nextPaymentDraftId =
        extra?.paymentDraftId !== undefined
            ? String(extra.paymentDraftId || "").trim() || null
            : current.paymentDraftId ?? null;

    const nextPaymentId =
        extra?.paymentId !== undefined && extra?.paymentId != null
            ? String(extra.paymentId).trim()
            : current.paymentId != null
                ? String(current.paymentId)
                : null;

    const nextMpStatus =
        extra?.mpStatus !== undefined
            ? String(extra.mpStatus || "").trim() || null
            : current.mpStatus ?? null;

    const nextMpStatusDetail =
        extra?.mpStatusDetail !== undefined
            ? String(extra.mpStatusDetail || "").trim() || null
            : current.mpStatusDetail ?? null;

    const nextPaymentRaw =
        extra?.raw !== undefined ? extra.raw : current.paymentRaw ?? null;

    const now = Date.now();

    const result = await db.query(
        `
        UPDATE bookings
        SET
            payment_status = $1,
            payment_draft_id = $2,
            payment_id = $3,
            mp_status = $4,
            mp_status_detail = $5,
            payment_raw = $6,
            updated_at = $7
        WHERE id = $8
        RETURNING *
        `,
        [
            paymentStatus,
            nextPaymentDraftId,
            nextPaymentId,
            nextMpStatus,
            nextMpStatusDetail,
            nextPaymentRaw,
            now,
            safeBookingId,
        ]
    );

    const row = result.rows[0];

    if (!row) {
        return { ok: false as const, error: "NOT_FOUND" as const };
    }

    return {
        ok: true as const,
        booking: mapRowToBooking(row),
    };
}

export async function markWhatsappReminderSent(bookingId: string) {
    const safeBookingId = String(bookingId || "").trim();
    const now = Date.now();

    const result = await db.query(
        `
        UPDATE bookings
        SET
            whatsapp_reminder_sent_at = $1,
            updated_at = $2
        WHERE id = $3
        RETURNING *
        `,
        [now, now, safeBookingId]
    );

    const row = result.rows[0];

    if (!row) {
        return { ok: false as const, error: "NOT_FOUND" as const };
    }

    return {
        ok: true as const,
        booking: mapRowToBooking(row),
    };
}

export async function listBookingsForWhatsappReminder(
    windowStartMs: number,
    windowEndMs: number
): Promise<Booking[]> {
    const start = Number(windowStartMs);
    const end = Number(windowEndMs);

    const result = await db.query(
        `
        SELECT *
        FROM bookings
        WHERE payment_status = 'PAGO'
          AND COALESCE(customer_phone, '') <> ''
          AND whatsapp_reminder_sent_at IS NULL
          AND (
              (EXTRACT(EPOCH FROM ((date_iso || ' ' || time)::timestamp)) * 1000)
              BETWEEN $1 AND $2
          )
        ORDER BY date_iso ASC, time ASC
        `,
        [start, end]
    );

    return result.rows.map(mapRowToBooking);
}