import React from "react";
import { redirect } from "next/navigation";
import PainelShell from "./PainelShell";
import { requirePainelTenantAccess } from "@/lib/painel-auth";

type LayoutProps = {
    children: React.ReactNode;
    params: Promise<{
        slug: string;
    }>;
};

export default async function PainelSlugLayout({
    children,
    params,
}: LayoutProps) {
    const { slug } = await params;

    const safeSlug = String(slug ?? "").trim();

    if (!safeSlug) {
        redirect("/painel/login");
    }

    const access = await requirePainelTenantAccess(safeSlug);

    if (!access.ok || !access.session) {
        redirect("/painel/login");
    }

    const session = access.session;

    return (
        <PainelShell
            slug={safeSlug}
            session={{
                memberId: session.memberId,
                tenantId: session.tenantId,
                slug: session.slug,
                name: session.name,
                login: session.login,
                role: session.role,
                type: session.type,
                photoUrl: String(session.photoUrl ?? ""),
            }}
        >
            {children}
        </PainelShell>
    );
}