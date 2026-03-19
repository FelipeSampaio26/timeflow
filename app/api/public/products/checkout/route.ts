export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomUUID } from "crypto";

type Item = {
    productId: string;
    quantity: number;
};

type Body = {
    tenantSlug: string;
    items: Item[];
    customerName?: string;
    customerPhone?: string;
};

type SaleItemRow = {
    id: string;
    productId: string;
    name: string;
    image: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
};

function normalize(v: unknown) {
    return String(v ?? "").trim();
}

function parseNumber(v: unknown) {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
}

function generateOrderNumber() {
    return `#${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function POST(req: Request) {
    const client = await db.connect();

    try {
        const body = (await req.json()) as Body;

        const tenantSlug = normalize(body.tenantSlug);
        const items = Array.isArray(body.items) ? body.items : [];

        if (!tenantSlug) {
            return NextResponse.json(
                { ok: false, error: "tenantSlug obrigatório" },
                { status: 400 }
            );
        }

        if (!items.length) {
            return NextResponse.json(
                { ok: false, error: "Carrinho vazio" },
                { status: 400 }
            );
        }

        const tenantRes = await client.query(
            `
            select id, slug, name
            from "Tenant"
            where slug = $1
            limit 1
            `,
            [tenantSlug]
        );

        const tenant = tenantRes.rows[0];

        if (!tenant) {
            return NextResponse.json(
                { ok: false, error: "Tenant não encontrado" },
                { status: 404 }
            );
        }

        await client.query("BEGIN");

        let total = 0;

        const saleItems: SaleItemRow[] = [];

        for (const rawItem of items) {
            const productId = normalize(rawItem.productId);
            const quantity = parseNumber(rawItem.quantity);

            if (!productId) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { ok: false, error: "Produto inválido no carrinho" },
                    { status: 400 }
                );
            }

            if (!Number.isFinite(quantity) || quantity <= 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { ok: false, error: "Quantidade inválida" },
                    { status: 400 }
                );
            }

            const productRes = await client.query(
                `
                select
                    id,
                    tenant_id,
                    name,
                    image_url,
                    sale_price,
                    promo_price,
                    discount_percent,
                    stock,
                    status
                from products
                where id = $1
                  and tenant_id = $2
                limit 1
                `,
                [productId, tenant.id]
            );

            const product = productRes.rows[0];

            if (!product) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { ok: false, error: "Produto inválido no carrinho" },
                    { status: 400 }
                );
            }

            if (String(product.status ?? "").toLowerCase() !== "active") {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    { ok: false, error: `O produto "${product.name}" está inativo.` },
                    { status: 400 }
                );
            }

            const currentStock = Number(product.stock ?? 0);

            if (!Number.isFinite(currentStock) || currentStock < quantity) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {
                        ok: false,
                        error: `Estoque insuficiente para "${product.name}". Disponível: ${currentStock}.`,
                    },
                    { status: 400 }
                );
            }

            const unitPrice =
                Number(product.discount_percent) > 0 && product.promo_price != null
                    ? Number(product.promo_price)
                    : Number(product.sale_price);

            if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {
                        ok: false,
                        error: `Preço inválido para o produto "${product.name}".`,
                    },
                    { status: 400 }
                );
            }

            const totalPrice = Number((unitPrice * quantity).toFixed(2));
            total += totalPrice;

            saleItems.push({
                id: randomUUID(),
                productId: String(product.id),
                name: String(product.name),
                image: product.image_url || null,
                quantity,
                unitPrice,
                totalPrice,
            });
        }

        total = Number(total.toFixed(2));

        const saleId = randomUUID();
        const draftId = randomUUID();
        const orderNumber = generateOrderNumber();

        await client.query(
            `
            insert into sales (
                id,
                tenant_id,
                order_number,
                customer_name,
                customer_phone,
                sale_status,
                pickup_status,
                payment_method,
                seller_name,
                source,
                total_amount,
                payment_draft_id,
                payment_id,
                mp_status,
                payment_link,
                created_at,
                updated_at
            )
            values (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW(),NOW()
            )
            `,
            [
                saleId,
                tenant.id,
                orderNumber,
                normalize(body.customerName) || "Cliente Online",
                normalize(body.customerPhone) || "",
                "pending",
                "waiting",
                null,
                "online",
                "online",
                total,
                draftId,
                null,
                "pending",
                null,
            ]
        );

        for (const item of saleItems) {
            await client.query(
                `
                insert into sale_items (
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
                values ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
                `,
                [
                    item.id,
                    tenant.id,
                    saleId,
                    item.productId,
                    item.name,
                    item.image || "",
                    item.quantity,
                    item.unitPrice,
                    item.totalPrice,
                ]
            );
        }

        await client.query("COMMIT");

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            saleId,
            draftId,
            orderNumber,
            total,
            items: saleItems,
        });
    } catch (err: any) {
        try {
            await client.query("ROLLBACK");
        } catch {
            // silêncio
        }

        console.error("POST /api/public/products/checkout error:", err);

        return NextResponse.json(
            {
                ok: false,
                error: err?.message || "Erro ao criar checkout",
            },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}