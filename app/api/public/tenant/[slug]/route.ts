import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

function safeJsonParse(value: any) {
    if (!value) return null;
    if (typeof value === "object") return value;

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

export async function GET(
    req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;
        const s = String(slug ?? "").trim();

        if (!s) {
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
        "themeJson",
        "siteConfigJson",
        brand_logo_url,
        brand_bg_url,
        brand_primary_color,
        brand_logo_x,
        brand_logo_y,
        brand_logo_size
      from "Tenant"
      where slug = ${s}
      limit 1
    `;

        const t = rows?.[0];

        if (!t) {
            return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        const themeJson = safeJsonParse(t.themeJson);
        const siteConfigJson = safeJsonParse(t.siteConfigJson);

        return NextResponse.json({
            tenant: {
                id: t.id,
                name: t.name,
                slug: t.slug,
                themeJson,
                siteConfigJson,
                brand: {
                    logoUrl: t.brand_logo_url ?? null,
                    bgUrl: t.brand_bg_url ?? null,
                    primaryColor: t.brand_primary_color ?? null,
                    logoX: t.brand_logo_x ?? null,
                    logoY: t.brand_logo_y ?? null,
                    logoSize: t.brand_logo_size ?? null,
                },
            },
        });
    } catch (e: any) {
        console.error("PUBLIC TENANT GET ERROR:", e);

        return NextResponse.json(
            { error: e?.message ?? "SERVER_ERROR" },
            { status: 500 }
        );
    }
}