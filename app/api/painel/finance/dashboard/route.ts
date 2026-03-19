import { NextResponse } from "next/server";
import { db } from "@/lib/db";

type PaymentMethod = "cash" | "pix" | "card" | "other";

const TEST_TENANT_ID = "cmlvmzq9f0000vo548nexs76k";

function toNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export async function GET() {
    try {
        const tenantId = TEST_TENANT_ID;

        const summaryResult = await db.query(
            `
            SELECT
                COALESCE(SUM(CASE WHEN sale_status = 'paid' THEN total_amount ELSE 0 END), 0) AS total_paid,
                COUNT(*)::int AS total_sales
            FROM sales
            WHERE tenant_id = $1
            `,
            [tenantId]
        );

        const summary = summaryResult.rows[0] ?? {};

        return NextResponse.json({
            ok: true,
            debug: {
                tenantId
            },
            summary: {
                totalPaid: toNumber(summary.total_paid),
                totalSales: toNumber(summary.total_sales)
            }
        });

    } catch (error: any) {
        console.error("dashboard error:", error);

        return NextResponse.json(
            {
                error: "Erro ao carregar dashboard",
                details: error.message
            },
            { status: 500 }
        );
    }
}