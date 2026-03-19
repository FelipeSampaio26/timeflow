import { NextResponse } from "next/server";

type PlanId = "standard" | "gold" | "black";

function getBaseUrl(req: Request) {
    // ✅ Preferir uma URL fixa (melhor que headers em dev)
    const envUrl =
        process.env.APP_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.NEXTAUTH_URL;

    if (envUrl) return String(envUrl).replace(/\/$/, "");

    // fallback: tenta pelo request
    const h = new Headers(req.headers);
    const proto = h.get("x-forwarded-proto") ?? "http";
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    return `${proto}://${host}`;
}

// 🔁 Por enquanto mock.
function getPlanForTenant(_tenant: string): PlanId {
    return "gold";
}

function getPlanPrice(plan: PlanId) {
    if (plan === "standard") return 49.9;
    if (plan === "gold") return 79.9;
    return 129.9;
}

function getPlanLabel(plan: PlanId) {
    if (plan === "standard") return "TimeFlow Standard";
    if (plan === "gold") return "TimeFlow Gold";
    return "TimeFlow Black Edition";
}

export async function POST(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        if (!tenant) {
            return NextResponse.json({ ok: false, error: "Tenant não informado." }, { status: 400 });
        }

        const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
        if (!accessToken) {
            return NextResponse.json(
                { ok: false, error: "MERCADOPAGO_ACCESS_TOKEN não configurado no .env.local" },
                { status: 500 }
            );
        }

        const plan = getPlanForTenant(tenant);
        const unit_price = getPlanPrice(plan);
        const title = getPlanLabel(plan);

        const baseUrl = getBaseUrl(req);
        const isLocal = /localhost|127\.0\.0\.1/i.test(baseUrl);

        const successUrl = `${baseUrl}/painel/minha-assinatura?tenant=${encodeURIComponent(tenant)}&pay=success`;
        const pendingUrl = `${baseUrl}/painel/minha-assinatura?tenant=${encodeURIComponent(tenant)}&pay=pending`;
        const failureUrl = `${baseUrl}/painel/minha-assinatura?tenant=${encodeURIComponent(tenant)}&pay=failure`;

        const external_reference = `sub_${tenant}_${plan}_${Date.now()}`;

        const preferencePayload: any = {
            items: [
                {
                    title,
                    quantity: 1,
                    currency_id: "BRL",
                    unit_price,
                },
            ],
            external_reference,
            back_urls: {
                success: successUrl,
                pending: pendingUrl,
                failure: failureUrl,
            },
            metadata: {
                tenant,
                plan,
                kind: "timeflow_subscription_manual",
            },
        };

        // ✅ Só usar auto_return fora do localhost (pra não tomar esse erro no dev)
        if (!isLocal) {
            preferencePayload.auto_return = "approved";
        }

        const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(preferencePayload),
        });

        const mpData = await mpRes.json().catch(() => ({} as any));

        if (!mpRes.ok) {
            return NextResponse.json(
                {
                    ok: false,
                    error: mpData?.message || mpData?.error || "Falha ao criar preferência no Mercado Pago.",
                    details: mpData,
                    sent: {
                        baseUrl,
                        back_urls: preferencePayload.back_urls,
                        used_auto_return: preferencePayload.auto_return ?? null,
                    },
                },
                { status: 500 }
            );
        }

        const redirectUrl = String(mpData?.init_point || "");
        if (!redirectUrl) {
            return NextResponse.json({ ok: false, error: "Mercado Pago não retornou init_point." }, { status: 500 });
        }

        return NextResponse.json({ ok: true, redirectUrl, plan, amount: unit_price });
    } catch (e: any) {
        return NextResponse.json(
            { ok: false, error: e?.message ?? "Erro inesperado ao iniciar pagamento." },
            { status: 500 }
        );
    }
}