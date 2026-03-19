export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

export async function GET(req: Request) {
    const url = new URL(req.url);

    const tenantSlug = (url.searchParams.get("tenant") || "").trim();
    const mode = (url.searchParams.get("mode") || "tenant").trim().toLowerCase();

    const clientId = process.env.MP_CLIENT_ID;
    const redirectUri = process.env.MP_REDIRECT_URI;

    if (!clientId || !redirectUri) {
        return NextResponse.json(
            { error: "MP_CLIENT_ID ou MP_REDIRECT_URI não configurados no .env.local" },
            { status: 500 }
        );
    }

    let state = "";

    if (mode === "admin") {
        state = encodeURIComponent("admin:timeflow");
    } else {
        if (!tenantSlug) {
            return NextResponse.json(
                { error: "tenant (slug) é obrigatório quando a conexão for do cliente" },
                { status: 400 }
            );
        }

        state = encodeURIComponent(`tenant:${tenantSlug}`);
    }

    const authUrl =
        `https://auth.mercadopago.com.br/authorization` +
        `?client_id=${encodeURIComponent(clientId)}` +
        `&response_type=code` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&state=${state}`;

    return NextResponse.redirect(authUrl);
}