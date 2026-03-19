import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

type CtxParams = { slug: string } | Promise<{ slug: string }>;

function safeJsonParse(value: any) {
    if (!value) return null;
    if (typeof value === "object") return value;

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

export async function GET(_req: Request, ctx: { params: CtxParams }) {
    try {
        const p = await Promise.resolve(ctx?.params as any);
        const slug = String(p?.slug ?? "").trim();

        if (!slug) {
            return NextResponse.json({ error: "SLUG_REQUIRED" }, { status: 400 });
        }

        if (!process.env.DATABASE_URL) {
            return NextResponse.json(
                { error: "DATABASE_URL_MISSING" },
                { status: 500 }
            );
        }

        const sql = neon(process.env.DATABASE_URL!);

        const rows = await sql`
      select
        id,
        name,
        slug,
        "businessType",
        "themeJson",
        "siteConfigJson",
        brand_logo_url,
        brand_bg_url,
        brand_primary_color,
        brand_logo_x,
        brand_logo_y,
        brand_logo_size,
        "createdAt",
        "updatedAt"
      from "Tenant"
      where slug = ${slug}
      limit 1
    `;

        const t: any = rows?.[0];

        if (!t) {
            return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                id: t.id,
                name: t.name,
                slug: t.slug,
                businessType: t.businessType ?? null,
                themeJson: safeJsonParse(t.themeJson),
                siteConfigJson: safeJsonParse(t.siteConfigJson),
                brand: {
                    logoUrl: t.brand_logo_url ?? null,
                    bgUrl: t.brand_bg_url ?? null,
                    primaryColor: t.brand_primary_color ?? null,
                    logoX: t.brand_logo_x ?? null,
                    logoY: t.brand_logo_y ?? null,
                    logoSize: t.brand_logo_size ?? null,
                },
                createdAt: t.createdAt ?? null,
                updatedAt: t.updatedAt ?? null,
            },
        });
    } catch (e: any) {
        console.error("PAINEL TENANT GET ERROR:", e);
        return NextResponse.json(
            { error: e?.message ?? "SERVER_ERROR" },
            { status: 500 }
        );
    }
}