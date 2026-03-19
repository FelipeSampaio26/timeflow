import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const MASTER_SESSION_COOKIE = "timeflow_master_session";
const PAINEL_SESSION_COOKIE = "timeflow_painel_session";

function hasMasterSession(req: NextRequest) {
    return !!req.cookies.get(MASTER_SESSION_COOKIE)?.value;
}

function hasPainelSession(req: NextRequest) {
    return !!req.cookies.get(PAINEL_SESSION_COOKIE)?.value;
}

export function middleware(req: NextRequest) {
    const pathname = req.nextUrl.pathname;

    // Ignora internals do Next, arquivos estáticos e assets
    if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/favicon") ||
        pathname.includes(".")
    ) {
        return NextResponse.next();
    }

    // =========================
    // ADMIN MASTER
    // =========================

    // Página de login master
    if (pathname === "/admin/login") {
        if (hasMasterSession(req)) {
            return NextResponse.redirect(new URL("/admin/clientes", req.url));
        }

        return NextResponse.next();
    }

    // Logout do admin deve passar
    if (pathname.startsWith("/admin/logout")) {
        return NextResponse.next();
    }

    // Financeiro mantém sua exceção local se você quiser preservar a tela própria
    if (pathname.startsWith("/admin/financeiro")) {
        const ok = req.cookies.get("timeflow_fin_ok")?.value;

        if (!hasMasterSession(req)) {
            return NextResponse.redirect(new URL("/admin/login", req.url));
        }

        if (ok !== "1") {
            return NextResponse.next();
        }

        return NextResponse.next();
    }

    // Demais rotas do admin
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
        if (!hasMasterSession(req)) {
            return NextResponse.redirect(new URL("/admin/login", req.url));
        }

        return NextResponse.next();
    }

    // =========================
    // PAINEL DO CLIENTE
    // =========================

    // Ao acessar /painel direto, manda para o login do painel
    if (pathname === "/painel") {
        return NextResponse.redirect(new URL("/painel/login", req.url));
    }

    // Página de login do painel
    if (pathname === "/painel/login") {
        return NextResponse.next();
    }

    // Protege qualquer rota interna do painel do cliente
    if (pathname.startsWith("/painel/")) {
        if (!hasPainelSession(req)) {
            return NextResponse.redirect(new URL("/painel/login", req.url));
        }

        return NextResponse.next();
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/admin/:path*", "/painel", "/painel/:path*"],
};