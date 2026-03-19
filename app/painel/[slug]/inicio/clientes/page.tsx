import React from "react";
import { redirect } from "next/navigation";
import { requirePainelTenantAccess } from "@/lib/painel-auth";
import ClientesPageClient from "./ClientesPageClient";

type PageProps = {
    params: Promise<{
        slug: string;
    }>;
};

export default async function PainelClientesPage({ params }: PageProps) {
    const { slug } = await params;

    const access = await requirePainelTenantAccess(slug);

    if (!access.ok || !access.session) {
        redirect("/painel/login");
    }

    return <ClientesPageClient slug={slug} />;
}