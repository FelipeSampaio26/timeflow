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

export async function PUT(_req: NextRequest, context: Context) {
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
            UPDATE sales
            SET
                archived = true,
                archived_at = NOW(),
                updated_at = NOW()
            WHERE tenant_id = $1
              AND COALESCE(archived, false) = false
              AND created_at < NOW() - INTERVAL '2 months'
              AND sale_status IN ('paid', 'cancelled')
              AND pickup_status = 'delivered'
            RETURNING id, order_number AS "orderNumber"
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
            archivedCount: result.rows.length,
            archivedSales: result.rows,
            message:
                result.rows.length > 0
                    ? `${result.rows.length} venda(s) arquivada(s) com sucesso.`
                    : "Nenhuma venda elegível para arquivação.",
        });
    } catch (error: any) {
        console.error("PUT /api/painel/[slug]/sales/archive-old error:", error);
        return NextResponse.json(
            {
                error: "Erro ao arquivar vendas antigas.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}