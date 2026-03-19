"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";

type ThemeMode = "dark" | "light";
type CommissionType = "service" | "product";
type FilterCommissionType = "all" | CommissionType;

type ProfessionalFilterItem = {
    id: string;
    name: string;
    serviceCommissionPercent: number;
    productCommissionPercent: number;
};

type ReportEntry = {
    referenceId: string;
    commissionType: CommissionType;
    professionalId: string;
    professionalName: string;
    itemId: string;
    itemName: string;
    baseAmount: number;
    commissionPercent: number;
    commissionAmount: number;
    createdAt: string;
};

type GroupedProfessional = {
    professionalId: string;
    professionalName: string;
    serviceTotal: number;
    productTotal: number;
    total: number;
    serviceCount: number;
    productCount: number;
};

type CommissionsReport = {
    tenant: {
        id: string;
        name: string;
        productCommissionEnabled: boolean;
    };
    filters: {
        commissionType: FilterCommissionType;
        professionalId: string;
        dateFrom: string;
        dateTo: string;
        search: string;
    };
    summary: {
        total: number;
        serviceTotal: number;
        productTotal: number;
        serviceCount: number;
        productCount: number;
    };
    professionals: GroupedProfessional[];
    topProfessional: GroupedProfessional | null;
    entries: ReportEntry[];
    filterOptions: {
        professionals: ProfessionalFilterItem[];
    };
};

const EMPTY_REPORT: CommissionsReport = {
    tenant: {
        id: "",
        name: "",
        productCommissionEnabled: false,
    },
    filters: {
        commissionType: "all",
        professionalId: "all",
        dateFrom: "",
        dateTo: "",
        search: "",
    },
    summary: {
        total: 0,
        serviceTotal: 0,
        productTotal: 0,
        serviceCount: 0,
        productCount: 0,
    },
    professionals: [],
    topProfessional: null,
    entries: [],
    filterOptions: {
        professionals: [],
    },
};

const COMMISSION_TYPE_OPTIONS: SelectOption<FilterCommissionType>[] = [
    { label: "Todas", value: "all" },
    { label: "Serviços", value: "service" },
    { label: "Produtos", value: "product" },
];

