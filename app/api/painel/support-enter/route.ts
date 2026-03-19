import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMasterSession } from "@/lib/auth-master";
import { createPainelSession } from "@/lib/painel-auth";

type SupportEnterPayload = {
    slug?: string;
};

function normalize(value: unknown) {
    return String(value ?? "").trim();
}

export async function POST(req: NextRequest) {
    try {
        const masterSession = await getMasterSession();

        if (!masterSession) {
            return NextResponse.json(
                { error: "Acesso negado." },
                { status: 401 }
            );
        }

        const body = (await req.json().catch(() => null)) as SupportEnterPayload | null;
        const slug = normalize(body?.slug);

        if (!slug) {
            return NextResponse.json(
                { error: "Slug do cliente é obrigatório." },
                { status: 400 }
            );
        }

        const tenantResult = await db.query(
            `
            SELECT
                id,
                name,
                slug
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

        await createPainelSession({
            memberId: String(masterSession.id),
            tenantId: String(tenant.id),
            slug: String(tenant.slug),
            name: String(masterSession.name || "Master TimeFlow"),
            login: String(masterSession.login || "master"),
            role: "admin",
            type: "master",
        });

        return NextResponse.json({
            ok: true,
            redirect: `/painel/${encodeURIComponent(String(tenant.slug))}/inicio/dashboard`,
        });
    } catch (error: any) {
        console.error("POST /api/painel/support-enter error:", error);

        return NextResponse.json(
            {
                error: "Erro ao entrar no painel do cliente.",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}