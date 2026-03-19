import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createMasterSession } from "@/lib/auth-master";

type MasterLoginPayload = {
    login?: string;
    password?: string;
};

function normalize(value: unknown) {
    return String(value ?? "").trim();
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as MasterLoginPayload;

        const login = normalize(body.login);
        const password = normalize(body.password);

        if (!login) {
            return NextResponse.json(
                { error: "Informe o login master." },
                { status: 400 }
            );
        }

        if (!password) {
            return NextResponse.json(
                { error: "Informe a senha master." },
                { status: 400 }
            );
        }

        const result = await db.query(
            `
            SELECT
                id,
                name,
                email,
                login,
                password,
                active
            FROM master_users
            WHERE login = $1
            LIMIT 1
            `,
            [login]
        );

        if (result.rows.length === 0) {
            return NextResponse.json(
                { error: "Login ou senha inválidos." },
                { status: 401 }
            );
        }

        const master = result.rows[0];

        if (!master.active) {
            return NextResponse.json(
                { error: "Usuário master desativado." },
                { status: 403 }
            );
        }

        if (String(master.password) !== password) {
            return NextResponse.json(
                { error: "Login ou senha inválidos." },
                { status: 401 }
            );
        }

        await createMasterSession({
            id: String(master.id),
            name: String(master.name),
            email: String(master.email ?? ""),
            login: String(master.login),
            active: Boolean(master.active),
            type: "master",
        });

        return NextResponse.json({
            ok: true,
            master: {
                id: master.id,
                name: master.name,
                email: master.email,
                login: master.login,
                role: "admin",
                type: "master",
            },
        });
    } catch (error: any) {
        console.error("POST /api/painel/master-login error:", error);

        return NextResponse.json(
            {
                error: "Erro ao realizar login master.",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}