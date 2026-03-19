import { NextRequest, NextResponse } from "next/server";
import { verifyUser } from "@/lib/auth";
import { createSession } from "@/lib/session";

export async function POST(req: NextRequest) {
    try {
        const { email, password } = await req.json();

        if (!email || !password) {
            return NextResponse.json(
                { error: "Email e senha são obrigatórios." },
                { status: 400 }
            );
        }

        const user = await verifyUser(email, password);

        if (!user) {
            return NextResponse.json(
                { error: "Credenciais inválidas." },
                { status: 401 }
            );
        }

        if (!user.is_active) {
            return NextResponse.json(
                { error: "Usuário desativado." },
                { status: 403 }
            );
        }

        await createSession(user);

        return NextResponse.json({
            ok: true,
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
            },
        });
    } catch (error) {
        console.error(error);

        return NextResponse.json(
            { error: "Erro ao fazer login." },
            { status: 500 }
        );
    }
}