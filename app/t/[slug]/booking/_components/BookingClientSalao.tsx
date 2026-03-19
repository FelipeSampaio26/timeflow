"use client";

import BookingClientBase from "./BookingClientBase";
import type { WidgetRegistry } from "./BookingClientBase";

const registry: WidgetRegistry = {
    // comuns
    slider_imagens: () => null,
    termo: () => null,
    redes_sociais: () => null,
    pagamento: () => null,
    localizacao: () => null,
    texto: () => null,
    dados_pessoais: () => null,
    calendario: () => null,

    // próprios
    salao_beleza: () => null,
    profissional_com_foto: () => null,
};

export default function BookingClientSalao({ slug }: { slug: string }) {
    return <BookingClientBase schema={{ slug, segmento: "salao", businessType: "SALAO" }} widgetRegistry={registry} />;
}