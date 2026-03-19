export type Segmento = "barbearia" | "salao" | "casa_festas" | "odonto";

export type Widget =
    | "profissional_com_foto"
    | "servico_com_valor"
    | "calendario"
    | "dados_pessoais"
    | "slider_imagens"
    | "termo"
    | "redes_sociais"
    | "pagamento"
    | "localizacao"
    | "espaco_festivo"
    | "acomodacoes"
    | "texto"
    | "assinatura_tabs"
    | "salao_beleza";

export type TenantConfig = {
    slug: string;
    nome: string;
    segmento: Segmento;

    theme: {
        primary: string;
        background: string;
        logoText?: string;
        topImageTitle?: string;
    };

    // ✅ calendário configurável (intervalo + jornada + lead)
    calendar?: {
        intervalMinutes?: number;
        morningStart?: string;
        morningEnd?: string;
        afternoonStart?: string;
        afternoonEnd?: string;
        leadMinutes?: number;
        gapMinutes?: number; // ✅ novo: respiro entre agendamentos (default 15)
    };

    bookingFlow: {
        pages: Array<{
            title: string;
            widgets: Widget[];
        }>;
    };
};

export const DEMO_TENANTS: TenantConfig[] = [
    {
        slug: "cliente-teste",
        nome: "Cliente Teste Barber",
        segmento: "barbearia",
        theme: {
            primary: "#22c55e",
            background: "#0a0f0d",
            logoText: "Cliente Teste",
            topImageTitle: "Agende seu horário",
        },
        calendar: {
            intervalMinutes: 60,
            morningStart: "09:00",
            morningEnd: "12:00",
            afternoonStart: "13:00",
            afternoonEnd: "18:00",
            leadMinutes: 10,
            gapMinutes: 15,
        },
        bookingFlow: {
            pages: [
                {
                    title: "Escolhas",
                    widgets: ["profissional_com_foto", "servico_com_valor"],
                },
                {
                    title: "Data e horário",
                    widgets: ["calendario"],
                },
                {
                    title: "Seus dados",
                    widgets: ["dados_pessoais", "termo", "redes_sociais", "pagamento"],
                },
            ],
        },
    },

    // 🔥 exemplo para espaço de festas (placeholder de fluxo)
    {
        slug: "espaco-demo",
        nome: "Espaço Sunset",
        segmento: "casa_festas",
        theme: {
            primary: "#f59e0b",
            background: "#0b0f1a",
            logoText: "Espaço Sunset",
            topImageTitle: "Reserve sua data",
        },
        calendar: { intervalMinutes: 60, gapMinutes: 15 },
        bookingFlow: {
            pages: [
                { title: "Espaço", widgets: ["espaco_festivo"] },
                { title: "Datas", widgets: ["calendario"] },
                { title: "Seus dados", widgets: ["dados_pessoais", "termo", "pagamento", "localizacao"] },
            ],
        },
    },
];

export function getTenantBySlug(slug: string): TenantConfig | null {
    return DEMO_TENANTS.find((t) => t.slug === slug) ?? null;
}