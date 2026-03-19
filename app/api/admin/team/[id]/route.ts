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

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const { id } = await context.params;
        const body = await req.json().catch(() => ({}));

        const currentResult = await db.query(
            `
            select *
            from admin_team_members
            where id = $1
            limit 1
            `,
            [id]
        );

        if ((currentResult.rowCount ?? 0) === 0) {
            return NextResponse.json({ error: "MEMBER_NOT_FOUND" }, { status: 404 });
        }

        const current = currentResult.rows[0];

        const name = body?.name !== undefined ? String(body.name || "").trim() : current.name;
        const email =
            body?.email !== undefined
                ? String(body.email || "").trim().toLowerCase()
                : current.email;
        const login =
            body?.login !== undefined
                ? String(body.login || "").trim().toLowerCase()
                : current.login;

        const role =
            body?.role !== undefined ? normalizeRole(body.role) : (current.role as TeamRole);

        const commissionEnabled =
            body?.commissionEnabled !== undefined
                ? Boolean(body.commissionEnabled)
                : current.commission_enabled;

        const commissionPercent =
            body?.commissionPercent !== undefined
                ? Number(String(body.commissionPercent ?? 0).replace(",", "."))
                : Number(current.commission_percent ?? 0);

        const permissionsJson =
            body?.permissionsJson !== undefined
                ? normalizePermissions(body.permissionsJson)
                : current.permissions_json ?? {};

        const isActive =
            body?.isActive !== undefined ? Boolean(body.isActive) : current.is_active;

        if (!name) {
            return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
        }

        if (!email) {
            return NextResponse.json({ error: "EMAIL_REQUIRED" }, { status: 400 });
        }

        if (!login) {
            return NextResponse.json({ error: "LOGIN_REQUIRED" }, { status: 400 });
        }

        if (!Number.isFinite(commissionPercent) || commissionPercent < 0) {
            return NextResponse.json({ error: "INVALID_COMMISSION_PERCENT" }, { status: 400 });
        }

        const duplicate = await db.query(
            `
            select id
            from admin_team_members
            where (login = $1 or email = $2)
              and id <> $3
            limit 1
            `,
            [login, email, id]
        );

        if ((duplicate.rowCount ?? 0) > 0) {
            return NextResponse.json(
                { error: "LOGIN_OR_EMAIL_ALREADY_EXISTS" },
                { status: 409 }
            );
        }

        let passwordHash = current.password_hash;
        if (body?.password !== undefined && String(body.password).trim()) {
            const rawPassword = String(body.password);
            if (rawPassword.length < 4) {
                return NextResponse.json({ error: "PASSWORD_TOO_SHORT" }, { status: 400 });
            }
            passwordHash = await hashTeamPassword(rawPassword);
        }

        const update = await db.query(
            `
            update admin_team_members
            set
              name = $2,
              email = $3,
              login = $4,
              password_hash = $5,
              role = $6,
              commission_enabled = $7,
              commission_percent = $8,
              permissions_json = $9::jsonb,
              is_active = $10,
              updated_at = now()
            where id = $1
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
                id,
                name,
                email,
                login,
                passwordHash,
                role,
                commissionEnabled,
                commissionEnabled ? commissionPercent : 0,
                JSON.stringify(permissionsJson),
                isActive,
            ]
        );

        return NextResponse.json({
            ok: true,
            member: mapMember(update.rows[0]),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_UPDATE_TEAM_MEMBER" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    _req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const { id } = await context.params;

        const hasCommissions = await db.query(
            `
            select id
            from admin_commissions
            where member_id = $1
            limit 1
            `,
            [id]
        );

        if ((hasCommissions.rowCount ?? 0) > 0) {
            return NextResponse.json(
                { error: "MEMBER_HAS_COMMISSIONS_USE_DEACTIVATE" },
                { status: 409 }
            );
        }

        const deleted = await db.query(
            `
            delete from admin_team_members
            where id = $1
            returning id
            `,
            [id]
        );

        if ((deleted.rowCount ?? 0) === 0) {
            return NextResponse.json({ error: "MEMBER_NOT_FOUND" }, { status: 404 });
        }

        return NextResponse.json({ ok: true });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_DELETE_TEAM_MEMBER" },
            { status: 500 }
        );
    }
}