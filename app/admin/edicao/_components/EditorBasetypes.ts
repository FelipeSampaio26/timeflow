import type { TenantConfig, Widget } from "@/data/demoTenants";

export type TenantBusinessType = "BARBEARIA" | "SALAO" | "ODONTO" | "ESPACO_FESTAS";

export type BrandState = {
    logoUrl: string | null;
    bgUrl: string | null;
    primaryColor: string | null;
    logoX: number | null;
    logoY: number | null;
    logoSize: number | null;
};

export type ThemeColors = {
    primary: string;
    text: string;
    title: string;
    secondary: string;
    choicePay: string;
    calendar: {
        number: string;
        selected: string;
    };
};

export type CustomerFields = {
    cpfRequired: boolean;
    emailRequired: boolean;
};

export type SliderConfig = {
    images: string[];
    intervalMs: number;
    fadeMs: number;
};

export type TermsConfig = {
    title: string;
    text: string;
};

export type SocialsConfig = {
    instagram: string;
    tiktok: string;
};

export type LocationConfig = {
    address: string;
    mapsUrl: string;
};

export type NotificationsConfig = {
    ownerEmail: string;
    ownerWhatsapp: string;
    confirmationMessage: string;
};

export type TextWidgetConfig = {
    mode: "title" | "text";
    content: string;
    align?: "left" | "center";
};

// 👇 EditorWidget (comuns + qualquer Widget existente no seu demoTenants)
export type EditorWidget = Widget | "texto";

export type EditorSchema = {
    slug: string;
    defaultTenantName?: string;

    // Segmento que será salvo no JSON + businessType no payload
    segmento: string; // ex: "barbearia" | "odonto" | "salao" | "casa_festas"
    businessType: TenantBusinessType;

    // Widgets que este editor permite adicionar na página
    availableWidgets: EditorWidget[];
};

export type CommonState = {
    config: TenantConfig;
    brand: BrandState;
    themeColors: ThemeColors;
    customerFields: CustomerFields;
    slider: SliderConfig;
    terms: TermsConfig;
    socials: SocialsConfig;
    location: LocationConfig;
    notifications: NotificationsConfig;
    textWidget: TextWidgetConfig;
    siteConfigJson: any;
};

export type WidgetEditorProps = {
    state: CommonState;
    setState: React.Dispatch<React.SetStateAction<CommonState>>;
};

export type WidgetEditorsMap = Partial<Record<EditorWidget, React.FC<WidgetEditorProps>>>;

export type EditorBaseProps = {
    schema: EditorSchema;
    widgetEditors: WidgetEditorsMap;
};