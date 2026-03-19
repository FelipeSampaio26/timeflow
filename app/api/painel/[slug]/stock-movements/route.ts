import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type MovementType = "sale" | "restock" | "adjustment";

type CreateStockMovementPayload = {
    productId?: string;
    movementType?: MovementType;
    quantity?: number;
    reason?: string;
};

type Context = {
    params: Promise<{ slug: string }>;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function parseNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
}

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT
            id,
            slug,
            name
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
                sm.id,
                sm.product_id AS "productId",
                p.name AS "productName",
                p.image_url AS "productImageUrl",
                sm.sale_id AS "saleId",
                s.order_number AS "orderNumber",
                sm.movement_type AS "movementType",
                sm.quantity,
                sm.previous_stock AS "previousStock",
                sm.new_stock AS "newStock",
                sm.reason,
                sm.created_at AS "createdAt"
            FROM stock_movements sm
            INNER JOIN products p
                ON p.id = sm.product_id
               AND p.tenant_id = sm.tenant_id
            LEFT JOIN sales s
                ON s.id = sm.sale_id
               AND s.tenant_id = sm.tenant_id
            WHERE sm.tenant_id = $1
            ORDER BY sm.created_at DESC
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
            movements: result.rows,
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/stock-movements error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar histórico de estoque.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest, context: Context) {
    const client = await db.connect();

    try {
        const { slug } = await context.params;
        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const body = (await req.json()) as CreateStockMovementPayload;

        const productId = normalizeText(body.productId);
        const movementType = normalizeText(body.movementType) as MovementType;
        const reason = normalizeText(body.reason);
        const quantity = parseNumber(body.quantity);

        const validTypes: MovementType[] = ["restock", "adjustment"];

        if (!productId) {
            return NextResponse.json(
                { error: "Selecione um produto." },
                { status: 400 }
            );
        }

        if (!validTypes.includes(movementType)) {
            return NextResponse.json(
                { error: "Tipo de movimento inválido." },
                { status: 400 }
            );
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return NextResponse.json(
                { error: "A quantidade deve ser maior que zero." },
                { status: 400 }
            );
        }

        if (!reason) {
            return NextResponse.json(
                { error: "Informe o motivo do movimento." },
                { status: 400 }
            );
        }

        await client.query("BEGIN");

        const productResult = await client.query(
            `
            SELECT
                id,
                tenant_id AS "tenantId",
                name,
                stock
            FROM products
            WHERE id = $1
              AND tenant_id = $2
            LIMIT 1
            `,
            [productId, tenant.id]
        );

        if (productResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return NextResponse.json(
                { error: "Produto não encontrado para este cliente." },
                { status: 404 }
            );
        }

        const product = productResult.rows[0];
        const previousStock = Number(product.stock);

        let newStock = previousStock;
        let movementQuantity = quantity;

        if (movementType === "restock") {
            newStock = previousStock + quantity;
        }

        if (movementType === "adjustment") {
            newStock = quantity;
            movementQuantity = Math.abs(newStock - previousStock);
        }

        if (newStock < 0) {
            await client.query("ROLLBACK");
            return NextResponse.json(
                { error: "O estoque final não pode ficar negativo." },
                { status: 400 }
            );
        }

        await client.query(
            `
            UPDATE products
            SET
                stock = $1,
                updated_at = NOW()
            WHERE id = $2
              AND tenant_id = $3
            `,
            [newStock, productId, tenant.id]
        );

        const movementId = randomUUID();

        await client.query(
            `
            INSERT INTO stock_movements (
                id,
                tenant_id,
                product_id,
                sale_id,
                movement_type,
                quantity,
                previous_stock,
                new_stock,
                reason,
                created_at
            )
            VALUES ($1,$2,$3,NULL,$4,$5,$6,$7,$8,NOW())
            `,
            [
                movementId,
                tenant.id,
                productId,
                movementType,
                movementQuantity,
                previousStock,
                newStock,
                reason,
            ]
        );

        await client.query("COMMIT");

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            movement: {
                id: movementId,
                productId,
                productName: product.name,
                movementType,
                quantity: movementQuantity,
                previousStock,
                newStock,
                reason,
                createdAt: new Date().toISOString(),
            },
        });
    } catch (error: any) {
        await client.query("ROLLBACK");
        console.error("POST /api/painel/[slug]/stock-movements error:", error);
        return NextResponse.json(
            {
                error: "Erro ao registrar movimento de estoque.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}