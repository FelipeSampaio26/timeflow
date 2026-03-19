import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

function onlyDigits(value: unknown) {
    return String(value ?? "").replace(/\D+/g, "");
}

function safeTrim(value: unknown) {
    return String(value ?? "").trim();
}

function normalizeDate(value: unknown) {
    const raw = safeTrim(value);
    if (!raw) return null;

    const isoMatch = raw.match(/^\d{4}-\d{2}-\d{2}$/);
    if (isoMatch) return raw;

    return null;
}

export async function GET(req: NextRequest) {
    try {
        const tenantSlug = safeTrim(req.nextUrl.searchParams.get("tenant"));
        const cpf = onlyDigits(req.nextUrl.searchParams.get("cpf"));

        if (!tenantSlug) {
            return NextResponse.json(
                { error: "TENANT_REQUIRED" },
                { status: 400 }
            );
        }

        if (!cpf) {
            return NextResponse.json(
                { error: "CPF_REQUIRED" },
                { status: 400 }
            );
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
              AND cpf = $2
            LIMIT 1
            `,
            [tenantSlug, cpf]
        );

        if (result.rows.length === 0) {
            return NextResponse.json({
                ok: false,
                customer: null,
            });
        }

        const customer = result.rows[0];

        return NextResponse.json({
            ok: true,
            customer: {
                id: customer.id,
                tenantSlug: customer.tenant_slug,
                fullName: customer.full_name,
                cpf: customer.cpf,
                email: customer.email,
                phone: customer.phone,
                birthDate: customer.birth_date,
                address: customer.address,
                createdAt: customer.created_at,
                updatedAt: customer.updated_at,
            },
        });
    } catch (error: any) {
        console.error("GET /api/public/customers error:", error);

        return NextResponse.json(
            {
                error: "CUSTOMER_FETCH_FAILED",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const tenantSlug = safeTrim(body?.tenantSlug);
        const fullName = safeTrim(body?.fullName);
        const cpf = onlyDigits(body?.cpf);
        const email = safeTrim(body?.email) || null;
        const phone = safeTrim(body?.phone) || null;
        const birthDate = normalizeDate(body?.birthDate);
        const address = safeTrim(body?.address) || null;

        if (!tenantSlug) {
            return NextResponse.json(
                { error: "TENANT_REQUIRED" },
                { status: 400 }
            );
        }

        if (!fullName) {
            return NextResponse.json(
                { error: "FULL_NAME_REQUIRED" },
                { status: 400 }
            );
        }

        if (!cpf) {
            return NextResponse.json(
                { error: "CPF_REQUIRED" },
                { status: 400 }
            );
        }

        const existing = await db.query(
            `
            SELECT id
            FROM customer_profiles
            WHERE tenant_slug = $1
              AND cpf = $2
            LIMIT 1
            `,
            [tenantSlug, cpf]
        );

        if (existing.rows.length > 0) {
            return NextResponse.json(
                { error: "CLIENT_ALREADY_EXISTS" },
                { status: 409 }
            );
        }

        const insert = await db.query(
            `
            INSERT INTO customer_profiles (
                tenant_slug,
                full_name,
                cpf,
                email,
                phone,
                birth_date,
                address
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING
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
            `,
            [tenantSlug, fullName, cpf, email, phone, birthDate, address]
        );

        const customer = insert.rows[0];

        return NextResponse.json({
            ok: true,
            customer: {
                id: customer.id,
                tenantSlug: customer.tenant_slug,
                fullName: customer.full_name,
                cpf: customer.cpf,
                email: customer.email,
                phone: customer.phone,
                birthDate: customer.birth_date,
                address: customer.address,
                createdAt: customer.created_at,
                updatedAt: customer.updated_at,
            },
        });
    } catch (error: any) {
        console.error("POST /api/public/customers error:", error);

        return NextResponse.json(
            {
                error: "CUSTOMER_CREATE_FAILED",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}