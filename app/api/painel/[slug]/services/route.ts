import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

type ServicePayload = {
    name?: string;
    description?: string;
    price?: number | string;
    durationMinutes?: number | string;
    active?: boolean | string;
    sortOrder?: number | string;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function parseNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
}

function parseBoolean(value: unknown, fallback = true) {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const v = value.trim().toLowerCase();
        if (v === "true") return true;
        if (v === "false") return false;
    }
    return fallback;
}

function safeJsonParse(value: any) {
    if (!value) return null;
    if (typeof value === "object") return value;

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT id, slug, name, "siteConfigJson"
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

function getServicesLimitFromTenant(tenant: any) {
    const siteConfigJson = safeJsonParse(tenant?.siteConfigJson) ?? {};
    const raw = Number(siteConfigJson?.adminSubscriptionConfig?.limits?.services ?? 0);

    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.floor(raw);
}

async function countServicesForTenant(tenantSlug: string) {
    const result = await db.query(
        `
        SELECT COUNT(*)::int AS total
        FROM services
        WHERE tenant_slug = $1
        `,
        [tenantSlug]
    );

    return Number(result.rows[0]?.total ?? 0);
}

function mapServiceRow(row: any) {
    const priceCents = Number(row.price_cents ?? 0);
    const createdAt = Number(row.created_at ?? Date.now());
    const updatedAt = Number(row.updated_at ?? Date.now());

    return {
        id: String(row.id),
        tenantId: row.tenant_id ? String(row.tenant_id) : null,
        tenantSlug: String(row.tenant_slug ?? ""),
        name: String(row.name ?? ""),
        description: String(row.description ?? ""),
        price: priceCents / 100,
        priceCents,
        durationMinutes: Number(row.duration_minutes ?? 0),
        active: Boolean(row.is_active),
        sortOrder: Number(row.sort_order ?? 0),
        createdAt,
        updatedAt,
    };
}

function validateServicePayload(body: ServicePayload) {
    const name = normalizeText(body.name);
    const description = normalizeText(body.description);
    const price = parseNumber(body.price);
    const durationMinutes = parseNumber(body.durationMinutes);
    const active = parseBoolean(body.active, true);
    const sortOrder =
        body.sortOrder === undefined || body.sortOrder === null
            ? 0
            : parseNumber(body.sortOrder);

    if (!name) {
        return { error: "Informe o nome do serviço." };
    }

    if (!Number.isFinite(price) || price < 0) {
        return { error: "Preço inválido." };
    }

    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        return { error: "Duração inválida." };
    }

    if (!Number.isFinite(sortOrder) || sortOrder < 0) {
        return { error: "Ordem inválida." };
    }

    return {
        data: {
            name,
            description,
            priceCents: Math.round(price * 100),
            durationMinutes: Math.round(durationMinutes),
            active,
            sortOrder: Math.round(sortOrder),
        },
    };
}

export async function GET(_req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;
        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Estabelecimento não encontrado." },
                { status: 404 }
            );
        }

        const result = await db.query(
            `
            SELECT
                id,
                tenant_id,
                tenant_slug,
                name,
                description,
                price_cents,
                duration_minutes,
                is_active,
                sort_order,
                created_at,
                updated_at
            FROM services
            WHERE tenant_slug = $1
            ORDER BY sort_order ASC, created_at DESC
            `,
            [slug]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: String(tenant.id),
                slug: tenant.slug,
                name: tenant.name,
            },
            services: result.rows.map(mapServiceRow),
        });
    } catch (error) {
        console.error("GET /api/painel/[slug]/services error:", error);
        return NextResponse.json(
            { error: "Erro ao carregar serviços." },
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
                { error: "Estabelecimento não encontrado." },
                { status: 404 }
            );
        }

        const servicesLimit = getServicesLimitFromTenant(tenant);
        if (servicesLimit) {
            const currentCount = await countServicesForTenant(slug);
            if (currentCount >= servicesLimit) {
                return NextResponse.json(
                    {
                        error: `Limite de serviços atingido. Seu plano permite até ${servicesLimit} serviço(s).`,
                    },
                    { status: 403 }
                );
            }
        }

        const body = (await req.json()) as ServicePayload;
        const validated = validateServicePayload(body);

        if ("error" in validated) {
            return NextResponse.json(
                { error: validated.error },
                { status: 400 }
            );
        }

        const { name, description, priceCents, durationMinutes, active, sortOrder } =
            validated.data;

        const duplicated = await db.query(
            `
            SELECT id
            FROM services
            WHERE tenant_slug = $1
              AND LOWER(name) = LOWER($2)
            LIMIT 1
            `,
            [slug, name]
        );

        if (duplicated.rows.length > 0) {
            return NextResponse.json(
                { error: "Já existe um serviço com esse nome." },
                { status: 409 }
            );
        }

        const now = Date.now();

        const result = await db.query(
            `
            INSERT INTO services (
                tenant_id,
                tenant_slug,
                name,
                description,
                price_cents,
                duration_minutes,
                is_active,
                sort_order,
                created_at,
                updated_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            RETURNING
                id,
                tenant_id,
                tenant_slug,
                name,
                description,
                price_cents,
                duration_minutes,
                is_active,
                sort_order,
                created_at,
                updated_at
            `,
            [
                String(tenant.id),
                slug,
                name,
                description,
                priceCents,
                durationMinutes,
                active,
                sortOrder,
                now,
                now,
            ]
        );

        return NextResponse.json({
            ok: true,
            tenant: {
                id: String(tenant.id),
                slug: tenant.slug,
                name: tenant.name,
            },
            service: mapServiceRow(result.rows[0]),
        });
    } catch (error) {
        console.error("POST /api/painel/[slug]/services error:", error);
        return NextResponse.json(
            { error: "Erro ao cadastrar serviço." },
            { status: 500 }
        );
    }
}