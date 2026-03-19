import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string; id: string }>;
};

type UpdateServicePayload = {
    name?: string;
    description?: string;
    price?: number;
    durationMinutes?: number;
    active?: boolean;
    sortOrder?: number;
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

function mapServiceRow(row: any) {
    const priceCents = Number(row.price_cents ?? 0);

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
        createdAt: Number(row.created_at ?? Date.now()),
        updatedAt: Number(row.updated_at ?? Date.now()),
    };
}

export async function PATCH(req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;
        const body = (await req.json()) as UpdateServicePayload;

        const currentResult = await db.query(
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
            WHERE id = $1
              AND tenant_slug = $2
            LIMIT 1
            `,
            [id, slug]
        );

        const current = currentResult.rows[0];

        if (!current) {
            return NextResponse.json(
                { error: "Serviço não encontrado." },
                { status: 404 }
            );
        }

        const nextName =
            body.name !== undefined ? normalizeText(body.name) : String(current.name ?? "");
        const nextDescription =
            body.description !== undefined
                ? normalizeText(body.description)
                : String(current.description ?? "");
        const nextPrice =
            body.price !== undefined
                ? parseNumber(body.price)
                : Number(current.price_cents ?? 0) / 100;
        const nextDuration =
            body.durationMinutes !== undefined
                ? parseNumber(body.durationMinutes)
                : Number(current.duration_minutes ?? 0);
        const nextActive =
            body.active !== undefined
                ? parseBoolean(body.active, Boolean(current.is_active))
                : Boolean(current.is_active);
        const nextSortOrder =
            body.sortOrder !== undefined
                ? parseNumber(body.sortOrder)
                : Number(current.sort_order ?? 0);

        if (!nextName) {
            return NextResponse.json(
                { error: "Informe o nome do serviço." },
                { status: 400 }
            );
        }

        if (!Number.isFinite(nextPrice) || nextPrice < 0) {
            return NextResponse.json(
                { error: "Preço inválido." },
                { status: 400 }
            );
        }

        if (!Number.isFinite(nextDuration) || nextDuration <= 0) {
            return NextResponse.json(
                { error: "Duração inválida." },
                { status: 400 }
            );
        }

        if (!Number.isFinite(nextSortOrder) || nextSortOrder < 0) {
            return NextResponse.json(
                { error: "Ordem inválida." },
                { status: 400 }
            );
        }

        const duplicated = await db.query(
            `
            SELECT id
            FROM services
            WHERE tenant_slug = $1
              AND LOWER(name) = LOWER($2)
              AND id <> $3
            LIMIT 1
            `,
            [slug, nextName, id]
        );

        if (duplicated.rows.length > 0) {
            return NextResponse.json(
                { error: "Já existe outro serviço com esse nome." },
                { status: 409 }
            );
        }

        const updatedAt = Date.now();

        const updated = await db.query(
            `
            UPDATE services
            SET
                name = $1,
                description = $2,
                price_cents = $3,
                duration_minutes = $4,
                is_active = $5,
                sort_order = $6,
                updated_at = $7
            WHERE id = $8
              AND tenant_slug = $9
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
                nextName,
                nextDescription,
                Math.round(nextPrice * 100),
                Math.round(nextDuration),
                nextActive,
                Math.round(nextSortOrder),
                updatedAt,
                id,
                slug,
            ]
        );

        return NextResponse.json({
            ok: true,
            service: mapServiceRow(updated.rows[0]),
        });
    } catch (error) {
        console.error("PATCH /api/painel/[slug]/services/[id] error:", error);
        return NextResponse.json(
            { error: "Erro ao atualizar serviço." },
            { status: 500 }
        );
    }
}

export async function DELETE(_req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;

        const deleted = await db.query(
            `
            DELETE FROM services
            WHERE id = $1
              AND tenant_slug = $2
            RETURNING id
            `,
            [id, slug]
        );

        if (deleted.rows.length === 0) {
            return NextResponse.json(
                { error: "Serviço não encontrado." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            ok: true,
            deletedId: String(id),
        });
    } catch (error) {
        console.error("DELETE /api/painel/[slug]/services/[id] error:", error);
        return NextResponse.json(
            { error: "Erro ao excluir serviço." },
            { status: 500 }
        );
    }
}