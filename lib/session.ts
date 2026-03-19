import { cookies } from "next/headers";

const SESSION_COOKIE = "timeflow_session";

type SessionUser = {
    userId: string;
    tenantId: string;
    role: "super_admin" | "tenant_admin" | "barber";
};

export async function createSession(user: any) {
    const cookieStore = await cookies();

    const payload: SessionUser = {
        userId: user.id,
        tenantId: user.tenant_id,
        role: user.role,
    };

    cookieStore.set(SESSION_COOKIE, JSON.stringify(payload), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
    });
}

export async function getSession(): Promise<SessionUser | null> {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(SESSION_COOKIE);

    if (!cookie?.value) return null;

    try {
        return JSON.parse(cookie.value) as SessionUser;
    } catch {
        return null;
    }
}

export async function destroySession() {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE);
}