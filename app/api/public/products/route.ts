import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);

        const tenant = searchParams.get("tenant");

        if (!tenant) {
            return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        }

        // 🔥 busca pelo slug → converte pra tenant_id
        const tenantRes = await db.query(
            `SELECT id FROM tenants WHERE slug = $1 LIMIT 1`,
            [tenant]
        );

        const tenantId = tenantRes.rows?.[0]?.id;

        if (!tenantId) {
            return NextResponse.json({ ok: false, products: [] });
        }

        const products = await db.query(
            `
            SELECT 
                id,
                name,
                description,
                image_url,
                sale_price,
                promo_price,
                stock
            FROM products
            WHERE tenant_id = $1
            AND status = 'active'
            ORDER BY created_at DESC
            `,
            [tenantId]
        );

        return NextResponse.json({
            ok: true,
            products: products.rows,
        });
    } catch (err) {
        console.error("GET /api/public/products error:", err);
        return NextResponse.json({ ok: false, products: [] });
    }
}