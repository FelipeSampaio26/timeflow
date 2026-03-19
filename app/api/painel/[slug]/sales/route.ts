import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";
type PaymentMethod = "cash" | "pix" | "card" | "other";
type SaleSource = "online" | "presential";

type CreateSalePayload = {
    productId?: string;
    quantity?: number;
    paymentMethod?: PaymentMethod;
    sellerName?: string;
    customerName?: string;
    customerPhone?: string;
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

function buildOrderNumber(lastOrderNumber?: string | null) {
    const current = Number(String(lastOrderNumber ?? "").replace(/\D/g, ""));
    const next = Number.isFinite(current) && current > 0 ? current + 1 : 1001;
    return `#${next}`;
}

function generatePickupCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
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

        const salesResult = await db.query(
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
      AND COALESCE(s.archived, false) = false
    ORDER BY s.created_at DESC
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
            sales: salesResult.rows,
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/sales error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar vendas.",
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

        const body = (await req.json()) as CreateSalePayload;

        const productId = normalizeText(body.productId);
        const sellerName = normalizeText(body.sellerName);
        const customerName = normalizeText(body.customerName) || "Venda presencial";
        const customerPhone = normalizeText(body.customerPhone) || "Não informado";
        const paymentMethod = normalizeText(body.paymentMethod) as PaymentMethod;
        const quantity = parseNumber(body.quantity);

        const validPaymentMethods: PaymentMethod[] = ["cash", "pix", "card", "other"];

        if (!productId) {
            return NextResponse.json({ error: "Selecione um produto." }, { status: 400 });
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return NextResponse.json(
                { error: "A quantidade precisa ser maior que zero." },
                { status: 400 }
            );
        }

        if (!sellerName) {
            return NextResponse.json(
                { error: "Informe quem realizou a venda." },
                { status: 400 }
            );
        }

        if (!validPaymentMethods.includes(paymentMethod)) {
            return NextResponse.json(
                { error: "Forma de pagamento inválida." },
                { status: 400 }
            );
        }

        // 🔒 lock do produto (evita venda duplicada simultânea)
        await client.query(
            `select pg_advisory_xact_lock(hashtext($1))`,
            [`product:${productId}`]
        );

        await client.query("BEGIN");

        const productResult = await client.query(
            `
            SELECT
                id,
                tenant_id AS "tenantId",
                name,
                image_url AS "imageUrl",
                sku,
                category,
                cost_price AS "costPrice",
                sale_price AS "salePrice",
                discount_percent AS "discountPercent",
                promo_price AS "promoPrice",
                stock,
min_stock AS "minStock",
low_stock_alert AS "lowStockAlert",
description,
status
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

        if (product.status !== "active") {
            await client.query("ROLLBACK");
            return NextResponse.json(
                { error: "Esse produto está inativo." },
                { status: 400 }
            );
        }

        // 🚫 BLOQUEIO TOTAL
        if (Number(product.stock) <= 0) {
            await client.query("ROLLBACK");
            return NextResponse.json(
                {
                    error: "Produto sem estoque. Reposição necessária para continuar vendendo.",
                },
                { status: 400 }
            );
        }

        // ⚠️ ALERTA DE ESTOQUE BAIXO
        const isLowStock =
            product.lowStockAlert &&
            Number(product.stock) > 0 &&
            Number(product.stock) <= Number(product.minStock);

        const currentStock = Number(product.stock);

        if (quantity > currentStock) {
            await client.query("ROLLBACK");
            return NextResponse.json(
                { error: `Estoque insuficiente. Disponível: ${product.stock}.` },
                { status: 400 }
            );
        }


        const unitPrice =
            Number(product.discountPercent) > 0 && product.promoPrice != null
                ? Number(product.promoPrice)
                : Number(product.salePrice);

        const totalPrice = Number((unitPrice * quantity).toFixed(2));
        const previousStock = Number(product.stock);
        const newStock = previousStock - quantity;

        const suggestedRestock = Math.max(
            Number(product.minStock) * 2 - newStock,
            1
        );
        const lastSaleResult = await client.query(
            `
            SELECT order_number
            FROM sales
            WHERE tenant_id = $1
            ORDER BY created_at DESC
            LIMIT 1
            `,
            [tenant.id]
        );

        const orderNumber = buildOrderNumber(lastSaleResult.rows[0]?.order_number);
        const saleId = randomUUID();
        const saleItemId = randomUUID();
        const movementId = randomUUID();
        const pickupCode = generatePickupCode();
        const nowIso = new Date().toISOString();

        await client.query(
            `
            INSERT INTO sales (
                id,
                tenant_id,
                order_number,
                customer_name,
                customer_phone,
                sale_status,
                pickup_status,
                pickup_code,
                payment_method,
                seller_name,
                source,
                total_amount,
                picked_up_at,
                picked_up_by,
                created_at,
                updated_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW(),NOW())
            `,
            [
                saleId,
                tenant.id,
                orderNumber,
                customerName,
                customerPhone,
                "paid" satisfies SaleStatus,
                "delivered" satisfies PickupStatus,
                pickupCode,
                paymentMethod,
                sellerName,
                "presential" satisfies SaleSource,
                totalPrice,
                nowIso,
                sellerName,
            ]
        );

        await client.query(
            `
            INSERT INTO sale_items (
                id,
                tenant_id,
                sale_id,
                product_id,
                product_name,
                product_image_url,
                quantity,
                unit_price,
                total_price,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
            `,
            [
                saleItemId,
                tenant.id,
                saleId,
                product.id,
                product.name,
                product.imageUrl || "",
                quantity,
                unitPrice,
                totalPrice,
            ]
        );

        await client.query(
            `
            UPDATE products
            SET
                stock = $1,
                updated_at = NOW()
            WHERE id = $2
              AND tenant_id = $3
            `,
            [newStock, product.id, tenant.id]
        );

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
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
            `,
            [
                movementId,
                tenant.id,
                product.id,
                saleId,
                "sale",
                quantity,
                previousStock,
                newStock,
                "Venda presencial lançada no painel",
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
            sale: {
                id: saleId,
                tenantId: tenant.id,
                orderNumber,
                customerName,
                customerPhone,
                saleStatus: "paid",
                pickupStatus: "delivered",
                pickupCode,
                paymentMethod,
                sellerName,
                source: "presential",
                totalAmount: totalPrice,
                pickedUpAt: nowIso,
                pickedUpBy: sellerName,
                createdAt: nowIso,
                productId: product.id,
                productName: product.name,
                productImageUrl: product.imageUrl || "",
                quantity,
                unitPrice,
                totalPrice,
                lowStockAlert: isLowStock,
                suggestedRestock,
            },
        });
    } catch (error: any) {
        await client.query("ROLLBACK");
        console.error("POST /api/painel/[slug]/sales error:", error);
        return NextResponse.json(
            {
                error: "Erro ao criar venda.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}