export default function RelatorioComissoesPage() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [report, setReport] = useState<CommissionsReport>(EMPTY_REPORT);
    const [search, setSearch] = useState("");
    const [commissionType, setCommissionType] =
        useState<FilterCommissionType>("all");
    const [professionalId, setProfessionalId] = useState("all");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const syncTheme = () => {
            const current = document.documentElement.getAttribute("data-theme");
            setTheme(current === "light" ? "light" : "dark");
        };

        syncTheme();

        const observer = new MutationObserver(() => {
            syncTheme();
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });

        return () => observer.disconnect();
    }, []);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const professionalOptions: SelectOption<string>[] = useMemo(() => {
        return [
            { label: "Todos os profissionais", value: "all" },
            ...report.filterOptions.professionals.map((item) => ({
                label: item.name,
                value: item.id,
            })),
        ];
    }, [report.filterOptions.professionals]);

    useEffect(() => {
        if (!slug) return;
        loadReport();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    async function loadReport() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);

            const params = new URLSearchParams();

            if (search.trim()) params.set("search", search.trim());
            if (commissionType !== "all") params.set("commissionType", commissionType);
            if (professionalId !== "all") params.set("professionalId", professionalId);
            if (dateFrom) params.set("dateFrom", dateFrom);
            if (dateTo) params.set("dateTo", dateTo);

            const query = params.toString();
            const url = query
                ? `/api/painel/${encodeURIComponent(slug)}/reports/commissions?${query}`
                : `/api/painel/${encodeURIComponent(slug)}/reports/commissions`;

            const res = await fetch(url, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(
                    data?.details || data?.error || "Erro ao carregar relatório de comissões."
                );
                return;
            }

            setReport(data?.report || EMPTY_REPORT);
            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar relatório de comissões.");
        } finally {
            setIsLoading(false);
        }
    }

    if (!slug) {
        return (
            <div style={{ display: "grid", gap: 18 }}>
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Cliente não encontrado
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 8 }}>
                        Não foi possível identificar o slug deste painel.
                    </div>
                </section>
            </div>
        );
    }

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "end",
                        gap: 14,
                        flexWrap: "wrap",
                    }}
                >
                    <div>
                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                            Relatório de Comissões
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Comissão separada por serviço e por produto, com total por
                            profissional e visão geral do período.
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadReport}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        {isLoading ? "Atualizando..." : "Atualizar relatório"}
                    </button>
                </div>

                {feedback ? (
                    <div
                        style={{
                            marginTop: 16,
                            borderRadius: 14,
                            padding: "12px 14px",
                            background: t.feedbackBg,
                            border: `1px solid ${t.feedbackBorder}`,
                            color: t.feedbackText,
                            fontSize: 14,
                            fontWeight: 700,
                        }}
                    >
                        {feedback}
                    </div>
                ) : null}
            </section>

            <section
                style={{
                    display: "grid",
                    gap: 14,
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                }}
            >
                <MetricCard
                    title="Comissão total"
                    value={moneyBR(report.summary.total)}
                    subtitle="Soma geral"
                    t={t}
                />
                <MetricCard
                    title="Serviços"
                    value={moneyBR(report.summary.serviceTotal)}
                    subtitle={`${report.summary.serviceCount} lançamentos`}
                    t={t}
                    accent="#22c55e"
                />
                <MetricCard
                    title="Produtos"
                    value={moneyBR(report.summary.productTotal)}
                    subtitle={
                        report.tenant.productCommissionEnabled
                            ? `${report.summary.productCount} lançamentos`
                            : "Comissão de produto desativada"
                    }
                    t={t}
                    accent="#f59e0b"
                />
                <MetricCard
                    title="Profissional destaque"
                    value={report.topProfessional?.professionalName || "—"}
                    subtitle={
                        report.topProfessional
                            ? moneyBR(report.topProfessional.total)
                            : "Sem dados ainda"
                    }
                    t={t}
                    accent="#3b82f6"
                />
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div
                    style={{
                        display: "grid",
                        gap: 14,
                        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    }}
                >
                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Buscar</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por profissional ou item"
                            style={inputStyle(t)}
                        />
                    </div>

                    <CustomSelect
                        label="Tipo"
                        value={commissionType}
                        onChange={setCommissionType}
                        options={COMMISSION_TYPE_OPTIONS}
                        t={t}
                    />

                    <CustomSelect
                        label="Profissional"
                        value={professionalId}
                        onChange={setProfessionalId}
                        options={professionalOptions}
                        t={t}
                    />

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>De</label>
                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            style={inputStyle(t)}
                        />
                    </div>

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Até</label>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            style={inputStyle(t)}
                        />
                    </div>
                </div>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
                    <button
                        type="button"
                        onClick={loadReport}
                        style={{
                            ...primaryButtonStyle(),
                            opacity: isLoading ? 0.7 : 1,
                            cursor: isLoading ? "not-allowed" : "pointer",
                        }}
                        disabled={isLoading}
                    >
                        Aplicar filtros
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSearch("");
                            setCommissionType("all");
                            setProfessionalId("all");
                            setDateFrom("");
                            setDateTo("");
                            setFeedback("");

                            setTimeout(() => {
                                loadReport();
                            }, 0);
                        }}
                        style={secondaryButtonStyle(t)}
                        disabled={isLoading}
                    >
                        Limpar filtros
                    </button>
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Totais por profissional
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Resumo das comissões separadas por serviço e produto.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 12 }}>
                    {report.professionals.map((item) => (
                        <div
                            key={item.professionalId}
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 14,
                                display: "grid",
                                gridTemplateColumns: "minmax(0, 1fr) auto auto auto",
                                gap: 14,
                                alignItems: "center",
                            }}
                        >
                            <div>
                                <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                    {item.professionalName}
                                </div>
                                <div style={{ fontSize: 13, color: t.text, marginTop: 6 }}>
                                    Serviços: {item.serviceCount} • Produtos: {item.productCount}
                                </div>
                            </div>

                            <ValuePill
                                label="Serviço"
                                value={moneyBR(item.serviceTotal)}
                                color="#22c55e"
                                t={t}
                            />
                            <ValuePill
                                label="Produto"
                                value={moneyBR(item.productTotal)}
                                color="#f59e0b"
                                t={t}
                            />
                            <ValuePill
                                label="Total"
                                value={moneyBR(item.total)}
                                color="#3b82f6"
                                t={t}
                            />
                        </div>
                    ))}

                    {!report.professionals.length && !isLoading ? (
                        <EmptyState t={t} text="Nenhuma comissão encontrada." />
                    ) : null}
                </div>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Lançamentos de comissão
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Cada linha representa uma comissão calculada no período filtrado.
                    </div>
                </div>

                <div style={{ display: "grid", gap: 12 }}>
                    {report.entries.map((entry) => (
                        <div
                            key={`${entry.commissionType}-${entry.referenceId}`}
                            style={{
                                borderRadius: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 14,
                                display: "grid",
                                gridTemplateColumns: "minmax(0, 1fr) auto",
                                gap: 14,
                                alignItems: "center",
                            }}
                        >
                            <div>
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 10,
                                        flexWrap: "wrap",
                                        marginBottom: 6,
                                    }}
                                >
                                    <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                        {entry.professionalName}
                                    </div>

                                    <Badge
                                        text={
                                            entry.commissionType === "service"
                                                ? "Serviço"
                                                : "Produto"
                                        }
                                        color={
                                            entry.commissionType === "service"
                                                ? "#22c55e"
                                                : "#f59e0b"
                                        }
                                    />
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                    Item: {entry.itemName}
                                </div>

                                <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 4 }}>
                                    Base: {moneyBR(entry.baseAmount)} • Percentual:{" "}
                                    {formatPercent(entry.commissionPercent)} •{" "}
                                    {formatDateTimeBR(entry.createdAt)}
                                </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                    Comissão
                                </div>
                                <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginTop: 4 }}>
                                    {moneyBR(entry.commissionAmount)}
                                </div>
                            </div>
                        </div>
                    ))}

                    {!report.entries.length && !isLoading ? (
                        <EmptyState t={t} text="Nenhum lançamento de comissão encontrado." />
                    ) : null}
                </div>
            </section>
        </div>
    );
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function formatPercent(value: number) {
    return `${Number(value).toFixed(2)}%`;
}

