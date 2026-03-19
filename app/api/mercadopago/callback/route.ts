export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

type ConnectionScope = {
    scopeType: "tenant" | "admin";
    scopeKey: string;
};

function asForm(data: Record<string, string>) {
    const p = new URLSearchParams();
    Object.entries(data).forEach(([k, v]) => p.set(k, v));
    return p.toString();
}

function parseState(rawState: string): ConnectionScope | null {
    const decoded = decodeURIComponent(rawState || "").trim();

    if (!decoded) return null;

    if (decoded === "admin:timeflow") {
        return {
            scopeType: "admin",
            scopeKey: "timeflow",
        };
    }

    if (decoded.startsWith("tenant:")) {
        const tenantSlug = decoded.slice("tenant:".length).trim();
        if (!tenantSlug) return null;

        return {
            scopeType: "tenant",
            scopeKey: tenantSlug,
        };
    }

    // compatibilidade com fluxo antigo
    return {
        scopeType: "tenant",
        scopeKey: decoded,
    };
}

async function ensureConnectionsTable() {
    await db.query(`
        CREATE TABLE IF NOT EXISTS timeflow_mp_connections (
            id TEXT PRIMARY KEY,
            scope_type TEXT NOT NULL,
            scope_key TEXT NOT NULL,
            access_token TEXT NOT NULL,
            refresh_token TEXT NOT NULL,
            expires_at BIGINT NOT NULL,
            user_id TEXT,
            public_key TEXT,
            connected BOOLEAN NOT NULL DEFAULT true,
            created_at BIGINT NOT NULL,
            updated_at BIGINT NOT NULL,
            UNIQUE(scope_type, scope_key)
        )
    `);
}

async function upsertConnection(params: {
    scopeType: "tenant" | "admin";
    scopeKey: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    userId: string | null;
}) {
    const now = Date.now();
    const id = `${params.scopeType}:${params.scopeKey}`;

    await db.query(
        `
        INSERT INTO timeflow_mp_connections (
            id,
            scope_type,
            scope_key,
            access_token,
            refresh_token,
            expires_at,
            user_id,
            connected,
            created_at,
            updated_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,true,$8,$9)
        ON CONFLICT (scope_type, scope_key)
        DO UPDATE SET
            access_token = EXCLUDED.access_token,
            refresh_token = EXCLUDED.refresh_token,
            expires_at = EXCLUDED.expires_at,
            user_id = EXCLUDED.user_id,
            connected = true,
            updated_at = EXCLUDED.updated_at
        `,
        [
            id,
            params.scopeType,
            params.scopeKey,
            params.accessToken,
            params.refreshToken,
            params.expiresAt,
            params.userId,
            now,
            now,
        ]
    );
}

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);

        const code = url.searchParams.get("code") || "";
        const state = url.searchParams.get("state") || "";

        const scope = parseState(state);

        if (!code) {
            return NextResponse.json({ error: "não veio code no callback" }, { status: 400 });
        }

        if (!scope) {
            return NextResponse.json({ error: "state inválido no callback" }, { status: 400 });
        }

        const clientId = process.env.MP_CLIENT_ID;
        const clientSecret = process.env.MP_CLIENT_SECRET;
        const redirectUri = process.env.MP_REDIRECT_URI;

        if (!clientId || !clientSecret || !redirectUri) {
            return NextResponse.json(
                {
                    error: "MP_CLIENT_ID / MP_CLIENT_SECRET / MP_REDIRECT_URI não configurados no .env.local",
                },
                { status: 500 }
            );
        }

        const resp = await fetch("https://api.mercadopago.com/oauth/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: asForm({
                grant_type: "authorization_code",
                client_id: clientId,
                client_secret: clientSecret,
                code,
                redirect_uri: redirectUri,
            }),
        });

        const data = await resp.json().catch(() => null);

        if (!resp.ok) {
            return NextResponse.json(
                { error: "falha ao trocar code por token", details: data },
                { status: 500 }
            );
        }

        const accessToken = String(data?.access_token ?? "");
        const refreshToken = String(data?.refresh_token ?? "");
        const expiresIn = Number(data?.expires_in ?? 0);
        const userId = data?.user_id == null ? null : String(data.user_id);

        if (!accessToken || !refreshToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
            return NextResponse.json(
                { error: "resposta inválida do Mercado Pago", details: data },
                { status: 500 }
            );
        }

        const expiresAt = Date.now() + expiresIn * 1000;

        await ensureConnectionsTable();
        await upsertConnection({
            scopeType: scope.scopeType,
            scopeKey: scope.scopeKey,
            accessToken,
            refreshToken,
            expiresAt,
            userId,
        });

        return NextResponse.json({
            ok: true,
            saved: true,
            scopeType: scope.scopeType,
            scopeKey: scope.scopeKey,
            access_token_preview: accessToken.slice(0, 10) + "...",
            refresh_token_preview: refreshToken.slice(0, 10) + "...",
            user_id: userId,
            expires_in: expiresIn,
        });
    } catch (e: any) {
        console.error("MP CALLBACK ERROR:", e);
        return NextResponse.json(
            { error: e?.message ?? "falha no callback do Mercado Pago" },
            { status: 500 }
        );
    }
}