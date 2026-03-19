import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomUUID } from "crypto";

type BookingPayStatus = "PENDENTE" | "PAGO" | "RECUSADO" | "CANCELADO";
type PaymentMode = "MP" | "SUBSCRIPTION";
type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";
type PaymentMethod = "pix" | "card" | "cash" | "other";
type SaleSource = "online" | "presential";

type IncomingProduct = {
    id?: string;
    productId?: string;
    name?: string;
    price?: number;
    quantity?: number;
    imageUrl?: string | null;
};

function mapPaymentRowToBookingStatus(st: any): BookingPayStatus {
    const s = String(st ?? "").toLowerCase();
    if (s === "approved") return "PAGO";
    if (s === "rejected") return "RECUSADO";
    if (s === "cancelled") return "CANCELADO";
    return "PENDENTE";
}

/* -------------------- helpers -------------------- */

function toMinutes(hhmm: string): number {
    const m = String(hhmm ?? "").match(/^(\d{2}):(\d{2})$/);
    if (!m) return NaN;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return NaN;
    return hh * 60 + mm;
}

function generatePickupCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
}

function clampInt(v: any, fallback: number, min: number, max: number) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    const i = Math.floor(n);
    return Math.max(min, Math.min(max, i));
}

function onlyDigits(v: any) {
    return String(v ?? "").replace(/\D+/g, "");
}

function safeStr(v: any) {
    return String(v ?? "").trim();
}

