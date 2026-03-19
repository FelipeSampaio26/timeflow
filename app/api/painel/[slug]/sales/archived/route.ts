import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT id, slug, name
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

export async function GET(_req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const result = await db.query(
            `
            SELECT
                s.id,
                s.tenant_id AS "tenantId",
                s.order_number AS "orderNumber",
                s.customer_name AS "customerName",
                s.customer_phone AS "customerPhone",
                s.sale_status AS "saleStatus",
                s.pickup_status AS "pickupStatus",
                s.pickup_code AS "pickupCode",
                s.payment_method AS "paymentMethod",
                s.seller_name AS "sellerName",
                s.source,
                s.total_amount AS "totalAmount",
                s.picked_up_at AS "pickedUpAt",
                s.picked_up_by AS "pickedUpBy",
                s.archived,
                s.archived_at AS "archivedAt",
                s.created_at AS "createdAt",
                s.updated_at AS "updatedAt",
                si.product_id AS "productId",
                si.product_name AS "productName",
                si.product_image_url AS "productImageUrl",
                si.quantity,
                si.unit_price AS "unitPrice",
                si.total_price AS "totalPrice"
            FROM sales s
            LEFT JOIN sale_items si
                ON si.sale_id = s.id
               AND si.tenant_id = s.tenant_id
            WHERE s.tenant_id = $1
              AND COALESCE(s.archived, false) = true
            ORDER BY s.archived_at DESC NULLS LAST, s.created_at DESC
            `,
            [tenant.id]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            sales: result.rows,
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/sales/archived error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar vendas arquivadas.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}