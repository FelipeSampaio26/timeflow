import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function toNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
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

export async function GET(req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;
        const { searchParams } = new URL(req.url);
        const search = normalizeText(searchParams.get("search"));

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const values: unknown[] = [tenant.id];
        let whereSql = `
            WHERE s.tenant_id = $1
              AND COALESCE(s.archived, false) = false
              AND s.sale_status = 'paid'
        `;

        if (search) {
            values.push(`%${search}%`);
            whereSql += `
                AND (
                    p.name ILIKE $${values.length}
                    OR p.sku ILIKE $${values.length}
                    OR COALESCE(p.category, '') ILIKE $${values.length}
                )
            `;
        }

        const result = await db.query(
            `
            SELECT
                p.id,
                p.name,
                p.image_url AS "imageUrl",
                p.sku,
                p.category,
                p.stock,
                p.sale_price AS "salePrice",
                p.promo_price AS "promoPrice",
                p.discount_percent AS "discountPercent",
                COUNT(DISTINCT si.sale_id)::int AS "ordersCount",
                COALESCE(SUM(si.quantity), 0)::int AS "quantitySold",
                COALESCE(SUM(si.total_price), 0) AS "grossRevenue",
                COALESCE(AVG(si.total_price), 0) AS "averageTicket"
            FROM sale_items si
            INNER JOIN sales s
                ON s.id = si.sale_id
               AND s.tenant_id = si.tenant_id
            INNER JOIN products p
                ON p.id = si.product_id
               AND p.tenant_id = si.tenant_id
            ${whereSql}
            GROUP BY
                p.id,
                p.name,
                p.image_url,
                p.sku,
                p.category,
                p.stock,
                p.sale_price,
                p.promo_price,
                p.discount_percent
            ORDER BY
                COALESCE(SUM(si.quantity), 0) DESC,
                COALESCE(SUM(si.total_price), 0) DESC,
                p.name ASC
            `,
            values
        );

        const products = result.rows.map((row, index) => ({
            rank: index + 1,
            id: row.id,
            name: row.name,
            imageUrl: row.imageUrl ?? "",
            sku: row.sku ?? "",
            category: row.category ?? "",
            stock: toNumber(row.stock),
            salePrice: toNumber(row.salePrice),
            promoPrice: row.promoPrice != null ? toNumber(row.promoPrice) : null,
            discountPercent: toNumber(row.discountPercent),
            ordersCount: toNumber(row.ordersCount),
            quantitySold: toNumber(row.quantitySold),
            grossRevenue: toNumber(row.grossRevenue),
            averageTicket: toNumber(row.averageTicket),
        }));

        const summary = products.reduce(
            (acc, item) => {
                acc.totalProducts += 1;
                acc.totalQuantitySold += item.quantitySold;
                acc.totalRevenue += item.grossRevenue;
                return acc;
            },
            {
                totalProducts: 0,
                totalQuantitySold: 0,
                totalRevenue: 0,
            }
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            summary,
            products,
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/reports/top-products error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar relatório de produtos mais vendidos.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}