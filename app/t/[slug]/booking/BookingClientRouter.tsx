"use client";

import { useEffect, useMemo, useState } from "react";

import BookingClientBarbeariaOdonto from "./_components/BookingClientBarbeariaOdonto";
import BookingClientCasaFestas from "./_components/BookingClientCasaFestas";
import BookingClientSalao from "./_components/BookingClientSalao";
import BookingCustomerGate from "./_components/BookingCustomerGate";

type Segmento = "barbearia-odonto" | "casa-festas" | "salao";

type PublicTenantResponse = {
    tenant?: {
        siteConfigJson?: any;
        segmento?: string;
    };
};

type CustomerRecord = {
    id: string;
    tenantSlug: string;
    fullName: string;
    cpf: string;
    email?: string | null;
    phone?: string | null;
    birthDate?: string | null;
    address?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
};

function normalizeSegmento(raw: any): Segmento {
    const seg = String(raw ?? "")
        .toLowerCase()
        .trim();

    if (seg.includes("festa")) return "casa-festas";
    if (seg.includes("salao") || seg.includes("salão")) return "salao";
    return "barbearia-odonto";
}

function getCustomerStorageKey(slug: string) {
    return `timeflow:customer:${slug}`;
}

function safeParseCustomer(raw: string | null): CustomerRecord | null {
    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        if (!parsed.cpf) return null;
        return parsed as CustomerRecord;
    } catch {
        return null;
    }
}

export default function BookingClientRouter({ slug }: { slug: string }) {
    const [segmento, setSegmento] = useState<Segmento | null>(null);
    const [tenantSite, setTenantSite] = useState<any>(null);
    const [loadingTenant, setLoadingTenant] = useState(true);

    const [customerReady, setCustomerReady] = useState(false);
    const [customer, setCustomer] = useState<CustomerRecord | null>(null);

    useEffect(() => {
        let alive = true;

        async function load() {
            setLoadingTenant(true);

            try {
                const res = await fetch(`/api/public/tenant/${slug}`, {
                    cache: "no-store",
                });

                const data = (await res.json().catch(() => null)) as PublicTenantResponse | null;

                const site = data?.tenant?.siteConfigJson ?? {};
                const seg =
                    site?.segmento ||
                    site?.businessType ||
                    data?.tenant?.segmento ||
                    "barbearia-odonto";

                if (!alive) return;

                setTenantSite(site);
                setSegmento(normalizeSegmento(seg));
            } catch {
                if (!alive) return;
                setTenantSite(null);
                setSegmento("barbearia-odonto");
            } finally {
                if (alive) setLoadingTenant(false);
            }
        }

        load();

        return () => {
            alive = false;
        };
    }, [slug]);

    const customerGateEnabled = useMemo(() => {
        const site = tenantSite ?? {};

        return Boolean(
            site?.customerPortal?.enabled === true ||
            site?.customerGate?.enabled === true ||
            site?.customerLogin?.enabled === true ||
            site?.clientes?.enabled === true ||
            site?.cadastro_clientes?.enabled === true
        );
    }, [tenantSite]);

    useEffect(() => {
        if (loadingTenant) return;

        // Se não estiver habilitado, libera direto
        if (!customerGateEnabled) {
            setCustomerReady(true);
            setCustomer(null);
            return;
        }

        // Se estiver habilitado, tenta recuperar do storage
        const saved = safeParseCustomer(
            typeof window !== "undefined"
                ? localStorage.getItem(getCustomerStorageKey(slug))
                : null
        );

        if (saved) {
            setCustomer(saved);
            setCustomerReady(true);
            return;
        }

        setCustomer(null);
        setCustomerReady(false);
    }, [slug, loadingTenant, customerGateEnabled]);

    function handleCustomerSuccess(foundCustomer: CustomerRecord) {
        setCustomer(foundCustomer);
        setCustomerReady(true);

        if (typeof window !== "undefined") {
            localStorage.setItem(
                getCustomerStorageKey(slug),
                JSON.stringify(foundCustomer)
            );
        }
    }

    if (loadingTenant || !segmento) {
        return (
            <div style={{ padding: 20, color: "white" }}>
                Carregando booking para: <b>{slug}</b>
            </div>
        );
    }

    // Se o gate estiver ativo e ainda não tiver cliente validado, trava aqui
    if (customerGateEnabled && !customerReady) {
        return (
            <BookingCustomerGate
                slug={slug}
                onSuccess={handleCustomerSuccess}
            />
        );
    }

    if (segmento === "casa-festas") {
        return <BookingClientCasaFestas slug={slug} />;
    }

    if (segmento === "salao") {
        return <BookingClientSalao slug={slug} />;
    }

    return (
        <BookingClientBarbeariaOdonto
            slug={slug}
            customer={customer}
        />
    );
}