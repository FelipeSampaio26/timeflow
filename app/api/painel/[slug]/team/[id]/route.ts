import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string; id: string }>;
};

function normalizeAccessType(value: unknown): "admin" | "normal" {
    const v = String(value ?? "").trim().toLowerCase();
    return v === "admin" ? "admin" : "normal";
}

function normalizeAvailability(value: any) {
    if (!value || typeof value !== "object") return null;

    const weeklySource = value?.weekly ?? {};
    const lunchBreaksSource = Array.isArray(value?.lunchBreaks) ? value.lunchBreaks : [];
    const blockedDatesSource = Array.isArray(value?.blockedDates) ? value.blockedDates : [];

    const normalizeTime = (input: any, fallback: string) => {
        const raw = String(input ?? "").trim();
        return /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
    };

    const normalizeRanges = (ranges: any, startFallback: string, endFallback: string) => {
        if (!Array.isArray(ranges)) return [];
        return ranges
            .map((item) => ({
                start: normalizeTime(item?.start, startFallback),
                end: normalizeTime(item?.end, endFallback),
            }))
            .filter((item) => item.start && item.end);
    };

    return {
        weekly: {
            mon: normalizeRanges(weeklySource?.mon, "09:00", "18:00"),
            tue: normalizeRanges(weeklySource?.tue, "09:00", "18:00"),
            wed: normalizeRanges(weeklySource?.wed, "09:00", "18:00"),
            thu: normalizeRanges(weeklySource?.thu, "09:00", "18:00"),
            fri: normalizeRanges(weeklySource?.fri, "09:00", "18:00"),
            sat: normalizeRanges(weeklySource?.sat, "09:00", "13:00"),
            sun: normalizeRanges(weeklySource?.sun, "09:00", "13:00"),
        },
        blockedDates: blockedDatesSource
            .map((item: any) => String(item ?? "").trim())
            .filter(Boolean),
        lunchBreaks: lunchBreaksSource
            .map((item: any) => ({
                weekday: String(item?.weekday ?? "").trim(),
                start: normalizeTime(item?.start, "12:00"),
                end: normalizeTime(item?.end, "13:00"),
            }))
            .filter((item: any) => item.weekday && item.start && item.end),
    };
}

async function getTenant(slug: string) {
    const result = await db.query(
        `
        SELECT id
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

export async function PUT(req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;

        const tenant = await getTenant(slug);

        if (!tenant) {
            return NextResponse.json({ error: "Tenant não encontrado." }, { status: 404 });
        }

        const body = await req.json();

        const type = normalizeAccessType(body.type);
        const active = body.active !== false;
        const attendant = body.attendant === true;
        const availability = attendant ? normalizeAvailability(body.availability) : null;

        const duplicatedLogin = await db.query(
            `
            SELECT id
            FROM team_members
            WHERE tenant_id = $1
              AND LOWER(login) = LOWER($2)
              AND id <> $3
            LIMIT 1
            `,
            [tenant.id, String(body.login ?? "").trim(), id]
        );

        if (duplicatedLogin.rows.length > 0) {
            return NextResponse.json(
                { error: "Já existe um membro da equipe com esse login." },
                { status: 400 }
            );
        }

        const result = await db.query(
            `
            UPDATE team_members
            SET
                name = $1,
                photo_url = $2,
                job_title = $3,
                login = $4,
                password = $5,
                type = $6,
                active = $7,
                attendant = $8,
                availability = $9,
                updated_at = NOW()
            WHERE id = $10
              AND tenant_id = $11
            RETURNING
                id,
                name,
                photo_url AS "photoUrl",
                job_title AS "jobTitle",
                login,
                password,
                type,
                active,
                attendant,
                availability,
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            `,
            [
                body.name,
                body.photoUrl,
                body.jobTitle,
                body.login,
                body.password,
                type,
                active,
                attendant,
                availability ? JSON.stringify(availability) : null,
                id,
                tenant.id,
            ]
        );

        if (!result.rows[0]) {
            return NextResponse.json(
                { error: "Profissional não encontrado." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            ok: true,
            member: result.rows[0],
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json(
            { error: "Erro ao atualizar profissional." },
            { status: 500 }
        );
    }
}

export async function DELETE(req: NextRequest, context: Context) {
    try {
        const { slug, id } = await context.params;

        const tenant = await getTenant(slug);

        if (!tenant) {
            return NextResponse.json({ error: "Tenant não encontrado." }, { status: 404 });
        }

        await db.query(
            `
            DELETE FROM team_members
            WHERE id = $1
              AND tenant_id = $2
            `,
            [id, tenant.id]
        );

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error(error);
        return NextResponse.json(
            { error: "Erro ao excluir profissional." },
            { status: 500 }
        );
    }
}