function formatDateTimeBR(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
    });
}

function getThemeTokens(theme: ThemeMode) {
    if (theme === "light") {
        return {
            cardBorder: "rgba(15,23,42,0.08)",
            cardBg:
                "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,248,252,0.98) 100%)",
            cardShadow: "0 18px 42px rgba(15,23,42,0.08)",
            title: "#0f172a",
            text: "#475569",
            miniBg:
                "linear-gradient(180deg, rgba(248,250,252,0.95) 0%, rgba(241,245,249,0.98) 100%)",
            inputBg: "#ffffff",
            inputText: "#0f172a",
            inputBorder: "rgba(15,23,42,0.10)",
            feedbackBg: "rgba(59,130,246,0.08)",
            feedbackBorder: "rgba(59,130,246,0.18)",
            feedbackText: "#1d4ed8",
            menuBg: "#ffffff",
            menuShadow: "0 16px 38px rgba(15,23,42,0.12)",
        };
    }

    return {
        cardBorder: "rgba(255,255,255,0.08)",
        cardBg:
            "linear-gradient(180deg, rgba(18,27,53,0.92) 0%, rgba(12,19,39,0.96) 100%)",
        cardShadow: "0 20px 46px rgba(0,0,0,0.16)",
        title: "#ffffff",
        text: "#b7c3da",
        miniBg:
            "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.08) 100%)",
        inputBg: "rgba(255,255,255,0.04)",
        inputText: "#ffffff",
        inputBorder: "rgba(255,255,255,0.10)",
        feedbackBg: "rgba(59,130,246,0.12)",
        feedbackBorder: "rgba(59,130,246,0.20)",
        feedbackText: "#bfdbfe",
        menuBg: "#0f1a30",
        menuShadow: "0 18px 44px rgba(0,0,0,0.35)",
    };
}

function labelStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        fontSize: 14,
        fontWeight: 800,
        color: t.title,
    };
}

function inputStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
    return {
        width: "100%",
        minHeight: 48,
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        padding: "0 14px",
        outline: "none",
        fontSize: 14,
        boxSizing: "border-box",
    };
}

function primaryButtonStyle(): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 18px",
        borderRadius: 14,
        border: "1px solid rgba(74, 255, 186, 0.28)",
        background:
            "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
        color: "#07261c",
        fontWeight: 900,
        fontSize: 14,
        cursor: "pointer",
    };
}

function secondaryButtonStyle(
    t: ReturnType<typeof getThemeTokens>
): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 16px",
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function MetricCard({
    title,
    value,
    subtitle,
    t,
    accent,
}: {
    title: string;
    value: string;
    subtitle: string;
    t: ReturnType<typeof getThemeTokens>;
    accent?: string;
}) {
    return (
        <div
            style={{
                ...shellCard(t),
                padding: 18,
                borderColor: accent ? `${accent}55` : t.cardBorder,
            }}
        >
            <div style={{ fontSize: 13, color: t.text, fontWeight: 700 }}>{title}</div>
            <div style={{ fontSize: 28, color: t.title, fontWeight: 900, marginTop: 8 }}>
                {value}
            </div>
            <div style={{ fontSize: 13, color: t.text, marginTop: 8 }}>{subtitle}</div>
        </div>
    );
}

function ValuePill({
    label,
    value,
    color,
    t,
}: {
    label: string;
    value: string;
    color: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div
            style={{
                minWidth: 150,
                borderRadius: 16,
                border: `1px solid ${color}40`,
                background: `${color}15`,
                padding: "10px 12px",
                textAlign: "right",
            }}
        >
            <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 18, fontWeight: 900, color, marginTop: 4 }}>
                {value}
            </div>
        </div>
    );
}

function Badge({
    text,
    color,
}: {
    text: string;
    color: string;
}) {
    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 28,
                padding: "0 10px",
                borderRadius: 999,
                background: `${color}18`,
                border: `1px solid ${color}33`,
                color,
                fontSize: 12,
                fontWeight: 800,
            }}
        >
            {text}
        </span>
    );
}

function EmptyState({
    t,
    text,
}: {
    t: ReturnType<typeof getThemeTokens>;
    text: string;
}) {
    return (
        <div
            style={{
                borderRadius: 18,
                padding: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.miniBg,
                color: t.text,
            }}
        >
            {text}
        </div>
    );
}