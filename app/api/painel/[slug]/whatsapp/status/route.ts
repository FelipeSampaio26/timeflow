import { NextResponse } from "next/server";
import { getWhatsappSettings, resetIfNeeded } from "@/lib/whatsappLimits";

export async function GET(
    req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;

        let settings = await getWhatsappSettings(slug);
        settings = await resetIfNeeded(settings);

        return NextResponse.json({
            ok: true,
            data: {
                enabled: settings.is_enabled,
                messagesSent: settings.messages_sent,
                monthlyLimit: settings.monthly_limit,
                periodEnd: settings.current_period_end,
            },
        });
    } catch (err: any) {
        console.error("ERRO WHATSAPP STATUS:", err);

        return NextResponse.json(
            { ok: false, error: err.message },
            { status: 500 }
        );
    }
}