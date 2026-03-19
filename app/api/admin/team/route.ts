import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMasterSession } from "@/lib/auth-master";
import { hashTeamPassword } from "@/lib/admin-team-auth";

type TeamRole = "tecnico" | "vendedor" | "gerente";

type TeamPermissions = {
    inicio?: boolean;
    indicadores?: boolean;
    clientes?: boolean;
    equipe?: boolean;
    comissoes?: boolean;
};

function normalizeRole(role: unknown): TeamRole {
    const value = String(role || "").toLowerCase().trim();
    if (value === "tecnico" || value === "vendedor" || value === "gerente") return value;
    return "tecnico";
}

function normalizePermissions(input: unknown): TeamPermissions {
    const raw = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};

    return {
        inicio: Boolean(raw.inicio),
        indicadores: Boolean(raw.indicadores),
        clientes: Boolean(raw.clientes),
        equipe: Boolean(raw.equipe),
        comissoes: Boolean(raw.comissoes),
    };
}

function mapMember(row: any) {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        login: row.login,
        role: row.role,
        commissionEnabled: row.commission_enabled,
        commissionPercent: Number(row.commission_percent ?? 0),
        permissionsJson: row.permissions_json ?? {},
        isActive: row.is_active,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

export async function GET() {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const result = await db.query(
            `
            select
              id,
              name,
              email,
              login,
              role,
              commission_enabled,
              commission_percent,
              permissions_json,
              is_active,
              created_at,
              updated_at
            from admin_team_members
            order by created_at desc
            `
        );

        return NextResponse.json({
            ok: true,
            members: result.rows.map(mapMember),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_LIST_TEAM" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const body = await req.json().catch(() => ({}));

        const name = String(body?.name || "").trim();
        const email = String(body?.email || "").trim().toLowerCase();
        const login = String(body?.login || "").trim().toLowerCase();
        const password = String(body?.password || "");
        const role = normalizeRole(body?.role);

        const commissionEnabled = Boolean(body?.commissionEnabled);
        const commissionPercent = commissionEnabled
            ? Number(String(body?.commissionPercent ?? 0).replace(",", "."))
            : 0;

        const permissionsJson = normalizePermissions(body?.permissionsJson);
        const isActive = body?.isActive !== false;

        if (!name) {
            return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
        }

        if (!email) {
            return NextResponse.json({ error: "EMAIL_REQUIRED" }, { status: 400 });
        }

        if (!login) {
            return NextResponse.json({ error: "LOGIN_REQUIRED" }, { status: 400 });
        }

        if (!password || password.length < 4) {
            return NextResponse.json({ error: "PASSWORD_TOO_SHORT" }, { status: 400 });
        }

        if (!Number.isFinite(commissionPercent) || commissionPercent < 0) {
            return NextResponse.json({ error: "INVALID_COMMISSION_PERCENT" }, { status: 400 });
        }

        const existing = await db.query(
            `
            select id
            from admin_team_members
            where login = $1 or email = $2
            limit 1
            `,
            [login, email]
        );

        if ((existing.rowCount ?? 0) > 0) {
            return NextResponse.json(
                { error: "LOGIN_OR_EMAIL_ALREADY_EXISTS" },
                { status: 409 }
            );
        }

        const passwordHash = await hashTeamPassword(password);

        const insert = await db.query(
            `
            insert into admin_team_members (
              name,
              email,
              login,
              password_hash,
              role,
              commission_enabled,
              commission_percent,
              permissions_json,
              is_active
            )
            values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)
            returning
              id,
              name,
              email,
              login,
              role,
              commission_enabled,
              commission_percent,
              permissions_json,
              is_active,
              created_at,
              updated_at
            `,
            [
                name,
                email,
                login,
                passwordHash,
                role,
                commissionEnabled,
                commissionPercent,
                JSON.stringify(permissionsJson),
                isActive,
            ]
        );

        return NextResponse.json({
            ok: true,
            member: mapMember(insert.rows[0]),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_CREATE_TEAM_MEMBER" },
            { status: 500 }
        );
    }
}