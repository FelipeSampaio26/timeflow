import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getWhatsappSettings } from "@/lib/whatsappLimits";

export async function POST(
    req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;
        const body = await req.json();

        const is_enabled = Boolean(body?.is_enabled);
        const monthly_limit = Number(body?.monthly_limit ?? 500);

        if (!Number.isFinite(monthly_limit) || monthly_limit < 0) {
            return NextResponse.json(
                { ok: false, error: "Limite mensal inválido." },
                { status: 400 }
            );
        }

        await getWhatsappSettings(slug);

        const updated = await db.query(
            `UPDATE whatsapp_settings
             SET is_enabled = $1,
                 monthly_limit = $2,
                 updated_at = NOW()
             WHERE slug = $3
             RETURNING *`,
            [is_enabled, monthly_limit, slug]
        );

        return NextResponse.json({
            ok: true,
            data: updated.rows[0],
        });
    } catch (err: any) {
        console.error("ERRO WHATSAPP SETTINGS:", err);

        return NextResponse.json(
            { ok: false, error: err.message || "Erro interno." },
            { status: 500 }
        );
    }
}