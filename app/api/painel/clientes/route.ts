import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requirePainelSession } from "@/lib/painel-auth";

function safeStr(v: unknown) {
    return String(v ?? "").trim();
}

function onlyDigits(v: unknown) {
    return String(v ?? "").replace(/\D+/g, "");
}

export async function GET(req: NextRequest) {
    try {
        const auth = await requirePainelSession();

        if (!auth.ok || !auth.session) {
            return NextResponse.json(
                { error: "UNAUTHORIZED" },
                { status: 401 }
            );
        }

        const session = auth.session;

        const tenantSlug =
            session.type === "master"
                ? safeStr(req.nextUrl.searchParams.get("tenant"))
                : safeStr(session.slug);

        if (!tenantSlug) {
            return NextResponse.json(
                { error: "TENANT_REQUIRED" },
                { status: 400 }
            );
        }

        const search = safeStr(req.nextUrl.searchParams.get("search"));
        const searchDigits = onlyDigits(search);

        const params: any[] = [tenantSlug];
        let whereSearch = "";

        if (search) {
            params.push(`%${search.toLowerCase()}%`);
            const likeParamIndex = params.length;

            if (searchDigits) {
                params.push(`%${searchDigits}%`);
                const digitsParamIndex = params.length;

                whereSearch = `
                    AND (
                        LOWER(COALESCE(full_name, '')) LIKE $${likeParamIndex}
                        OR LOWER(COALESCE(email, '')) LIKE $${likeParamIndex}
                        OR LOWER(COALESCE(address, '')) LIKE $${likeParamIndex}
                        OR regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') LIKE $${digitsParamIndex}
                        OR regexp_replace(COALESCE(cpf, ''), '\\D', '', 'g') LIKE $${digitsParamIndex}
                    )
                `;
            } else {
                whereSearch = `
                    AND (
                        LOWER(COALESCE(full_name, '')) LIKE $${likeParamIndex}
                        OR LOWER(COALESCE(email, '')) LIKE $${likeParamIndex}
                        OR LOWER(COALESCE(address, '')) LIKE $${likeParamIndex}
                    )
                `;
            }
        }

        const result = await db.query(
            `
            SELECT
                id,
                tenant_slug,
                full_name,
                cpf,
                email,
                phone,
                birth_date,
                address,
                created_at,
                updated_at
            FROM customer_profiles
            WHERE tenant_slug = $1
            ${whereSearch}
            ORDER BY created_at DESC NULLS LAST, full_name ASC
            `,
            params
        );

        const customers = result.rows.map((row) => ({
            id: row.id,
            tenantSlug: row.tenant_slug,
            fullName: row.full_name,
            cpf: row.cpf,
            email: row.email,
            phone: row.phone,
            birthDate: row.birth_date,
            address: row.address,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        }));

        return NextResponse.json({
            ok: true,
            customers,
            total: customers.length,
        });
    } catch (error: any) {
        console.error("GET /api/painel/clientes error:", error);

        return NextResponse.json(
            {
                error: "CUSTOMERS_FETCH_FAILED",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}