import Link from "next/link";
import { getTenantBySlug } from "@/data/demoTenants";

export default async function TenantHome({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    const tenant = getTenantBySlug(slug);

    if (!tenant) {
        return (
            <div style={{ borderRadius: 16, background: "rgba(31, 10, 10, 0.06)", padding: 16 }}>
                <h1 style={{ margin: 0 }}>Cliente não encontrado</h1>
                <p style={{ opacity: 0.8 }}>Não existe configuração para: {slug}</p>
            </div>
        );
    }


    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={{ borderRadius: 16, background: "rgba(255,255,255,0.06)", padding: 16 }}>
                <div style={{ fontWeight: 800, color: tenant.theme.primary }}>{tenant.theme.logoText}</div>
                <h1 style={{ margin: "10px 0 0 0" }}>{tenant.theme.topImageTitle}</h1>
                <p style={{ opacity: 0.8 }}>
                    Segmento: <b>{tenant.segmento}</b>
                </p>

                <Link href={`/t/${slug}/booking`} style={{ color: tenant.theme.primary, fontWeight: 800 }}>
                    Ir para agendamento →
                </Link>
            </div>
        </div>
    );
}