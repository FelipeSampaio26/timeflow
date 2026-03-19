export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { getTenantToken } from "../../mercadopago/_tenantTokens";
import { db } from "@/lib/db";

function safeBaseUrl() {
    const raw = String(process.env.APP_BASE_URL ?? "").trim();
    const base = raw.length ? raw : "http://localhost:3000";
    return base.endsWith("/") ? base.slice(0, -1) : base;
}

function normalizeEmail(v: any) {
    return String(v ?? "").trim().toLowerCase();
}

async function upsertPaymentRow(args: {
    draftId: string;
    tenantSlug: string;
    status: string;
    paymentId?: string | number | null;
    amount?: number | null;
}) {
    const now = Date.now();

    await db.query(
        `insert into payments (
            draft_id,
            tenant_slug,
            status,
            payment_id,
            amount,
            created_at,
            updated_at
        )
        values ($1,$2,$3,$4,$5,$6,$7)
        on conflict (draft_id)
        do update set
            status = excluded.status,
            payment_id = coalesce(excluded.payment_id, payments.payment_id),
            amount = coalesce(excluded.amount, payments.amount),
            updated_at = excluded.updated_at`,
        [
            args.draftId,
            args.tenantSlug,
            args.status,
            args.paymentId != null ? String(args.paymentId) : null,
            args.amount ?? null,
            now,
            now,
        ]
    );
}

async function bindDraftIdToSale(args: {
    saleId?: string | null;
    tenantSlug: string;
    draftId: string;
    paymentMethod: "pix" | "card";
    mpStatus: string;
    paymentId?: string | number | null;
    paymentLink?: string | null;
}) {
    if (!args.saleId) return;

    const tenantRes = await db.query(
        `select id
         from "Tenant"
         where slug = $1
         limit 1`,
        [args.tenantSlug]
    );

    const tenantId = tenantRes.rows?.[0]?.id;
    if (!tenantId) return;

    await db.query(
        `update sales
         set
            payment_draft_id = $1,
            payment_id = coalesce($2, payment_id),
            payment_method = $3,
            mp_status = $4,
            payment_link = coalesce($5, payment_link),
            updated_at = NOW()
         where id = $6
           and tenant_id = $7`,
        [
            args.draftId,
            args.paymentId != null ? String(args.paymentId) : null,
            args.paymentMethod,
            args.mpStatus,
            args.paymentLink ?? null,
            args.saleId,
            tenantId,
        ]
    );
}

