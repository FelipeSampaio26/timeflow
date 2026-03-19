import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

type PlanPayload = {
    name?: string;
    description?: string;
    price?: number;
    bookingsPerMonth?: number;
    active?: boolean;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function parseNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
}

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

function validatePlanPayload(body: PlanPayload) {
    const name = normalizeText(body.name);
    const description = normalizeText(body.description);
    const price = parseNumber(body.price);
    const bookingsPerMonth = parseNumber(body.bookingsPerMonth);
    const active = body.active !== false;

    if (!name) return { error: "Informe o nome do plano." };
    if (!Number.isFinite(price) || price < 0) return { error: "Preço inválido." };
    if (!Number.isFinite(bookingsPerMonth) || bookingsPerMonth <= 0) {
        return { error: "Quantidade de agendamentos inválida." };
    }

    return {
        data: {
            name,
            description,
            price,
            bookingsPerMonth,
            active,
        },
    };
}

export async function GET(_req: NextRequest, context: Context) {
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
            SELECT
                id,
                tenant_id AS "tenantId",
                name,
                description,
                price,
                bookings_per_month AS "bookingsPerMonth",
                active,
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            FROM subscription_plans
            WHERE tenant_id = $1
            ORDER BY created_at DESC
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
            plans: result.rows,
        });
    } catch (error) {
        console.error("GET /api/painel/[slug]/plans error:", error);
        return NextResponse.json(
            { error: "Erro ao carregar planos." },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;
        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado." },
                { status: 404 }
            );
        }

        const body = (await req.json()) as PlanPayload;
        const validated = validatePlanPayload(body);

        if ("error" in validated) {
            return NextResponse.json(
                { error: validated.error },
                { status: 400 }
            );
        }

        const { name, description, price, bookingsPerMonth, active } = validated.data;

        const id = randomUUID();

        const result = await db.query(
            `
            INSERT INTO subscription_plans (
                id,
                tenant_id,
                name,
                description,
                price,
                bookings_per_month,
                active,
                created_at,
                updated_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW())
            RETURNING
                id,
                tenant_id AS "tenantId",
                name,
                description,
                price,
                bookings_per_month AS "bookingsPerMonth",
                active,
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            `,
            [
                id,
                tenant.id,
                name,
                description || "",
                price,
                bookingsPerMonth,
                active,
            ]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
            plan: result.rows[0],
        });
    } catch (error) {
        console.error("POST /api/painel/[slug]/plans error:", error);
        return NextResponse.json(
            { error: "Erro ao cadastrar plano." },
            { status: 500 }
        );
    }
}