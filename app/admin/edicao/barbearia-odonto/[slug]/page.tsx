import EditorBase from "@/app/admin/edicao/_components/EditorBase";
import { barbeariaOdontoWidgetEditors } from "@/app/admin/edicao/_components/barbeariaOdontoWidgetEditors";

export const dynamic = "force-dynamic";

type ParamsLike = { slug: string } | Promise<{ slug: string }>;

export default async function Page({ params }: { params: ParamsLike }) {
    const p = await Promise.resolve(params);
    const slug = String(p?.slug ?? "").trim();

    const schema = {
        slug,
        segmento: "barbearia-odonto",
        businessType: "BARBEARIA",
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
            "assinatura_tabs",
            "profissional_com_foto",
            "servico_com_valor",
            "calendario",
        ],
    } as const;

    return <EditorBase schema={schema as any} widgetEditors={barbeariaOdontoWidgetEditors as any} />;
}