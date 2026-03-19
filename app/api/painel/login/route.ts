import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createPainelSession } from "@/lib/painel-auth";

type LoginPayload = {
    slug?: string;
    login?: string;
    password?: string;
};

function normalize(value: unknown) {
    return String(value ?? "").trim();
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as LoginPayload;

        const slug = normalize(body.slug);
        const login = normalize(body.login);
        const password = normalize(body.password);

        if (!slug) {
            return NextResponse.json(
                { error: "Slug do cliente não informado." },
                { status: 400 }
            );
        }

        if (!login) {
            return NextResponse.json(
                { error: "Informe o login." },
                { status: 400 }
            );
        }

        if (!password) {
            return NextResponse.json(
                { error: "Informe a senha." },
                { status: 400 }
            );
        }

        const tenantResult = await db.query(
            `
            SELECT id, slug, name
            FROM "Tenant"
            WHERE slug = $1
            LIMIT 1
            `,
            [slug]
        );

        if (tenantResult.rows.length === 0) {
            return NextResponse.json(
                { error: "Cliente não encontrado." },
                { status: 404 }
            );
        }

        const tenant = tenantResult.rows[0];

        const memberResult = await db.query(
            `
            SELECT
                id,
                tenant_id AS "tenantId",
                name,
                login,
                password,
                role,
                type,
                active,
                photo_url AS "photoUrl"
            FROM team_members
            WHERE tenant_id = $1
              AND login = $2
            LIMIT 1
            `,
            [tenant.id, login]
        );

        if (memberResult.rows.length === 0) {
            return NextResponse.json(
                { error: "Login ou senha inválidos." },
                { status: 401 }
            );
        }

        const member = memberResult.rows[0];

        if (!member.active) {
            return NextResponse.json(
                { error: "Usuário desativado." },
                { status: 403 }
            );
        }

        if (member.password !== password) {
            return NextResponse.json(
                { error: "Login ou senha inválidos." },
                { status: 401 }
            );
        }

        await createPainelSession({
            memberId: String(member.id),
            tenantId: String(member.tenantId),
            slug: String(tenant.slug),
            name: String(member.name ?? ""),
            login: String(member.login ?? ""),
            role: member.role,
            type: member.type,
            photoUrl: String(member.photoUrl ?? ""),
        });

        return NextResponse.json({
            ok: true,
            member: {
                id: member.id,
                name: member.name,
                role: member.role,
                type: member.type,
                photoUrl: member.photoUrl ?? "",
            },
            tenant: {
                id: tenant.id,
                slug: tenant.slug,
                name: tenant.name,
            },
        });
    } catch (error: any) {
        console.error("POST /api/painel/login error:", error);

        return NextResponse.json(
            {
                error: "Erro ao realizar login.",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}