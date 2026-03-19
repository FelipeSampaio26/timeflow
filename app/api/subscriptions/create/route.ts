export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getTenantToken } from "@/app/api/mercadopago/_tenantTokens";
import { db } from "@/lib/db";

function now() {
    return Date.now();
}

function safeBaseUrl() {
    const raw = String(process.env.APP_BASE_URL ?? "").trim();
    const base = raw.length ? raw : "http://localhost:3000";
    return base.endsWith("/") ? base.slice(0, -1) : base;
}

function onlyDigits(v: any) {
    return String(v ?? "").replace(/\D+/g, "");
}

function uid() {
    return `sub_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

function safeStr(v: any) {
    return String(v ?? "").trim();
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));

        const tenantSlug = safeStr(body?.tenantSlug);
        const cpf = onlyDigits(body?.cpf);
        const email = safeStr(body?.email).toLowerCase();

        const planId = safeStr(body?.planId);
        const planName = safeStr(body?.planName);
        const amount = Number(body?.amount);
        const bookingsPerMonth = Number(body?.bookingsPerMonth);

        if (!tenantSlug) {
            return NextResponse.json({ error: "tenantSlug obrigatório" }, { status: 400 });
        }

        if (!cpf || cpf.length < 11) {
            return NextResponse.json({ error: "CPF inválido" }, { status: 400 });
        }

        if (!email || !email.includes("@")) {
            return NextResponse.json({ error: "E-mail obrigatório para assinatura" }, { status: 400 });
        }

        if (!planId || !planName) {
            return NextResponse.json({ error: "Plano inválido" }, { status: 400 });
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            return NextResponse.json({ error: "Preço inválido" }, { status: 400 });
        }

        if (!Number.isFinite(bookingsPerMonth) || bookingsPerMonth <= 0) {
            return NextResponse.json({ error: "bookingsPerMonth inválido" }, { status: 400 });
        }

        const tok = getTenantToken(tenantSlug);

        if (!tok?.access_token) {
            return NextResponse.json(
                { error: "Cliente não conectou Mercado Pago.", code: "MP_NOT_CONNECTED" },
                { status: 400 }
            );
        }

        if (tok.expires_at && Date.now() > tok.expires_at) {
            return NextResponse.json(
                { error: "Token MP expirado. Reconecte no painel.", code: "MP_TOKEN_EXPIRED" },
                { status: 400 }
            );
        }

        const baseUrl = safeBaseUrl();
        const externalReference = `timeflow:sub:${tenantSlug}:${cpf}:${planId}`;
        const backUrl = `${baseUrl}/t/${tenantSlug}/booking`;

        const mpPayload = {
            reason: `TimeFlow - ${planName}`,
            external_reference: externalReference,
            payer_email: email,
            back_url: backUrl,
            auto_recurring: {
                frequency: 1,
                frequency_type: "months",
                transaction_amount: amount,
                currency_id: "BRL",
            },
            status: "pending",
        };

        const resp = await fetch("https://api.mercadopago.com/preapproval", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${tok.access_token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(mpPayload),
        });

        const data = await resp.json().catch(() => ({}));

        if (!resp.ok) {
            console.error("MP subscription create error:", {
                status: resp.status,
                statusText: resp.statusText,
                response: data,
                payload: mpPayload,
            });

            return NextResponse.json(
                {
                    error:
                        data?.message ||
                        data?.error_description ||
                        data?.cause?.[0]?.description ||
                        "Falha ao criar assinatura no MP",
                    details: data,
                },
                { status: 500 }
            );
        }

        const preapprovalId = safeStr(data?.id);
        const initPoint = safeStr(data?.init_point);
        const mpStatus = safeStr(data?.status) || "pending";

        const id = uid();
        const t = now();

        await db.query(
            `
      insert into subscriptions (
        id,
        tenant_slug,
        cpf,
        plan_id,
        plan_name,
        bookings_per_month,
        status,
        mp_preapproval_id,
        created_at,
        updated_at
      )
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      on conflict (tenant_slug, cpf)
      do update set
        plan_id = excluded.plan_id,
        plan_name = excluded.plan_name,
        bookings_per_month = excluded.bookings_per_month,
        status = excluded.status,
        mp_preapproval_id = excluded.mp_preapproval_id,
        updated_at = excluded.updated_at
      `,
            [
                id,
                tenantSlug,
                cpf,
                planId,
                planName,
                bookingsPerMonth,
                mpStatus,
                preapprovalId || null,
                t,
                t,
            ]
        );

        return NextResponse.json({
            ok: true,
            tenantSlug,
            cpf,
            email,
            planId,
            mp_preapproval_id: preapprovalId,
            init_point: initPoint,
            status: mpStatus,
        });
    } catch (e: any) {
        console.error("subscriptions/create error:", e);
        return NextResponse.json(
            { error: e?.message ?? "SERVER_ERROR" },
            { status: 500 }
        );
    }
}