function toNumber(v: any, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function yearMonthNow() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

function generateOrderNumberFromLast(lastOrderNumber?: string | null) {
    const current = Number(String(lastOrderNumber ?? "").replace(/\D/g, ""));
    const next = Number.isFinite(current) && current > 0 ? current + 1 : 1001;
    return `#${next}`;
}

function mapBookingStatusToSaleStatus(status: BookingPayStatus): SaleStatus {
    if (status === "PAGO") return "paid";
    if (status === "RECUSADO" || status === "CANCELADO") return "cancelled";
    return "pending";
}

function mapPaymentModeToPaymentMethod(
    mode: PaymentMode,
    paymentIdFinal: string | null,
    paymentType?: string
): PaymentMethod {
    if (mode === "SUBSCRIPTION") return "other";

    if (paymentType === "credit_card") return "card";
    if (paymentType === "debit_card") return "card";
    if (paymentType === "pix") return "pix";

    return "pix";
}

function normalizeProducts(input: any): IncomingProduct[] {
    if (!Array.isArray(input)) return [];

    return input
        .map((item) => ({
            id: safeStr(item?.id || item?.productId),
            productId: safeStr(item?.productId || item?.id),
            name: safeStr(item?.name),
            price: toNumber(item?.price, 0),
            quantity: toNumber(item?.quantity, 0),
            imageUrl: safeStr(item?.imageUrl) || null,
        }))
        .filter((item) => item.productId && item.quantity > 0);
}

/* -------------------- calendar settings -------------------- */

async function getCalendarSettings(
    tenantSlug: string
): Promise<{ intervalMinutes: number; bufferMinutes: number }> {
    let intervalMinutes = 30;
    let bufferMinutes = 15;

    try {
        const r = await db.query(
            `select site_config_json
               from "Tenant"
              where slug = $1
              limit 1`,
            [tenantSlug]
        );

        if (r.rowCount) {
            const site = r.rows[0]?.site_config_json ?? null;
            const cal = site?.calendarSettings ?? site?.calendar ?? null;

            intervalMinutes = clampInt(
                cal?.intervalMinutes,
                intervalMinutes,
                5,
                240
            );
            bufferMinutes = clampInt(
                cal?.bufferMinutes ?? cal?.gapMinutes,
                bufferMinutes,
                0,
                240
            );
        }
    } catch (err) {
        console.error("getCalendarSettings error:", err);
    }

    return { intervalMinutes, bufferMinutes };
}

/* -------------------- subscription consume -------------------- */

async function tryConsumeSubscription(
    client: any,
    tenantSlug: string,
    cpfRaw: string
) {
    const cpf = onlyDigits(cpfRaw);
    if (!cpf || cpf.length < 11) {
        return { ok: false as const, reason: "NO_CPF" };
    }

    const sub = await client.query(
        `select plan_id, plan_name, bookings_per_month, status
           from subscriptions
          where tenant_slug = $1 and cpf = $2
          limit 1`,
        [tenantSlug, cpf]
    );

    const s = sub.rows?.[0];
    if (!s) return { ok: false as const, reason: "NO_SUB" };

    if (String(s.status) !== "active") {
        return {
            ok: false as const,
            reason: "NOT_ACTIVE",
            status: s.status,
        };
    }

    const ym = yearMonthNow();

    const usage = await client.query(
        `select used_count
           from subscription_usage
          where tenant_slug = $1 and cpf = $2 and year_month = $3
          limit 1`,
        [tenantSlug, cpf, ym]
    );

    const used = Number(usage.rows?.[0]?.used_count ?? 0);
    const limit = Number(s.bookings_per_month ?? 0);
    const remaining = Math.max(0, limit - used);

    if (remaining <= 0) {
        return {
            ok: false as const,
            reason: "LIMIT_REACHED",
            used,
            limit,
            yearMonth: ym,
        };
    }

    const now = Date.now();

    await client.query(
        `insert into subscription_usage (id, tenant_slug, cpf, year_month, used_count, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (tenant_slug, cpf, year_month)
         do update set used_count = subscription_usage.used_count + 1,
                      updated_at = excluded.updated_at`,
        [`su_${randomUUID()}`, tenantSlug, cpf, ym, 1, now, now]
    );

    return {
        ok: true as const,
        cpf,
        yearMonth: ym,
        plan: {
            id: s.plan_id,
            name: s.plan_name,
            bookingsPerMonth: limit,
        },
        remainingAfter: remaining - 1,
    };
}

/* -------------------- products / sales -------------------- */

async function getTenantBySlug(client: any, tenantSlug: string) {
    const r = await client.query(
        `
        select id, slug, name
          from "Tenant"
         where slug = $1
         limit 1
        `,
        [tenantSlug]
    );

    return r.rows?.[0] ?? null;
}

async function createPendingSaleFromProducts(args: {
    client: any;
    tenantSlug: string;
    customerName: string;
    customerPhone: string;
    paymentDraftId: string | null;
    paymentIdFinal: string | null;
    bookingPayStatus: BookingPayStatus;
    paymentMode: PaymentMode;
    paymentType?: string | null;
    products: IncomingProduct[];
}) {
    const {
        client,
        tenantSlug,
        customerName,
        customerPhone,
        paymentDraftId,
        paymentIdFinal,
        bookingPayStatus,
        paymentMode,
        paymentType,
        products,
    } = args;
    if (!products.length) {
        return { sale: null, saleItems: [] as any[] };
    }

    const tenant = await getTenantBySlug(client, tenantSlug);
    if (!tenant?.id) {
        throw new Error("TENANT_NOT_FOUND_FOR_SALE");
    }

    const validatedItems: Array<{
        productId: string;
        productName: string;
        productImageUrl: string;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
    }> = [];

    for (const item of products) {
        const quantity = Math.floor(toNumber(item.quantity, 0));
        if (quantity <= 0) continue;

        const productRes = await client.query(
            `
            select
                id,
                name,
                image_url,
                sale_price,
                promo_price,
                discount_percent,
                stock,
                status
            from products
            where id = $1
              and tenant_id = $2
            limit 1
            `,
            [item.productId, tenant.id]
        );

        const product = productRes.rows?.[0];
        if (!product) {
            throw new Error(`PRODUCT_NOT_FOUND:${item.productId}`);
        }

        if (String(product.status) !== "active") {
            throw new Error(`PRODUCT_INACTIVE:${item.productId}`);
        }

        const stock = Number(product.stock ?? 0);
        if (quantity > stock) {
            throw new Error(`INSUFFICIENT_STOCK:${item.productId}`);
        }

        const unitPrice =
            Number(product.discount_percent) > 0 && product.promo_price != null
                ? Number(product.promo_price)
                : Number(product.sale_price);

        const totalPrice = Number((unitPrice * quantity).toFixed(2));

        validatedItems.push({
            productId: String(product.id),
            productName: safeStr(product.name) || safeStr(item.name) || "Produto",
            productImageUrl:
                safeStr(product.image_url) ||
                safeStr(item.imageUrl) ||
                "",
            quantity,
            unitPrice,
            totalPrice,
        });
    }

    if (!validatedItems.length) {
        return { sale: null, saleItems: [] as any[] };
    }

    const totalAmount = Number(
        validatedItems.reduce((acc, item) => acc + item.totalPrice, 0).toFixed(2)
    );

    const lastSaleResult = await client.query(
        `
        select order_number
          from sales
         where tenant_id = $1
         order by created_at desc
         limit 1
        `,
        [tenant.id]
    );

    const orderNumber = generateOrderNumberFromLast(
        lastSaleResult.rows?.[0]?.order_number
    );

    const saleId = randomUUID();
    const pickupCode = generatePickupCode();

    await client.query(
        `
        insert into sales (
            id,
            tenant_id,
            order_number,
            customer_name,
            customer_phone,
            sale_status,
            pickup_status,
            pickup_code,
            payment_method,
            seller_name,
            source,
            total_amount,
            payment_draft_id,
            payment_id,
            mp_status,
            created_at,
            updated_at
        )
        values (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW(),NOW()
        )
        `,
        [
            saleId,
            tenant.id,
            orderNumber,
            customerName || "Cliente Online",
            customerPhone || "",
            mapBookingStatusToSaleStatus(bookingPayStatus),
            "waiting",
            pickupCode,
            mapPaymentModeToPaymentMethod(
                paymentMode,
                paymentIdFinal,
                paymentType ?? undefined
            ),
            "online",
            "online",
            totalAmount,
            paymentDraftId,
            paymentIdFinal,
            bookingPayStatus === "PAGO" ? "approved" : "pending",
        ]
    );
    for (const item of validatedItems) {
        await client.query(
            `
            insert into sale_items (
                id,
                tenant_id,
                sale_id,
                product_id,
                product_name,
                product_image_url,
                quantity,
                unit_price,
                total_price,
                created_at
            )
            values ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
            `,
            [
                randomUUID(),
                tenant.id,
                saleId,
                item.productId,
                item.productName,
                item.productImageUrl,
                item.quantity,
                item.unitPrice,
                item.totalPrice,
            ]
        );
    }

    return {
        sale: {
            id: saleId,
            tenantId: tenant.id,
            orderNumber,
            totalAmount,
            pickupCode,
            pickupStatus: "waiting",
            paymentDraftId,
            paymentId: paymentIdFinal,
        },
        saleItems: validatedItems,
    };
}

/* -------------------- POST -------------------- */

export async function POST(req: Request) {
    let client: any = null;

    try {
        const body = await req.json();

        const tenantSlug = safeStr(body?.tenantSlug);
        const customerName = safeStr(body?.customerName);
        const customerPhone = safeStr(body?.customerPhone);
        const customerEmail =
            typeof body?.customerEmail === "string" ? body.customerEmail : null;

        const rawProducts = normalizeProducts(body?.products);
        const hasProducts = rawProducts.length > 0;
        const buyProductsOnly = body?.buyProductsOnly === true;

        const wantsBooking = !buyProductsOnly;

        if (!tenantSlug) {
            return NextResponse.json(
                { ok: false, error: "INVALID_INPUT", field: "tenantSlug" },
                { status: 400 }
            );
        }

        if (!customerName) {
            return NextResponse.json(
                { ok: false, error: "INVALID_INPUT", field: "customerName" },
                { status: 400 }
            );
        }

        if (!customerPhone) {
            return NextResponse.json(
                { ok: false, error: "INVALID_INPUT", field: "customerPhone" },
                { status: 400 }
            );
        }

        if (!wantsBooking && !hasProducts) {
            return NextResponse.json(
                { ok: false, error: "EMPTY_CHECKOUT" },
                { status: 400 }
            );
        }

        const staffName = safeStr(body?.staffName);
        const serviceName = safeStr(body?.serviceName);
        const dateISO = safeStr(body?.dateISO);
        const time = safeStr(body?.time);
        const now = Date.now();

        if (wantsBooking) {
            const bookingRequired = ["staffName", "serviceName", "dateISO", "time"] as const;

            for (const field of bookingRequired) {
                const value = safeStr(body?.[field]);
                if (!value) {
                    return NextResponse.json(
                        { ok: false, error: "INVALID_INPUT", field },
                        { status: 400 }
                    );
                }
            }
        }

        const paymentMode: PaymentMode =
            String(body?.paymentMode ?? "MP").toUpperCase() === "SUBSCRIPTION"
                ? "SUBSCRIPTION"
                : "MP";

        if (paymentMode === "SUBSCRIPTION" && hasProducts) {
            return NextResponse.json(
                {
                    ok: false,
                    error: "PRODUCTS_REQUIRE_MP",
                    message:
                        "Quando houver produtos no checkout, o pagamento precisa ser Mercado Pago.",
                },
                { status: 400 }
            );
        }

        const customerCpfRaw =
            typeof body.customerCpf === "string" ? body.customerCpf : "";
        const subscriptionCpfRaw =
            typeof body.subscriptionCpf === "string" ? body.subscriptionCpf : "";
        const cpfForSubscription = onlyDigits(
            subscriptionCpfRaw || customerCpfRaw
        );

        const { intervalMinutes, bufferMinutes } =
            await getCalendarSettings(tenantSlug);

        let tMin = NaN;
        if (wantsBooking) {
            tMin = toMinutes(time);
            if (!Number.isFinite(tMin)) {
                return NextResponse.json(
                    { ok: false, error: "INVALID_INPUT", field: "time" },
                    { status: 400 }
                );
            }
        }

        client = await db.connect();
        await client.query("BEGIN");

        if (wantsBooking) {
            const lockKey = `${tenantSlug}::${staffName}::${dateISO}`;
            await client.query(`select pg_advisory_xact_lock(hashtext($1))`, [
                lockKey,
            ]);
        }

        let subUse: any = { ok: false, reason: "NOT_REQUESTED" };

        if (paymentMode === "SUBSCRIPTION") {
            subUse = await tryConsumeSubscription(
                client,
                tenantSlug,
                cpfForSubscription
            );

            if (!subUse.ok) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {
                        ok: false,
                        error: "SUBSCRIPTION_NOT_ALLOWED",
                        reason: subUse.reason,
                        details: subUse,
                    },
                    { status: 402 }
                );
            }
        }

        let bookingPayStatus: BookingPayStatus =
            paymentMode === "SUBSCRIPTION" ? "PAGO" : "PENDENTE";
        let paymentIdFinal: string | null = null;

        const paymentDraftId =
            typeof body?.paymentDraftId === "string" && body.paymentDraftId.trim()
                ? body.paymentDraftId.trim()
                : null;

        const paymentIdFromBody =
            body?.paymentId !== undefined &&
                body?.paymentId !== null &&
                String(body.paymentId).trim()
                ? String(body.paymentId).trim()
                : null;

        const paymentTypeFromBody =
            typeof body?.paymentType === "string" && body.paymentType.trim()
                ? body.paymentType.trim()
                : null;

        if (paymentMode !== "SUBSCRIPTION") {
            paymentIdFinal = paymentIdFromBody;

            if (paymentDraftId) {
                const pr = await client.query(
                    `select status, payment_id
                       from payments
                      where draft_id = $1 and tenant_slug = $2
                      limit 1`,
                    [paymentDraftId, tenantSlug]
                );

                if (pr.rowCount) {
                    const row = pr.rows[0];
                    bookingPayStatus = mapPaymentRowToBookingStatus(row?.status);
                    if (!paymentIdFinal && row?.payment_id != null) {
                        paymentIdFinal = String(row.payment_id);
                    }
                }
            }
        }

        if (wantsBooking) {
            const r = await client.query(
                `select time
                   from bookings
                  where tenant_slug = $1
                    and staff_name = $2
                    and date_iso = $3
                    and payment_status in ('PENDENTE','PAGO')`,
                [tenantSlug, staffName, dateISO]
            );

            const requestedDuration = Math.max(
                15,
                Math.min(
                    240,
                    Math.floor(Number(body?.serviceDurationMinutes || intervalMinutes || 15))
                )
            );

            const requestedGap = Math.max(
                0,
                Math.min(120, Math.floor(Number(bufferMinutes || 0)))
            );

            const requestedStart = tMin;
            const requestedEnd = requestedStart + requestedDuration + requestedGap;

            for (const row of r.rows) {
                const existingTime = String(row?.time ?? "");
                const existingStart = toMinutes(existingTime);
                if (!Number.isFinite(existingStart)) continue;

                const existingDuration = Math.max(
                    15,
                    Math.min(240, Math.floor(Number(intervalMinutes || 15)))
                );

                const existingGap = Math.max(
                    0,
                    Math.min(120, Math.floor(Number(bufferMinutes || 0)))
                );

                const existingEnd = existingStart + existingDuration + existingGap;

                const overlaps =
                    requestedStart < existingEnd &&
                    requestedEnd > existingStart;

                if (overlaps) {
                    await client.query("ROLLBACK");
                    return NextResponse.json(
                        { ok: false, error: "SLOT_TAKEN" },
                        { status: 409 }
                    );
                }
            }

            const clash = await client.query(
                `select 1
                   from bookings
                  where tenant_slug = $1
                    and staff_name = $2
                    and date_iso = $3
                    and time = $4
                    and payment_status in ('PENDENTE','PAGO')
                  limit 1`,
                [tenantSlug, staffName, dateISO, time]
            );

            if (clash.rowCount) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { ok: false, error: "SLOT_TAKEN" },
                    { status: 409 }
                );
            }
        }

        let bookingRow: any = null;

        if (wantsBooking) {
            const bookingId = `bk_${randomUUID()}`;
            const stay = body?.stay ?? null;

            const ins = await client.query(
                `insert into bookings (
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
                    stay_type,
                    stay_check_in_iso,
                    stay_check_out_iso,
                    stay_nights,
                    stay_unit_id,
                    created_at,
                    updated_at
                ) values (
                    $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
                    $14,$15,$16,$17,$18,$19,$20
                )
                returning *`,
                [
                    bookingId,
                    tenantSlug,
                    staffName,
                    serviceName,
                    dateISO,
                    time,
                    customerName,
                    customerPhone,
                    cpfForSubscription || onlyDigits(customerCpfRaw) || null,
                    customerEmail,
                    bookingPayStatus,
                    paymentMode === "SUBSCRIPTION" ? null : paymentDraftId,
                    paymentMode === "SUBSCRIPTION" ? null : paymentIdFinal,
                    stay?.type ?? null,
                    stay?.checkInISO ?? null,
                    stay?.checkOutISO ?? null,
                    stay?.nights ?? null,
                    stay?.unitId ?? null,
                    now,
                    now,
                ]
            );

            bookingRow = ins.rows[0];
        }



        const saleResult = await createPendingSaleFromProducts({
            client,
            tenantSlug,
            customerName,
            customerPhone,
            paymentDraftId,
            paymentIdFinal,
            bookingPayStatus,
            paymentMode,
            paymentType: paymentTypeFromBody,
            products: rawProducts,
        });

        await client.query("COMMIT");

        if (paymentMode !== "SUBSCRIPTION" && bookingPayStatus === "PAGO" && paymentDraftId) {
            const { applyStockMovementsIfApproved } = await import("@/lib/stock");

            await applyStockMovementsIfApproved(
                tenantSlug,
                paymentDraftId,
                "approved"
            );
        }

        return NextResponse.json({
            ok: true,
            booking: bookingRow,
            sale: saleResult.sale,
            saleItems: saleResult.saleItems,
            calendar: { intervalMinutes, bufferMinutes },
            paymentMode,
            subscription:
                paymentMode === "SUBSCRIPTION"
                    ? { used: true, ...subUse }
                    : { used: false },
            meta: {
                hasBooking: !!bookingRow,
                hasProducts,
                buyProductsOnly,
            },
        });
    } catch (err: any) {
        if (client) {
            try {
                await client.query("ROLLBACK");
            } catch { }
        }

        const msg = err?.message || "BOOKING_CREATE_FAILED";

        if (String(msg).startsWith("PRODUCT_NOT_FOUND:")) {
            return NextResponse.json(
                { ok: false, error: "PRODUCT_NOT_FOUND", details: msg },
                { status: 404 }
            );
        }

        if (String(msg).startsWith("PRODUCT_INACTIVE:")) {
            return NextResponse.json(
                { ok: false, error: "PRODUCT_INACTIVE", details: msg },
                { status: 400 }
            );
        }

        if (String(msg).startsWith("INSUFFICIENT_STOCK:")) {
            return NextResponse.json(
                { ok: false, error: "INSUFFICIENT_STOCK", details: msg },
                { status: 400 }
            );
        }

        console.error("booking POST error:", msg);
        return NextResponse.json(
            {
                ok: false,
                error: msg,
            },
            { status: 500 }
        );
    } finally {
        if (client) client.release();
    }
}

