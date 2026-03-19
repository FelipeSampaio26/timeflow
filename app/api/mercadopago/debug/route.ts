export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

async function ensureWebhookLogsTable() {
    await db.query(`
        CREATE TABLE IF NOT EXISTS timeflow_mp_webhook_logs (
            id TEXT PRIMARY KEY,
            topic TEXT,
            action TEXT,
            resource_id TEXT,
            event_type TEXT,
            payload_json JSONB,
            created_at BIGINT NOT NULL
        )
    `);
}

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const limitRaw = Number(url.searchParams.get("limit") || 30);
        const limit =
            Number.isFinite(limitRaw) && limitRaw > 0
                ? Math.min(200, Math.floor(limitRaw))
                : 30;

        await ensureWebhookLogsTable();

        const result = await db.query(
            `
            SELECT
                id,
                topic,
                action,
                resource_id,
                event_type,
                payload_json,
                created_at
            FROM timeflow_mp_webhook_logs
            ORDER BY created_at DESC
            LIMIT $1
            `,
            [limit]
        );

        return NextResponse.json({
            ok: true,
            total: result.rows.length,
            logs: result.rows.map((row: any) => ({
                id: String(row.id),
                topic: row.topic ? String(row.topic) : "",
                action: row.action ? String(row.action) : "",
                resourceId: row.resource_id ? String(row.resource_id) : "",
                eventType: row.event_type ? String(row.event_type) : "",
                payload: row.payload_json ?? null,
                createdAt: Number(row.created_at ?? 0),
                createdAtLabel: Number(row.created_at)
                    ? new Date(Number(row.created_at)).toLocaleString("pt-BR")
                    : "—",
            })),
        });
    } catch (e: any) {
        console.error("MP DEBUG GET ERROR:", e);
        return NextResponse.json(
            { ok: false, error: e?.message ?? "DEBUG_GET_ERROR" },
            { status: 500 }
        );
    }
}