import { NextResponse } from "next/server";
import { listWhatsappMessageLogsByTenant } from "@/lib/whatsappLogs";

type RouteContext = {
    params: Promise<{
        slug: string;
    }>;
};

export async function GET(_req: Request, context: RouteContext) {
    try {
        const { slug } = await context.params;
        const safeSlug = String(slug ?? "").trim();

        if (!safeSlug) {
            return NextResponse.json(
                { ok: false, error: "SLUG_REQUIRED" },
                { status: 400 }
            );
        }

        const logs = await listWhatsappMessageLogsByTenant(safeSlug);

        return NextResponse.json({
            ok: true,
            logs,
        });
    } catch (e: any) {
        console.error("WHATSAPP LOGS GET ERROR:", e);

        return NextResponse.json(
            {
                ok: false,
                error: e?.message ?? "SERVER_ERROR",
            },
            { status: 500 }
        );
    }
}