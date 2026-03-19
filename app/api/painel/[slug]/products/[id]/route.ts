import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type ProductStatus = "active" | "inactive";
type ProductCategory =
    | "pomada"
    | "oleo-barba"
    | "shampoo"
    | "condicionador"
    | "acessorio"
    | "outro";

type ProductPayload = {
    name?: string;
    imageUrl?: string;
    sku?: string;
    category?: ProductCategory;
    costPrice?: number;
    salePrice?: number;
    discountPercent?: number;
    promoPrice?: number | null;
    stock?: number;
    minStock?: number;
    lowStockAlert?: boolean;
    description?: string;
    status?: ProductStatus;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function parseNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
}

function calculatePromoPrice(salePrice: number, discountPercent: number) {
    if (!Number.isFinite(salePrice) || salePrice < 0) return 0;
    if (!Number.isFinite(discountPercent) || discountPercent <= 0) return salePrice;

    const result = salePrice - salePrice * (discountPercent / 100);
    return Number(result.toFixed(2));
}

function validateProductPayload(body: ProductPayload) {
    const validCategories: ProductCategory[] = [
        "pomada",
        "oleo-barba",
        "shampoo",
        "condicionador",
        "acessorio",
        "outro",
    ];

    const validStatuses: ProductStatus[] = ["active", "inactive"];

    const name = normalizeText(body.name);
    const imageUrl = normalizeText(body.imageUrl);
    const sku = normalizeText(body.sku);
    const category = normalizeText(body.category) as ProductCategory;
    const description = normalizeText(body.description);
    const status = normalizeText(body.status) as ProductStatus;

    const costPrice = parseNumber(body.costPrice);
    const salePrice = parseNumber(body.salePrice);
    const discountPercent = parseNumber(body.discountPercent);
    const stock = parseNumber(body.stock);
    const minStock = parseNumber(body.minStock);
    const lowStockAlert =
        typeof body.lowStockAlert === "boolean" ? body.lowStockAlert : true;

    if (!name) return { error: "Informe o nome do produto." };
    if (!sku) return { error: "Informe o SKU/código interno." };
    if (!validCategories.includes(category)) return { error: "Categoria inválida." };
    if (!validStatuses.includes(status)) return { error: "Status inválido." };
    if (!Number.isFinite(costPrice) || costPrice < 0) return { error: "Custo inválido." };
    if (!Number.isFinite(salePrice) || salePrice < 0) return { error: "Valor final inválido." };
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
        return { error: "O desconto deve ficar entre 0% e 100%." };
    }
    if (!Number.isFinite(minStock) || minStock < 0) {
        return { error: "Estoque mínimo inválido." };
    }
    if (!Number.isFinite(stock) || stock < 0) return { error: "Estoque inválido." };

    const promoPrice =
        discountPercent > 0
            ? body.promoPrice != null && Number.isFinite(Number(body.promoPrice))
                ? Number(body.promoPrice)
                : calculatePromoPrice(salePrice, discountPercent)
            : null;

    return {
        data: {
            name,
            imageUrl,
            sku,
            category,
            costPrice,
            salePrice,
            discountPercent,
            promoPrice,
            stock,
            description,
            status,
            minStock,
            lowStockAlert,
        },
    };
}

type Context = {
    params: Promise<{ slug: string; id: string }>;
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
        const { slug, id } = await context.params;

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
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    FROM products
    WHERE id = $1
      AND tenant_id = $2
    LIMIT 1
    `,
            [id, tenant.id]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: "Produto não encontrado para este cliente." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            product: result.rows[0],
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/products/[id] error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar produto.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}

export async function PUT(req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const body = (await req.json()) as ProductPayload;
        const validated = validateProductPayload(body);

        if ("error" in validated) {
            return NextResponse.json({ error: validated.error }, { status: 400 });
        }

        const {
            name,
            imageUrl,
            sku,
            category,
            costPrice,
            salePrice,
            discountPercent,
            promoPrice,
            stock,
            minStock,
            lowStockAlert,
            description,
            status,
        } = validated.data;

        const duplicated = await db.query(
            `
            SELECT id
            FROM products
            WHERE tenant_id = $1
              AND LOWER(sku) = LOWER($2)
              AND id <> $3
            LIMIT 1
            `,
            [tenant.id, sku, id]
        );

        if (duplicated.rows.length > 0) {
            return NextResponse.json(
                { error: "Já existe outro produto com esse SKU para este cliente." },
                { status: 409 }
            );
        }

        const result = await db.query(
            `
    UPDATE products
    SET
        name = $1,
        image_url = $2,
        sku = $3,
        category = $4,
        cost_price = $5,
        sale_price = $6,
        discount_percent = $7,
        promo_price = $8,
        stock = $9,
        min_stock = $10,
        low_stock_alert = $11,
        description = $12,
        status = $13,
        updated_at = NOW()
    WHERE id = $14
      AND tenant_id = $15
    RETURNING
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
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `,
            [
                name,
                imageUrl || "",
                sku,
                category,
                costPrice,
                salePrice,
                discountPercent,
                promoPrice,
                stock,
                minStock,
                lowStockAlert,
                description || "",
                status,
                id,
                tenant.id,
            ]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: "Produto não encontrado para este cliente." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            product: result.rows[0],
        });
    } catch (error: any) {
        console.error("PUT /api/painel/[slug]/products/[id] error:", error);
        return NextResponse.json(
            {
                error: "Erro ao atualizar produto.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}

export async function DELETE(_req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const result = await db.query(
            `
            DELETE FROM products
            WHERE id = $1
              AND tenant_id = $2
            RETURNING id
            `,
            [id, tenant.id]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: "Produto não encontrado para este cliente." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            deletedId: id,
        });
    } catch (error: any) {
        console.error("DELETE /api/painel/[slug]/products/[id] error:", error);
        return NextResponse.json(
            {
                error: "Erro ao excluir produto.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}