/* -------------------- GET -------------------- */

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);

        const tenant = searchParams.get("tenant");
        const id = searchParams.get("id");

        const dateISO = searchParams.get("dateISO");
        const staffName = searchParams.get("staffName");

        if (id) {
            const one = await db.query(
                `select * from bookings where id = $1 ${tenant ? "and tenant_slug = $2" : ""
                } limit 1`,
                tenant ? [id, tenant] : [id]
            );

            if (!one.rowCount) {
                return NextResponse.json(
                    { ok: false, error: "BOOKING_NOT_FOUND" },
                    { status: 404 }
                );
            }

            return NextResponse.json({ ok: true, booking: one.rows[0] });
        }
        if (tenant && dateISO && staffName) {
            const r = await db.query(
                `
        select
            id,
            tenant_slug,
            staff_name,
            service_name,
            date_iso,
            time,
            payment_status
        from bookings
        where tenant_slug = $1
          and staff_name = $2
          and date_iso = $3
          and payment_status in ('PENDENTE','PAGO')

        union all

        select
            id,
            tenant_slug,
            staff_name,
            null as service_name,
            date_iso,
            time,
            'HOLD' as payment_status
        from booking_holds
        where tenant_slug = $1
          and staff_name = $2
          and date_iso = $3
          and status = 'active'
          and expires_at > now()

        order by time asc
        `,
                [tenant, staffName, dateISO]
            );

            return NextResponse.json({ ok: true, bookings: r.rows });
        }

        const res = tenant
            ? await db.query(
                `select * from bookings where tenant_slug = $1 order by created_at desc`,
                [tenant]
            )
            : await db.query(
                `select * from bookings order by created_at desc`
            );

        return NextResponse.json({ ok: true, bookings: res.rows });
    } catch (err: any) {
        console.error("booking GET error:", err?.message || err);
        return NextResponse.json(
            { ok: false, error: err?.message || "BOOKING_LIST_FAILED" },
            { status: 500 }
        );
    }
}