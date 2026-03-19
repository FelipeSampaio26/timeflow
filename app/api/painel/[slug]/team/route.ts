import { randomUUID } from "crypto";
import type { PoolClient } from "pg";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

type Context = {
    params: Promise<{ slug: string }>;
};

function normalize(value: unknown) {
    return String(value ?? "").trim();
}

function normalizeAccessType(value: unknown): "admin" | "normal" {
    const v = String(value ?? "").trim().toLowerCase();
    return v === "admin" ? "admin" : "normal";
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
        SELECT id, "siteConfigJson"
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

function getTeamLimitFromTenant(tenant: any) {
    const siteConfigJson = safeJsonParse(tenant?.siteConfigJson) ?? {};
    const raw = Number(siteConfigJson?.adminSubscriptionConfig?.limits?.teamMembers ?? 0);

    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.floor(raw);
}

async function countTeamMembers(client: PoolClient, tenantId: string) {
    const result = await client.query(
        `
        SELECT COUNT(*)::int AS total
        FROM team_members
        WHERE tenant_id = $1
        `,
        [tenantId]
    );

    return Number(result.rows[0]?.total ?? 0);
}

export async function GET(req: NextRequest, context: Context) {
    try {
        const { slug } = await context.params;
        const onlyAttendants = req.nextUrl.searchParams.get("onlyAttendants") === "true";

        const tenant = await getTenant(slug);

        if (!tenant) {
            return NextResponse.json({ error: "Tenant não encontrado." }, { status: 404 });
        }

        const result = await db.query(
            `
            SELECT
                id,
                name,
                photo_url AS "photoUrl",
                job_title AS "jobTitle",
                login,
                password,
                type,
                attendant,
                availability,
                active,
                created_at AS "createdAt",
                updated_at AS "updatedAt"
            FROM team_members
            WHERE tenant_id = $1
              AND ($2::boolean = false OR attendant = true)
            ORDER BY created_at DESC
            `,
            [tenant.id, onlyAttendants]
        );

        return NextResponse.json({
            ok: true,
            members: result.rows,
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json(
            { error: "Erro ao carregar equipe." },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest, context: Context) {
    const client = await db.connect();

    try {
        const { slug } = await context.params;
        const tenant = await getTenant(slug);

        if (!tenant) {
            return NextResponse.json({ error: "Tenant não encontrado." }, { status: 404 });
        }

        const teamLimit = getTeamLimitFromTenant(tenant);
        if (teamLimit) {
            const currentCount = await countTeamMembers(client, tenant.id);
            if (currentCount >= teamLimit) {
                return NextResponse.json(
                    {
                        error: `Limite de equipe atingido. Seu plano permite até ${teamLimit} profissional(is).`,
                    },
                    { status: 403 }
                );
            }
        }

        const body = await req.json();

        const name = normalize(body.name);
        const photoUrl = normalize(body.photoUrl);
        const jobTitle = normalize(body.jobTitle);
        const login = normalize(body.login);
        const password = normalize(body.password);
        const type = normalizeAccessType(body.type);
        const active = body.active !== false;
        const attendant = body.attendant === true;
        const availability = attendant ? normalizeAvailability(body.availability) : null;

        if (!name) {
            return NextResponse.json({ error: "Informe o nome." }, { status: 400 });
        }

        if (!jobTitle) {
            return NextResponse.json({ error: "Informe o cargo." }, { status: 400 });
        }

        if (!login) {
            return NextResponse.json({ error: "Informe o login." }, { status: 400 });
        }

        if (!password) {
            return NextResponse.json({ error: "Informe a senha." }, { status: 400 });
        }

        const duplicatedLogin = await client.query(
            `
            SELECT id
            FROM team_members
            WHERE tenant_id = $1
              AND LOWER(login) = LOWER($2)
            LIMIT 1
            `,
            [tenant.id, login]
        );

        if (duplicatedLogin.rows.length > 0) {
            return NextResponse.json(
                { error: "Já existe um membro da equipe com esse login." },
                { status: 400 }
            );
        }

        const id = randomUUID();

        const result = await client.query(
            `
            INSERT INTO team_members (
                id,
                tenant_id,
                name,
                photo_url,
                job_title,
                login,
                password,
                type,
                active,
                attendant,
                availability,
                created_at,
                updated_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW())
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
                id,
                tenant.id,
                name,
                photoUrl,
                jobTitle,
                login,
                password,
                type,
                active,
                attendant,
                availability ? JSON.stringify(availability) : null,
            ]
        );

        return NextResponse.json({
            ok: true,
            member: result.rows[0],
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json(
            { error: "Erro ao criar profissional." },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}