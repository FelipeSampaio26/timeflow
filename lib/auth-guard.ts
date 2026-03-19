import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import type { PanelRole, SessionUser } from "@/lib/permissions";

type GuardSuccess = {
    ok: true;
    user: SessionUser;
};

type GuardError = {
    ok: false;
    response: NextResponse;
};

export async function requireUserApi(): Promise<GuardSuccess | GuardError> {
    const user = await getSession();

    if (!user) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Não autenticado." },
                { status: 401 }
            ),
        };
    }

    return {
        ok: true,
        user,
    };
}

export async function requireRoleApi(
    roles: PanelRole[]
): Promise<GuardSuccess | GuardError> {
    const user = await getSession();

    if (!user) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Não autenticado." },
                { status: 401 }
            ),
        };
    }

    if (!roles.includes(user.role)) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Sem permissão para acessar este recurso." },
                { status: 403 }
            ),
        };
    }

    return {
        ok: true,
        user,
    };
}

export async function requireUserPage(): Promise<SessionUser> {
    const user = await getSession();

    if (!user) {
        redirect("/login");
    }

    return user;
}

export async function requireRolePage(
    roles: PanelRole[],
    fallbackPath = "/login"
): Promise<SessionUser> {
    const user = await getSession();

    if (!user) {
        redirect("/login");
    }

    if (!roles.includes(user.role)) {
        redirect(fallbackPath);
    }

    return user;
}