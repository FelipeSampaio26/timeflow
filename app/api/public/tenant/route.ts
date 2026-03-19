import { NextResponse } from "next/server";
import { db } from "@/lib/db"; // <-- se o seu lib/db for diferente, me manda ele que eu ajusto certinho

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const tenant = String(searchParams.get("tenant") || "").trim();

        if (!tenant) {
            return NextResponse.json({ ok: false, error: "TENANT_REQUIRED" }, { status: 400 });
        }

        // ⚠️ Ajuste a query conforme seu db.ts:
        // A ideia é: buscar na tabela Tenant pelo slug e retornar name + siteConfigJson (se quiser).
        const row =
            (await db.query?.(
                `select name, slug, "siteConfigJson" from "Tenant" where slug = $1 limit 1`,
                [tenant]
            ))?.rows?.[0] ??
            null;

        if (!row) {
            return NextResponse.json({ ok: false, error: "TENANT_NOT_FOUND" }, { status: 404 });
        }

        return NextResponse.json({
            ok: true,
            tenant: {
                name: row.name,
                slug: row.slug,
                siteConfigJson: row.siteConfigJson ?? null,
            },
        });
    } catch (e: any) {
        return NextResponse.json(
            { ok: false, error: e?.message ?? "INTERNAL_ERROR" },
            { status: 500 }
        );
    }
}