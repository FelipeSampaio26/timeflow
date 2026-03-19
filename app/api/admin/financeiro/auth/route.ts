import { NextResponse } from "next/server";

export async function POST(req: Request) {
    const body = await req.json().catch(() => ({}));
    const senha = String(body?.senha ?? "").trim();

    const expected =
        String(process.env.FINANCEIRO_PASSWORD ?? "").trim() ||
        String(process.env.NEXT_PUBLIC_FINANCEIRO_PASSWORD ?? "").trim() ||
        "timeflow123";

    if (!senha || senha !== expected) {
        return NextResponse.json({ ok: false, error: "SENHA_INVALIDA" }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true });

    // Cookie httpOnly: não dá pra “forjar” via JS
    res.cookies.set("timeflow_fin_ok", "1", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 6, // 6 horas
    });

    return res;
}

export async function DELETE() {
    const res = NextResponse.json({ ok: true });
    res.cookies.set("timeflow_fin_ok", "0", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 0,
    });
    return res;
}