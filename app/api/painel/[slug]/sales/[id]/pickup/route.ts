import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string; id: string }>;
};

type PickupPayload = {
    pickupCode?: string;
    pickedUpBy?: string;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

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

export async function PUT(req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;
        const body = (await req.json()) as PickupPayload;

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const pickupCode = normalizeText(body.pickupCode);
        const pickedUpBy = normalizeText(body.pickedUpBy) || "Administrador";

        if (!pickupCode) {
            return NextResponse.json(
                { error: "Digite o código de retirada." },
                { status: 400 }
            );
        }

        const saleResult = await db.query(
            `
            SELECT
                id,
                tenant_id AS "tenantId",
                order_number AS "orderNumber",
                sale_status AS "saleStatus",
                pickup_status AS "pickupStatus",
                pickup_code AS "pickupCode",
                picked_up_at AS "pickedUpAt",
                picked_up_by AS "pickedUpBy"
            FROM sales
            WHERE id = $1
              AND tenant_id = $2
            LIMIT 1
            `,
            [id, tenant.id]
        );

        if (saleResult.rows.length === 0) {
            return NextResponse.json(
                { error: "Venda não encontrada para este cliente." },
                { status: 404 }
            );
        }

        const sale = saleResult.rows[0];

        if (sale.saleStatus !== "paid") {
            return NextResponse.json(
                { error: "Somente vendas pagas podem ser retiradas." },
                { status: 400 }
            );
        }

        if (sale.pickupStatus === "delivered") {
            return NextResponse.json(
                { error: "Essa retirada já foi confirmada." },
                { status: 409 }
            );
        }

        if (pickupCode !== sale.pickupCode) {
            return NextResponse.json(
                { error: "Código incorreto. Confirme com o cliente final." },
                { status: 400 }
            );
        }

        const result = await db.query(
            `
            UPDATE sales
            SET
                pickup_status = 'delivered',
                picked_up_at = NOW(),
                picked_up_by = $1,
                updated_at = NOW()
            WHERE id = $2
              AND tenant_id = $3
            RETURNING
                id,
                tenant_id AS "tenantId",
                order_number AS "orderNumber",
                customer_name AS "customerName",
                customer_phone AS "customerPhone",
                sale_status AS "saleStatus",
                pickup_status AS "pickupStatus",
                pickup_code AS "pickupCode",
                payment_method AS "paymentMethod",
                seller_name AS "sellerName",
                source,
                total_amount AS "totalAmount",
                picked_up_at AS "pickedUpAt",
                picked_up_by AS "pickedUpBy",
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            `,
            [pickedUpBy, id, tenant.id]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            sale: result.rows[0],
        });
    } catch (error: any) {
        console.error("PUT /api/painel/[slug]/sales/[id]/pickup error:", error);
        return NextResponse.json(
            {
                error: "Erro ao confirmar retirada.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}