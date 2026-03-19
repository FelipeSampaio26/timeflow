import { NextResponse } from "next/server";

type PlanId = "standard" | "gold" | "black";

function getBaseUrl(req: Request) {
  const envUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL;

  if (envUrl) return String(envUrl).replace(/\/$/, "");

  const h = new Headers(req.headers);
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

// 🔁 Por enquanto mock (depois você lê do Neon pelo tenant)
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
    const amount = getPlanPrice(plan);
    const reason = getPlanLabel(plan);

    const baseUrl = getBaseUrl(req);

    // Para plano de assinatura, o payload usa "back_url" (singular) em vários exemplos de implementação.  [oai_citation:1‡Stack Overflow](https://stackoverflow.com/questions/79542378/mercadopago-subscriptions-checkout-init-point-specify-external-reference)
    // Aqui a gente já volta pra sua tela com pay=... (mensagem pro usuário)
    const backUrl = `${baseUrl}/painel/minha-assinatura?tenant=${encodeURIComponent(tenant)}&pay=return`;

    // Endpoint de plano de assinatura (preapproval_plan).  [oai_citation:2‡Stack Overflow](https://stackoverflow.com/questions/79542378/mercadopago-subscriptions-checkout-init-point-specify-external-reference)
    const payload = {
      reason,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: amount,
        currency_id: "BRL",
      },
      back_url: backUrl,
      // Você pode adicionar aqui se quiser limitar métodos etc no futuro
    };

    const mpRes = await fetch("https://api.mercadopago.com/preapproval_plan", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const mpData = await mpRes.json().catch(() => ({} as any));

    if (!mpRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: mpData?.message || mpData?.error || "Falha ao criar plano recorrente no Mercado Pago.",
          details: mpData,
        },
        { status: 500 }
      );
    }

    // O retorno costuma vir com init_point do checkout de subscriptions.  [oai_citation:3‡Stack Overflow](https://stackoverflow.com/questions/79542378/mercadopago-subscriptions-checkout-init-point-specify-external-reference)
    const redirectUrl = String(mpData?.init_point || "");
    const mpPlanId = String(mpData?.id || "");

    if (!redirectUrl) {
      return NextResponse.json(
        { ok: false, error: "Mercado Pago não retornou init_point para a assinatura." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, redirectUrl, plan, amount, mpPlanId });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Erro inesperado ao iniciar assinatura recorrente." },
      { status: 500 }
    );
  }
}