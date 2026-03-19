export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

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

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);

        const tenantSlug = (url.searchParams.get("tenant") || "").trim();
        const mode = (url.searchParams.get("mode") || "tenant").trim().toLowerCase();

        let scopeType: "tenant" | "admin" = "tenant";
        let scopeKey = tenantSlug;

        if (mode === "admin") {
            scopeType = "admin";
            scopeKey = "timeflow";
        } else if (!tenantSlug) {
            return NextResponse.json(
                { error: "tenant (slug) é obrigatório quando mode=tenant" },
                { status: 400 }
            );
        }

        await ensureConnectionsTable();

        const result = await db.query(
            `
            SELECT
                scope_type,
                scope_key,
                user_id,
                public_key,
                connected,
                expires_at,
                created_at,
                updated_at
            FROM timeflow_mp_connections
            WHERE scope_type = $1
              AND scope_key = $2
            LIMIT 1
            `,
            [scopeType, scopeKey]
        );

        const row = result.rows[0];

        if (!row) {
            return NextResponse.json({
                ok: true,
                connected: false,
                scopeType,
                scopeKey,
                userId: null,
                expiresAt: null,
                expired: null,
            });
        }

        const expiresAt = Number(row.expires_at ?? 0);
        const now = Date.now();

        return NextResponse.json({
            ok: true,
            connected: row.connected === true,
            scopeType: String(row.scope_type),
            scopeKey: String(row.scope_key),
            userId: row.user_id ? String(row.user_id) : null,
            publicKey: row.public_key ? String(row.public_key) : null,
            expiresAt,
            expired: Number.isFinite(expiresAt) ? expiresAt <= now : null,
            createdAt: Number(row.created_at ?? 0),
            updatedAt: Number(row.updated_at ?? 0),
        });
    } catch (e: any) {
        console.error("MP STATUS ERROR:", e);
        return NextResponse.json(
            { error: e?.message ?? "erro ao consultar status do Mercado Pago" },
            { status: 500 }
        );
    }
}