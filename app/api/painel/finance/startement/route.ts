import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRoleApi } from "@/lib/auth-guard";

type SaleStatus = "paid" | "pending" | "cancelled";
type PaymentMethod = "cash" | "pix" | "card" | "other";

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

export async function GET(req: NextRequest) {
    const auth = await requireRoleApi(["super_admin", "tenant_admin"]);
    if (!auth.ok) return auth.response;

    try {
        const tenantId = auth.user.tenantId;
        const { searchParams } = new URL(req.url);

        const search = normalizeText(searchParams.get("search"));
        const saleStatus = normalizeText(searchParams.get("saleStatus")) as
            | "all"
            | SaleStatus;
        const paymentMethod = normalizeText(searchParams.get("paymentMethod")) as
            | "all"
            | PaymentMethod;

        const where: string[] = [`tenant_id = $1`];
        const values: Array<string> = [tenantId];

        if (saleStatus && saleStatus !== "all") {
            values.push(saleStatus);
            where.push(`sale_status = $${values.length}`);
        }

        if (paymentMethod && paymentMethod !== "all") {
            values.push(paymentMethod);
            where.push(`payment_method = $${values.length}`);
        }

        if (search) {
            values.push(`%${search}%`);
            const idx = values.length;

            where.push(`
                (
                    order_number ILIKE $${idx}
                    OR customer_name ILIKE $${idx}
                    OR customer_phone ILIKE $${idx}
                    OR seller_name ILIKE $${idx}
                )
            `);
        }

        const whereSql = `WHERE ${where.join(" AND ")}`;

        const result = await db.query(
            `
            SELECT
                id,
                order_number AS "orderNumber",
                customer_name AS "customerName",
                customer_phone AS "customerPhone",
                sale_status AS "saleStatus",
                pickup_status AS "pickupStatus",
                payment_method AS "paymentMethod",
                seller_name AS "sellerName",
                source,
                total_amount AS "totalAmount",
                created_at AS "createdAt"
            FROM sales
            ${whereSql}
            ORDER BY created_at DESC
            `,
            values
        );

        const totals = result.rows.reduce(
            (acc, row) => {
                const total = Number(row.totalAmount ?? 0);

                acc.total += total;

                if (row.saleStatus === "paid") acc.paid += total;
                if (row.saleStatus === "pending") acc.pending += total;
                if (row.saleStatus === "cancelled") acc.cancelled += total;

                return acc;
            },
            {
                total: 0,
                paid: 0,
                pending: 0,
                cancelled: 0,
            }
        );

        return NextResponse.json({
            ok: true,
            statement: result.rows.map((row) => ({
                ...row,
                totalAmount: Number(row.totalAmount ?? 0),
            })),
            totals,
        });
    } catch (error: any) {
        console.error("GET /api/painel/finance/statement error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar extrato financeiro.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}