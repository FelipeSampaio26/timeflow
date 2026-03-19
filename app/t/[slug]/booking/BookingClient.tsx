"use client";

import { useEffect, useState } from "react";
import BookingClientBarbeariaOdonto from "./_components/BookingClientBarbeariaOdonto";
import BookingClientCasaFestas from "./_components/BookingClientCasaFestas";
import BookingClientSalao from "./_components/BookingClientSalao";

function normalizeSegmento(input: any): "barbearia-odonto" | "casa-festas" | "salao" {
    const raw = String(input ?? "").toLowerCase().trim();
    if (raw.includes("casa") || raw.includes("festa")) return "casa-festas";
    if (raw.includes("sala")) return "salao";
    return "barbearia-odonto";
}

export default function BookingClient({ slug }: { slug: string }) {
    const [segmento, setSegmento] = useState<"barbearia-odonto" | "casa-festas" | "salao">("barbearia-odonto");

    useEffect(() => {
        let alive = true;

        (async () => {
            try {
                const res = await fetch(`/api/public/tenant/${encodeURIComponent(slug)}`, { cache: "no-store" });
                const data = await res.json().catch(() => null);
                const seg = data?.tenant?.siteConfigJson?.segmento;
                if (alive) setSegmento(normalizeSegmento(seg));
            } catch {
                // fallback padrão
            }
        })();

        return () => {
            alive = false;
        };
    }, [slug]);

    if (segmento === "casa-festas") return <BookingClientCasaFestas slug={slug} />;
    if (segmento === "salao") return <BookingClientSalao slug={slug} />;
    return <BookingClientBarbeariaOdonto slug={slug} />;
}