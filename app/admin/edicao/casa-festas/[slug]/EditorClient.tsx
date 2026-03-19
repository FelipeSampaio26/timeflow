"use client";

import EditorBaseCasaFestas from "@/app/admin/edicao/_components/EditorBaseCasaFestas";
import { commonWidgetEditors } from "@/app/admin/edicao/_components/commonWidgetEditors";
import { casaFestasWidgetEditors } from "@/app/admin/edicao/_components/casaFestasWidgetEditors";

export default function EditorClient({ slug }: { slug: string }) {
    const schema = {
        slug,
        segmento: "casa-festas",
        businessType: "ESPACO_FESTAS",
        defaultTenantName: "Novo cliente",
        availableWidgets: [
            "espaco_festivo",
            "acomodacoes",
            "dados_pessoais",
            "texto",
            "slider_imagens",
            "termo",
            "redes_sociais",
            "pagamento",
            "localizacao",
        ],
    } as const;

    return (
        <EditorBaseCasaFestas
            schema={schema as any}
            widgetEditors={
                {
                    ...commonWidgetEditors,
                    ...casaFestasWidgetEditors,
                } as any
            }
        />
    );
}