export async function POST(req: Request) {
    try {
        const body = await req.json();

        const tenantSlug = String(body?.tenantSlug ?? "").trim();
        const method = body?.method as "pix" | "card" | undefined;
        const amount = Number(body?.amount);
        const descriptionRaw =
            (body?.description as string | undefined) ?? "Pagamento TimeFlow";
        const draftId = String(body?.draftId ?? "").trim();
        const saleId = String(body?.saleId ?? "").trim() || null;
        const customerEmail = normalizeEmail(body?.customerEmail);

        if (!tenantSlug) {
            return NextResponse.json(
                { error: "tenantSlug obrigatório" },
                { status: 400 }
            );
        }

        if (!draftId) {
            return NextResponse.json(
                { error: "draftId obrigatório" },
                { status: 400 }
            );
        }

        if (!method || !Number.isFinite(amount) || amount <= 0) {
            return NextResponse.json(
                { error: "method e amount são obrigatórios (amount > 0)" },
                { status: 400 }
            );
        }

        if (!customerEmail || !customerEmail.includes("@")) {
            return NextResponse.json(
                { error: "customerEmail obrigatório" },
                { status: 400 }
            );
        }

        const tok = getTenantToken(tenantSlug);

        if (!tok?.access_token) {
            return NextResponse.json(
                {
                    error: "Cliente não conectou o Mercado Pago ainda.",
                    code: "MP_NOT_CONNECTED",
                },
                { status: 400 }
            );
        }

        if (tok.expires_at && Date.now() > tok.expires_at) {
            return NextResponse.json(
                {
                    error: "Conexão do Mercado Pago expirou. Reconecte no painel.",
                    code: "MP_TOKEN_EXPIRED",
                },
                { status: 400 }
            );
        }

        const client = new MercadoPagoConfig({
            accessToken: tok.access_token,
        });

        const baseUrl = safeBaseUrl();
        const notificationUrl = `${baseUrl}/api/payments/webhook`;

        const timeflowRef = `timeflow:${tenantSlug}:${draftId}`;
        const description = descriptionRaw.startsWith("TimeFlow -")
            ? descriptionRaw
            : `TimeFlow - ${descriptionRaw}`;

        await upsertPaymentRow({
            draftId,
            tenantSlug,
            status: "created",
            amount,
        });

        if (method === "pix") {
            const paymentClient = new Payment(client);

            const paymentResp = await paymentClient.create({
                body: {
                    transaction_amount: amount,
                    description,
                    payment_method_id: "pix",
                    external_reference: timeflowRef,
                    notification_url: notificationUrl,
                    payer: {
                        email: customerEmail,
                        first_name: "Cliente",
                        last_name: "TimeFlow",
                    },
                },
            });

            const tx = (paymentResp as any)?.point_of_interaction?.transaction_data;
            const mpStatus = String(
                (paymentResp as any)?.status ?? "pending"
            ).toLowerCase();

            const status = mpStatus === "approved" ? "approved" : "pending";
            const paymentId = (paymentResp as any)?.id ?? null;

            await upsertPaymentRow({
                draftId,
                tenantSlug,
                status,
                paymentId,
                amount,
            });

            await bindDraftIdToSale({
                saleId,
                tenantSlug,
                draftId,
                paymentMethod: "pix",
                mpStatus,
                paymentId,
                paymentLink: null,
            });

            return NextResponse.json({
                ok: true,
                type: "pix",
                tenantSlug,
                saleId,
                draftId,
                external_reference: timeflowRef,
                qr_code: tx?.qr_code ?? "",
                qr_code_base64: tx?.qr_code_base64 ?? "",
                payment_id: paymentId,
                status: mpStatus,
            });
        }

        const successUrl = `${baseUrl}/payment/success`;
        const failureUrl = `${baseUrl}/payment/failure`;
        const pendingUrl = `${baseUrl}/payment/pending`;

        const prefClient = new Preference(client);

        const prefResp = await prefClient.create({
            body: {
                items: [
                    {
                        id: saleId || "timeflow_checkout",
                        title: description,
                        quantity: 1,
                        unit_price: amount,
                    },
                ],
                external_reference: timeflowRef,
                notification_url: notificationUrl,
                payer: {
                    email: customerEmail,
                    name: "Cliente",
                    surname: "TimeFlow",
                },
                back_urls: {
                    success: successUrl,
                    failure: failureUrl,
                    pending: pendingUrl,
                },
                auto_return: "approved",
                binary_mode: true,
            },
        });

        const initPoint = (prefResp as any)?.init_point;
        const preferenceId = (prefResp as any)?.id ?? null;

        if (!initPoint) {
            return NextResponse.json(
                { error: "Preference criada, mas não retornou init_point." },
                { status: 500 }
            );
        }

        await upsertPaymentRow({
            draftId,
            tenantSlug,
            status: "pending",
            amount,
        });

        await bindDraftIdToSale({
            saleId,
            tenantSlug,
            draftId,
            paymentMethod: "card",
            mpStatus: "pending",
            paymentId: preferenceId,
            paymentLink: initPoint,
        });

        return NextResponse.json({
            ok: true,
            type: "card",
            tenantSlug,
            saleId,
            draftId,
            external_reference: timeflowRef,
            init_point: initPoint,
            preference_id: preferenceId,
        });
    } catch (err: any) {
        console.error("MP create error:", err?.message || err);

        return NextResponse.json(
            { error: err?.message || "Falha ao criar pagamento" },
            { status: 500 }
        );
    }
}