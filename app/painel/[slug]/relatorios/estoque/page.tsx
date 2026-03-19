"use client";

import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type MovementType = "sale" | "restock" | "adjustment";
type ProductStatus = "active" | "inactive";
type ProductCategory =
    | "pomada"
    | "oleo-barba"
    | "shampoo"
    | "condicionador"
    | "acessorio"
    | "outro";

type StockMovementItem = {
    id: string;
    productId: string;
    productName: string;
    productImageUrl: string;
    saleId: string | null;
    orderNumber: string | null;
    movementType: MovementType;
    quantity: number;
    previousStock: number;
    newStock: number;
    reason: string;
    createdAt: string;
};

type ProductItem = {
    id: string;
    name: string;
    imageUrl: string;
    sku: string;
    category: ProductCategory;
    costPrice: number;
    salePrice: number;
    discountPercent: number;
    promoPrice: number | null;
    stock: number;
    description: string;
    status: ProductStatus;
};

type FilterMovementType = "all" | MovementType;
type ManualMovementType = "restock" | "adjustment";

type ManualMovementForm = {
    productId: string;
    movementType: ManualMovementType;
    quantity: string;
    reason: string;
};

const MOVEMENT_TYPE_OPTIONS: SelectOption<FilterMovementType>[] = [
    { label: "Todos", value: "all" },
    { label: "Venda", value: "sale" },
    { label: "Reposição", value: "restock" },
    { label: "Ajuste", value: "adjustment" },
];

const MANUAL_MOVEMENT_OPTIONS: SelectOption<ManualMovementType>[] = [
    { label: "Reposição", value: "restock" },
    { label: "Ajuste manual", value: "adjustment" },
];

const INITIAL_MANUAL_FORM: ManualMovementForm = {
    productId: "",
    movementType: "restock",
    quantity: "",
    reason: "",
};

