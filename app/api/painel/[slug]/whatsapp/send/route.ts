import { NextRequest, NextResponse } from "next/server";
import { sendWhatsappMessage } from "@/lib/sendWhatsappMessage";

type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

export async function POST(req: NextRequest, context: RouteContext) {
    try {
        const { slug } = await context.params;
        const safeSlug = String(slug ?? "").trim();

        if (!safeSlug) {
            return NextResponse.json(
                { ok: false, error: "SLUG_REQUIRED" },
                { status: 400 }
            );
        }

        const body = await req.json().catch(() => null);

        const result = await sendWhatsappMessage({
            slug: safeSlug,
            phone: String(body?.phone ?? "").trim(),
            message: String(body?.message ?? "").trim(),
            type: body?.type === "automatic" ? "automatic" : "manual",
        });

        if (!result.ok) {
            return NextResponse.json(result, { status: 403 });
        }

        return NextResponse.json({
            ok: true,
            message: "Mensagem enviada com sucesso.",
            usage: result.usage,
        });
    } catch (e: any) {
        console.error("PAINEL WHATSAPP SEND ERROR:", e);

        return NextResponse.json(
            {
                ok: false,
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}