export default function EstoqueRelatorioPage() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [movements, setMovements] = useState<StockMovementItem[]>([]);
    const [products, setProducts] = useState<ProductItem[]>([]);
    const [search, setSearch] = useState("");
    const [movementTypeFilter, setMovementTypeFilter] =
        useState<FilterMovementType>("all");
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [manualModalOpen, setManualModalOpen] = useState(false);
    const [manualForm, setManualForm] = useState<ManualMovementForm>(INITIAL_MANUAL_FORM);
    const [manualError, setManualError] = useState("");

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

    useEffect(() => {
        if (!slug) return;
        loadProducts();
        loadMovements();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    const filteredMovements = useMemo(() => {
        const term = search.trim().toLowerCase();

        return movements.filter((movement) => {
            const matchSearch =
                !term ||
                movement.productName.toLowerCase().includes(term) ||
                String(movement.orderNumber ?? "").toLowerCase().includes(term) ||
                String(movement.reason ?? "").toLowerCase().includes(term);

            const matchType =
                movementTypeFilter === "all" ||
                movement.movementType === movementTypeFilter;

            return matchSearch && matchType;
        });
    }, [movements, search, movementTypeFilter]);

    const summary = useMemo(() => {
        let sales = 0;
        let restocks = 0;
        let adjustments = 0;

        for (const item of filteredMovements) {
            if (item.movementType === "sale") sales += 1;
            if (item.movementType === "restock") restocks += 1;
            if (item.movementType === "adjustment") adjustments += 1;
        }

        return {
            total: filteredMovements.length,
            sales,
            restocks,
            adjustments,
        };
    }, [filteredMovements]);

    const activeProducts = useMemo(
        () => products.filter((product) => product.status === "active"),
        [products]
    );

    const selectedManualProduct = useMemo(
        () => products.find((product) => product.id === manualForm.productId) ?? null,
        [products, manualForm.productId]
    );

    async function loadMovements() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);

            const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/stock-movements`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar histórico de estoque.");
                return;
            }

            setMovements(Array.isArray(data?.movements) ? data.movements : []);
            setFeedback("");
        } catch {
            setFeedback("Erro ao carregar histórico de estoque.");
        } finally {
            setIsLoading(false);
        }
    }

    async function loadProducts() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/products`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar produtos.");
                return;
            }

            setProducts(Array.isArray(data?.products) ? data.products : []);
        } catch {
            setFeedback("Erro ao carregar produtos.");
        }
    }

    function openManualModal() {
        setManualModalOpen(true);
        setManualForm(INITIAL_MANUAL_FORM);
        setManualError("");
        setFeedback("");
    }

    function closeManualModal() {
        setManualModalOpen(false);
        setManualForm(INITIAL_MANUAL_FORM);
        setManualError("");
    }

    function updateManualForm<K extends keyof ManualMovementForm>(
        field: K,
        value: ManualMovementForm[K]
    ) {
        setManualForm((prev) => ({ ...prev, [field]: value }));
        setManualError("");
    }

    function validateManualForm() {
        if (!manualForm.productId) return "Selecione um produto.";
        if (!manualForm.quantity.trim()) {
            return manualForm.movementType === "adjustment"
                ? "Informe o estoque final."
                : "Informe a quantidade de reposição.";
        }

        const quantity = Number(manualForm.quantity);

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return manualForm.movementType === "adjustment"
                ? "O estoque final deve ser maior que zero."
                : "A quantidade deve ser maior que zero.";
        }

        if (!manualForm.reason.trim()) {
            return "Informe o motivo do movimento.";
        }

        return "";
    }

    async function handleManualMovement() {
        const error = validateManualForm();
        if (error) {
            setManualError(error);
            return;
        }

        if (!slug) {
            setManualError("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setManualError("");
            setFeedback("");

            const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/stock-movements`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    productId: manualForm.productId,
                    movementType: manualForm.movementType,
                    quantity: Number(manualForm.quantity),
                    reason: manualForm.reason.trim(),
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setManualError(data?.details || data?.error || "Erro ao registrar movimento.");
                return;
            }

            await loadProducts();
            await loadMovements();
            closeManualModal();

            setFeedback(
                manualForm.movementType === "restock"
                    ? "Reposição registrada com sucesso."
                    : "Ajuste manual registrado com sucesso."
            );
        } catch {
            setManualError("Erro ao registrar movimento.");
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
        <>
            <div style={{ display: "grid", gap: 18 }}>
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div
                        style={{
                            display: "grid",
                            gap: 14,
                            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                            alignItems: "end",
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                                Histórico de Estoque
                            </div>
                            <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                                Acompanhe todas as movimentações do estoque com produto, motivo, estoque antes e depois.
                            </div>
                        </div>

                        <StatCard label="Movimentos" value={String(summary.total)} t={t} />
                        <StatCard label="Vendas" value={String(summary.sales)} t={t} />
                        <StatCard label="Reposições" value={String(summary.restocks)} t={t} />
                        <StatCard label="Ajustes" value={String(summary.adjustments)} t={t} />
                    </div>
                </section>

                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div
                        style={{
                            display: "grid",
                            gap: 14,
                            marginBottom: 18,
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 14,
                                alignItems: "end",
                                flexWrap: "wrap",
                            }}
                        >
                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                                    flex: 1,
                                    minWidth: 0,
                                }}
                            >
                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Buscar movimento</label>
                                    <input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Buscar por produto, pedido ou motivo"
                                        style={inputStyle(t)}
                                    />
                                </div>

                                <CustomSelect
                                    label="Tipo de movimento"
                                    value={movementTypeFilter}
                                    onChange={setMovementTypeFilter}
                                    options={MOVEMENT_TYPE_OPTIONS}
                                    t={t}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={openManualModal}
                                style={{
                                    ...primaryButtonStyle(),
                                    opacity: isLoading ? 0.7 : 1,
                                    cursor: isLoading ? "not-allowed" : "pointer",
                                }}
                                disabled={isLoading}
                            >
                                Entrada manual
                            </button>
                        </div>

                        {feedback ? (
                            <div
                                style={{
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
                    </div>

                    <div style={{ display: "grid", gap: 14 }}>
                        {filteredMovements.map((movement) => (
                            <div
                                key={movement.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "84px minmax(0, 1fr) auto",
                                    gap: 16,
                                    alignItems: "center",
                                }}
                            >
                                <ProductPreview
                                    imageUrl={movement.productImageUrl}
                                    name={movement.productName}
                                    t={t}
                                />

                                <div style={{ minWidth: 0 }}>
                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 10,
                                            flexWrap: "wrap",
                                            marginBottom: 6,
                                        }}
                                    >
                                        <div style={{ fontSize: 18, fontWeight: 900, color: t.title }}>
                                            {movement.productName}
                                        </div>

                                        <Badge
                                            text={movementTypeLabel(movement.movementType)}
                                            color={movementTypeColor(movement.movementType)}
                                        />

                                        {movement.orderNumber ? (
                                            <Badge text={movement.orderNumber} color="#3b82f6" />
                                        ) : null}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                        Quantidade: <strong style={{ color: t.title }}>{movement.quantity}</strong> •
                                        Antes: <strong style={{ color: t.title }}>{movement.previousStock}</strong> •
                                        Depois: <strong style={{ color: t.title }}>{movement.newStock}</strong>
                                    </div>

                                    <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                        Motivo: {movement.reason || "Sem motivo informado"}
                                    </div>

                                    <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                        Data: {formatDateTimeBR(movement.createdAt)}
                                    </div>
                                </div>

                                <div style={{ textAlign: "right" }}>
                                    <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                        Variação
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 24,
                                            fontWeight: 900,
                                            color:
                                                movement.movementType === "sale"
                                                    ? "#ef4444"
                                                    : movement.movementType === "restock"
                                                        ? "#22c55e"
                                                        : t.title,
                                            marginTop: 4,
                                        }}
                                    >
                                        {movement.movementType === "sale" ? "-" : "+"}
                                        {movement.quantity}
                                    </div>
                                </div>
                            </div>
                        ))}

                        {!filteredMovements.length && !isLoading ? (
                            <div
                                style={{
                                    borderRadius: 18,
                                    padding: 18,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    color: t.text,
                                }}
                            >
                                Nenhum movimento encontrado.
                            </div>
                        ) : null}
                    </div>
                </section>
            </div>

            {manualModalOpen ? (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        display: "grid",
                        placeItems: "center",
                        zIndex: 120,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            width: "min(760px, 100%)",
                            borderRadius: 24,
                            background: t.cardBg,
                            border: `1px solid ${t.cardBorder}`,
                            boxShadow: t.cardShadow,
                            padding: 22,
                        }}
                    >
                        <div style={{ marginBottom: 18 }}>
                            <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                                Entrada manual de estoque
                            </div>
                            <div style={{ fontSize: 14, color: t.text, marginTop: 6, lineHeight: 1.6 }}>
                                Registre reposições ou ajustes manuais diretamente no estoque com histórico completo.
                            </div>
                        </div>

                        <div style={{ display: "grid", gap: 14 }}>
                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                                }}
                            >
                                <CustomSelect
                                    label="Produto"
                                    value={manualForm.productId}
                                    onChange={(value) => updateManualForm("productId", value)}
                                    options={activeProducts.map((product) => ({
                                        label: `${product.name} • Estoque atual: ${product.stock}`,
                                        value: product.id,
                                    }))}
                                    t={t}
                                />

                                <CustomSelect
                                    label="Tipo de movimento"
                                    value={manualForm.movementType}
                                    onChange={(value) => updateManualForm("movementType", value)}
                                    options={MANUAL_MOVEMENT_OPTIONS}
                                    t={t}
                                />
                            </div>

                            {selectedManualProduct ? (
                                <div
                                    style={{
                                        borderRadius: 18,
                                        border: `1px solid ${t.cardBorder}`,
                                        background: t.miniBg,
                                        padding: 14,
                                        display: "grid",
                                        gridTemplateColumns: "84px minmax(0,1fr)",
                                        gap: 14,
                                        alignItems: "center",
                                    }}
                                >
                                    <ProductPreview
                                        imageUrl={selectedManualProduct.imageUrl}
                                        name={selectedManualProduct.name}
                                        t={t}
                                    />

                                    <div>
                                        <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                            {selectedManualProduct.name}
                                        </div>
                                        <div style={{ fontSize: 14, color: t.text, marginTop: 4 }}>
                                            Estoque atual: {selectedManualProduct.stock}
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "minmax(220px, 0.7fr) minmax(0, 1fr)",
                                }}
                            >
                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>
                                        {manualForm.movementType === "adjustment"
                                            ? "Estoque final"
                                            : "Quantidade de reposição"}
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={manualForm.quantity}
                                        onChange={(e) => updateManualForm("quantity", e.target.value)}
                                        placeholder={manualForm.movementType === "adjustment" ? "Ex: 20" : "Ex: 5"}
                                        style={inputStyle(t)}
                                    />
                                </div>

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Motivo</label>
                                    <input
                                        value={manualForm.reason}
                                        onChange={(e) => updateManualForm("reason", e.target.value)}
                                        placeholder={
                                            manualForm.movementType === "adjustment"
                                                ? "Ex: contagem corrigida no estoque"
                                                : "Ex: reposição recebida do fornecedor"
                                        }
                                        style={inputStyle(t)}
                                    />
                                </div>
                            </div>

                            {manualError ? (
                                <div
                                    style={{
                                        borderRadius: 14,
                                        padding: "12px 14px",
                                        background: "rgba(239,68,68,0.10)",
                                        border: "1px solid rgba(239,68,68,0.18)",
                                        color: "#ef4444",
                                        fontSize: 14,
                                        fontWeight: 700,
                                    }}
                                >
                                    {manualError}
                                </div>
                            ) : null}

                            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    onClick={handleManualMovement}
                                    style={{
                                        ...primaryButtonStyle(),
                                        opacity: isLoading ? 0.7 : 1,
                                        cursor: isLoading ? "not-allowed" : "pointer",
                                    }}
                                    disabled={isLoading}
                                >
                                    {manualForm.movementType === "adjustment"
                                        ? "Salvar ajuste"
                                        : "Registrar reposição"}
                                </button>

                                <button
                                    type="button"
                                    onClick={closeManualModal}
                                    style={secondaryButtonStyle(t)}
                                    disabled={isLoading}
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    );
}

function movementTypeLabel(type: MovementType) {
    if (type === "sale") return "Venda";
    if (type === "restock") return "Reposição";
    return "Ajuste";
}

function movementTypeColor(type: MovementType) {
    if (type === "sale") return "#ef4444";
    if (type === "restock") return "#22c55e";
    return "#f59e0b";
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
            previewBg: "rgba(241,245,249,1)",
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
        previewBg: "rgba(255,255,255,0.03)",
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

function secondaryButtonStyle(t: ReturnType<typeof getThemeTokens>): React.CSSProperties {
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

function ProductPreview({
    imageUrl,
    name,
    t,
}: {
    imageUrl: string;
    name: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    if (imageUrl) {
        return (
            <div
                style={{
                    width: 84,
                    height: 84,
                    borderRadius: 18,
                    overflow: "hidden",
                    border: `1px solid ${t.cardBorder}`,
                    background: t.previewBg,
                    flexShrink: 0,
                }}
            >
                <img
                    src={imageUrl}
                    alt={name}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                    }}
                />
            </div>
        );
    }

    return (
        <div
            style={{
                width: 84,
                height: 84,
                borderRadius: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.previewBg,
                display: "grid",
                placeItems: "center",
                color: t.text,
                fontSize: 12,
                fontWeight: 800,
                flexShrink: 0,
                textAlign: "center",
                padding: 8,
                boxSizing: "border-box",
            }}
        >
            Sem foto
        </div>
    );
}

function StatCard({
    label,
    value,
    t,
}: {
    label: string;
    value: string;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div
            style={{
                minWidth: 150,
                borderRadius: 18,
                border: `1px solid ${t.cardBorder}`,
                background: t.miniBg,
                padding: "14px 16px",
            }}
        >
            <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 24, color: t.title, fontWeight: 900, marginTop: 6 }}>
                {value}
            </div>
        </div>
    );
}