"use client";

import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type FormMode = "create" | "edit";
type ProductStatus = "active" | "inactive";
type ProductCategory =
    | "pomada"
    | "oleo-barba"
    | "shampoo"
    | "condicionador"
    | "acessorio"
    | "outro";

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
    createdAt: string;
    updatedAt: string;
    minStock: number;
    lowStockAlert: boolean;
};

type ProductFormState = {
    name: string;
    imageUrl: string;
    sku: string;
    category: ProductCategory;
    costPrice: string;
    salePrice: string;
    discountPercent: string;
    stock: string;
    description: string;
    status: ProductStatus;
    minStock: string;
    lowStockAlert: boolean;
};

const INITIAL_FORM: ProductFormState = {
    name: "",
    imageUrl: "",
    sku: "",
    category: "outro",
    costPrice: "",
    salePrice: "",
    discountPercent: "",
    stock: "",
    description: "",
    status: "active",
    minStock: "3",
    lowStockAlert: true,
};

const STATUS_OPTIONS: SelectOption<ProductStatus>[] = [
    { label: "Ativo", value: "active" },
    { label: "Inativo", value: "inactive" },
];

const CATEGORY_OPTIONS: SelectOption<ProductCategory>[] = [
    { label: "Pomada", value: "pomada" },
    { label: "Óleo para barba", value: "oleo-barba" },
    { label: "Shampoo", value: "shampoo" },
    { label: "Condicionador", value: "condicionador" },
    { label: "Acessório", value: "acessorio" },
    { label: "Outro", value: "outro" },
];

export default function ProdutosClient() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [products, setProducts] = useState<ProductItem[]>([]);
    const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
    const [formMode, setFormMode] = useState<FormMode>("create");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isUploadingImage, setIsUploadingImage] = useState(false);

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

    useEffect(() => {
        if (!slug) return;
        loadProducts();
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const parsedCostPrice = Number(form.costPrice.replace(",", "."));
    const parsedSalePrice = Number(form.salePrice.replace(",", "."));
    const parsedDiscountPercent = Number((form.discountPercent || "0").replace(",", "."));

    const parsedMinStock = Number((form.minStock || "0").replace(",", "."));
    const parsedStock = Number((form.stock || "0").replace(",", "."));
    const lowStockPreview =
        Number.isFinite(parsedStock) &&
        Number.isFinite(parsedMinStock) &&
        parsedStock <= parsedMinStock;
    const outOfStockPreview =
        Number.isFinite(parsedStock) && parsedStock <= 0;

    const previewPromoPrice =
        Number.isFinite(parsedSalePrice) && parsedSalePrice >= 0
            ? calculatePromoPrice(parsedSalePrice, parsedDiscountPercent)
            : null;

    const marginAlert =
        Number.isFinite(parsedCostPrice) &&
        Number.isFinite(parsedSalePrice) &&
        parsedCostPrice >= 0 &&
        parsedSalePrice >= 0 &&
        previewPromoPrice !== null &&
        previewPromoPrice < parsedCostPrice;

    async function loadProducts() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);

            const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/products`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.error || "Erro ao carregar produtos.");
                return;
            }

            setProducts(Array.isArray(data?.products) ? data.products : []);
        } catch {
            setFeedback("Erro ao carregar produtos.");
        } finally {
            setIsLoading(false);
        }
    }

    function updateForm<K extends keyof ProductFormState>(
        field: K,
        value: ProductFormState[K]
    ) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }



    function resetForm() {
        setForm(INITIAL_FORM);
        setFormMode("create");
        setEditingId(null);
        setFeedback("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    function validateForm() {
        if (!form.name.trim()) return "Informe o nome do produto.";
        if (!form.sku.trim()) return "Informe o SKU/código interno.";
        if (!form.costPrice.trim()) return "Informe o custo do produto.";
        if (!form.salePrice.trim()) return "Informe o valor final do produto.";
        if (!form.stock.trim()) return "Informe o estoque do produto.";
        if (!form.minStock.trim()) return "Informe o estoque mínimo.";


        const minStock = Number((form.minStock || "0").replace(",", "."));

        if (!Number.isFinite(minStock) || minStock < 0) {
            return "O estoque mínimo é inválido.";
        }
        const costPrice = Number(form.costPrice.replace(",", "."));
        const salePrice = Number(form.salePrice.replace(",", "."));
        const stock = Number(form.stock);
        const discountPercent = Number((form.discountPercent || "0").replace(",", "."));

        if (!Number.isFinite(costPrice) || costPrice < 0) {
            return "O custo informado é inválido.";
        }

        if (!Number.isFinite(salePrice) || salePrice < 0) {
            return "O valor final informado é inválido.";
        }

        if (!Number.isFinite(stock) || stock < 0) {
            return "O estoque informado é inválido.";
        }

        if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
            return "O desconto deve ficar entre 0% e 100%.";
        }

        const duplicatedSku = products.some(
            (product) =>
                product.sku.trim().toLowerCase() === form.sku.trim().toLowerCase() &&
                product.id !== editingId
        );

        if (duplicatedSku) {
            return "Já existe um produto com esse SKU.";
        }

        return "";
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        const error = validateForm();
        if (error) {
            setFeedback(error);
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const costPrice = Number(form.costPrice.replace(",", "."));
            const salePrice = Number(form.salePrice.replace(",", "."));
            const stock = Number(form.stock);
            const discountPercent = Number((form.discountPercent || "0").replace(",", "."));
            const promoPrice = calculatePromoPrice(salePrice, discountPercent);

            const payload = {
                name: form.name.trim(),
                imageUrl: form.imageUrl,
                sku: form.sku.trim(),
                category: form.category,
                costPrice,
                salePrice,
                discountPercent,
                promoPrice: discountPercent > 0 ? promoPrice : null,
                stock,
                description: form.description.trim(),
                status: form.status,
                minStock: Number(form.minStock.replace(",", ".")),
                lowStockAlert: form.lowStockAlert,
            };

            if (formMode === "create") {
                const res = await fetch(`/api/painel/${encodeURIComponent(slug)}/products`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                });

                const data = await res.json();

                if (!res.ok) {
                    setFeedback(data?.error || "Erro ao cadastrar produto.");
                    return;
                }

                await loadProducts();
                resetForm();
                setFeedback("Produto cadastrado com sucesso.");
                return;
            }

            if (formMode === "edit" && editingId) {
                const res = await fetch(
                    `/api/painel/${encodeURIComponent(slug)}/products/${editingId}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(payload),
                    }
                );

                const data = await res.json();

                if (!res.ok) {
                    setFeedback(data?.error || "Erro ao atualizar produto.");
                    return;
                }

                await loadProducts();
                resetForm();
                setFeedback("Produto atualizado com sucesso.");
            }
        } catch {
            setFeedback("Erro ao salvar produto.");
        } finally {
            setIsLoading(false);
        }
    }

    function handleEdit(product: ProductItem) {
        setForm({
            name: product.name,
            imageUrl: product.imageUrl,
            sku: product.sku,
            category: product.category,
            costPrice: String(product.costPrice),
            salePrice: String(product.salePrice),
            discountPercent: String(product.discountPercent ?? 0),
            stock: String(product.stock),
            description: product.description,
            status: product.status,
            minStock: String(product.minStock ?? 3),
            lowStockAlert: product.lowStockAlert ?? true,
        });
        setFormMode("edit");
        setEditingId(product.id);
        setFeedback("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleToggleStatus(product: ProductItem) {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/products/${product.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: product.name,
                        imageUrl: product.imageUrl,
                        sku: product.sku,
                        category: product.category,
                        costPrice: product.costPrice,
                        salePrice: product.salePrice,
                        discountPercent: product.discountPercent,
                        promoPrice: product.promoPrice,
                        stock: product.stock,
                        description: product.description,
                        minStock: product.minStock,
                        lowStockAlert: product.lowStockAlert,
                        status: product.status === "active" ? "inactive" : "active",
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.error || "Erro ao alterar status do produto.");
                return;
            }

            await loadProducts();
            setFeedback("Status do produto atualizado com sucesso.");
        } catch {
            setFeedback("Erro ao alterar status do produto.");
        } finally {
            setIsLoading(false);
        }
    }

    async function handleDelete(id: string) {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/products/${id}`,
                {
                    method: "DELETE",
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.error || "Erro ao excluir produto.");
                return;
            }

            await loadProducts();
            setFeedback("Produto excluído com sucesso.");
        } catch {
            setFeedback("Erro ao excluir produto.");
        } finally {
            setIsLoading(false);
        }
    }

    function handlePickImage() {
        fileInputRef.current?.click();
    }

    function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;

        const previewUrl = URL.createObjectURL(file);
        updateForm("imageUrl", previewUrl);
    }

    return (
        <div style={{ display: "grid", gap: 18 }}>
            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 18 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                        Cadastrar Produtos
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Cadastre os produtos que serão vendidos no painel do cliente.
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit}
                    style={{
                        display: "grid",
                        gap: 14,
                    }}
                >
                    <Field
                        label="Nome do produto"
                        value={form.name}
                        onChange={(v) => updateForm("name", v)}
                        placeholder="Ex: Pomada Modeladora"
                        t={t}
                    />

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: 14,
                        }}
                    >
                        <Field
                            label="SKU / Código interno"
                            value={form.sku}
                            onChange={(v) => updateForm("sku", v)}
                            placeholder="Ex: POM-001"
                            t={t}
                        />

                        <CustomSelect
                            label="Categoria"
                            value={form.category}
                            onChange={(value) => updateForm("category", value)}
                            options={CATEGORY_OPTIONS}
                            t={t}
                        />
                    </div>

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Foto do produto</label>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageChange}
                            style={{ display: "none" }}
                        />

                        <div
                            style={{
                                borderRadius: 18,
                                border: `1px dashed ${t.inputBorder}`,
                                background: t.inputBg,
                                padding: 16,
                                display: "grid",
                                gap: 14,
                            }}
                        >
                            {form.imageUrl ? (
                                <div
                                    style={{
                                        width: 120,
                                        height: 120,
                                        borderRadius: 18,
                                        overflow: "hidden",
                                        border: `1px solid ${t.cardBorder}`,
                                        background: t.previewBg,
                                    }}
                                >
                                    <img
                                        src={form.imageUrl}
                                        alt="Preview do produto"
                                        style={{
                                            width: "100%",
                                            height: "100%",
                                            objectFit: "cover",
                                            display: "block",
                                        }}
                                    />
                                </div>
                            ) : (
                                <div
                                    style={{
                                        width: 120,
                                        height: 120,
                                        borderRadius: 18,
                                        border: `1px solid ${t.cardBorder}`,
                                        background: t.previewBg,
                                        display: "grid",
                                        placeItems: "center",
                                        color: t.text,
                                        fontSize: 13,
                                        fontWeight: 700,
                                    }}
                                >
                                    Sem foto
                                </div>
                            )}

                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    onClick={handlePickImage}
                                    style={secondaryButtonStyle(t)}
                                >
                                    Escolher arquivo
                                </button>

                                {form.imageUrl ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            updateForm("imageUrl", "");
                                            if (fileInputRef.current) {
                                                fileInputRef.current.value = "";
                                            }
                                        }}
                                        style={dangerButtonStyle()}
                                    >
                                        Remover foto
                                    </button>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                            gap: 14,
                        }}
                    >
                        <Field
                            label="Custo (R$)"
                            value={form.costPrice}
                            onChange={(v) => updateForm("costPrice", v)}
                            placeholder="Ex: 18"
                            t={t}
                            type="number"
                        />

                        <Field
                            label="Estoque mínimo"
                            value={form.minStock}
                            onChange={(v) => updateForm("minStock", v)}
                            placeholder="Ex: 3"
                            t={t}
                            type="number"
                        />

                        <Field
                            label="Valor final (R$)"
                            value={form.salePrice}
                            onChange={(v) => updateForm("salePrice", v)}
                            placeholder="Ex: 35"
                            t={t}
                            type="number"
                        />

                        <Field
                            label="Desconto (%)"
                            value={form.discountPercent}
                            onChange={(v) => updateForm("discountPercent", v)}
                            placeholder="Ex: 10"
                            t={t}
                            type="number"
                        />

                        <Field
                            label="Estoque"
                            value={form.stock}
                            onChange={(v) => updateForm("stock", v)}
                            placeholder="Ex: 12"
                            t={t}
                            type="number"
                        />
                    </div>

                    <div
                        style={{
                            borderRadius: 16,
                            border: `1px solid ${t.cardBorder}`,
                            background: t.miniBg,
                            padding: 14,
                            display: "grid",
                            gap: 8,
                        }}
                    >
                        <div style={{ fontSize: 14, fontWeight: 800, color: t.title }}>
                            Resumo de preço
                        </div>

                        <div
                            style={{
                                borderRadius: 16,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                padding: 14,
                                display: "grid",
                                gap: 8,
                            }}
                        >
                            <div style={{ fontSize: 14, fontWeight: 800, color: t.title }}>
                                Regras de estoque
                            </div>

                            <label
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 10,
                                    color: t.text,
                                    fontSize: 14,
                                    fontWeight: 700,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={form.lowStockAlert}
                                    onChange={(e) => updateForm("lowStockAlert", e.target.checked)}
                                />
                                Ativar alerta de estoque baixo
                            </label>

                            <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                Estoque atual: <strong style={{ color: t.title }}>{parsedStock || 0}</strong> •
                                Estoque mínimo: <strong style={{ color: t.title }}>{parsedMinStock || 0}</strong>
                            </div>

                            {outOfStockPreview ? (
                                <div
                                    style={{
                                        borderRadius: 12,
                                        padding: "10px 12px",
                                        background: "rgba(239,68,68,0.12)",
                                        border: "1px solid rgba(239,68,68,0.22)",
                                        color: "#ef4444",
                                        fontSize: 13,
                                        fontWeight: 800,
                                    }}
                                >
                                    Produto sem estoque. A venda será bloqueada.
                                </div>
                            ) : lowStockPreview && form.lowStockAlert ? (
                                <div
                                    style={{
                                        borderRadius: 12,
                                        padding: "10px 12px",
                                        background: "rgba(245,158,11,0.12)",
                                        border: "1px solid rgba(245,158,11,0.22)",
                                        color: "#f59e0b",
                                        fontSize: 13,
                                        fontWeight: 800,
                                    }}
                                >
                                    Estoque baixo. Sugestão: fazer reposição em breve.
                                </div>
                            ) : null}
                        </div>

                        <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                            Valor final:{" "}
                            <strong style={{ color: t.title }}>
                                {Number.isFinite(parsedSalePrice) ? moneyBR(parsedSalePrice) : "R$ 0,00"}
                            </strong>
                        </div>

                        <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                            Preço promocional:{" "}
                            <strong style={{ color: t.title }}>
                                {previewPromoPrice !== null ? moneyBR(previewPromoPrice) : "R$ 0,00"}
                            </strong>
                        </div>

                        {marginAlert ? (
                            <div
                                style={{
                                    marginTop: 4,
                                    borderRadius: 12,
                                    padding: "10px 12px",
                                    background: "rgba(239,68,68,0.10)",
                                    border: "1px solid rgba(239,68,68,0.22)",
                                    color: "#ef4444",
                                    fontSize: 13,
                                    fontWeight: 800,
                                }}
                            >
                                Atenção: o preço promocional ficou abaixo do custo.
                            </div>
                        ) : null}
                    </div>

                    <div style={{ display: "grid", gap: 8 }}>
                        <label style={labelStyle(t)}>Descrição</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => updateForm("description", e.target.value)}
                            placeholder="Descreva o produto"
                            style={{
                                ...inputStyle(t),
                                minHeight: 110,
                                resize: "vertical",
                                paddingTop: 12,
                                fontFamily: "inherit",
                            }}
                        />
                    </div>

                    <CustomSelect
                        label="Status"
                        value={form.status}
                        onChange={(value) => updateForm("status", value)}
                        options={STATUS_OPTIONS}
                        t={t}
                    />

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

                    <div
                        style={{
                            display: "flex",
                            gap: 12,
                            flexWrap: "wrap",
                        }}
                    >
                        <button
                            type="submit"
                            style={{
                                ...primaryButtonStyle(),
                                opacity: isLoading ? 0.7 : 1,
                                cursor: isLoading ? "not-allowed" : "pointer",
                            }}
                            disabled={isLoading}
                        >
                            {isLoading
                                ? "Salvando..."
                                : formMode === "create"
                                    ? "Cadastrar produto"
                                    : "Salvar alterações"}
                        </button>

                        <button
                            type="button"
                            onClick={resetForm}
                            style={secondaryButtonStyle(t)}
                            disabled={isLoading}
                        >
                            Limpar formulário
                        </button>
                    </div>
                </form>
            </section>

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Produtos cadastrados
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Total: {products.length}
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    {products.map((product) => (
                        <div
                            key={product.id}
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
                            <ProductPreview imageUrl={product.imageUrl} name={product.name} t={t} />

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
                                    <div
                                        style={{
                                            fontSize: 18,
                                            fontWeight: 900,
                                            color: t.title,
                                        }}
                                    >
                                        {product.name}
                                    </div>

                                    <Badge
                                        text={product.status === "active" ? "Ativo" : "Inativo"}
                                        color={product.status === "active" ? "#22c55e" : "#ef4444"}
                                    />

                                    <Badge
                                        text={labelFromOptions(CATEGORY_OPTIONS, product.category)}
                                        color="#3b82f6"
                                    />
                                </div>

                                <div style={{ fontSize: 14, color: t.text, lineHeight: 1.5 }}>
                                    SKU: {product.sku} • Custo: {moneyBR(product.costPrice)} • Venda:{" "}
                                    {moneyBR(product.salePrice)} • Estoque: {product.stock}
                                </div>

                                {product.discountPercent > 0 && product.promoPrice !== null ? (
                                    <div
                                        style={{
                                            fontSize: 13,
                                            color: t.text,
                                            lineHeight: 1.5,
                                            marginTop: 6,
                                        }}
                                    >
                                        Promoção: {product.discountPercent}% • Preço promocional:{" "}
                                        <strong style={{ color: t.title }}>{moneyBR(product.promoPrice)}</strong>
                                    </div>
                                ) : null}

                                {product.description ? (
                                    <div
                                        style={{
                                            fontSize: 13,
                                            color: t.text,
                                            lineHeight: 1.5,
                                            marginTop: 6,
                                            opacity: 0.92,
                                        }}
                                    >
                                        {product.description}
                                    </div>
                                ) : null}
                            </div>

                            <div
                                style={{
                                    display: "flex",
                                    gap: 10,
                                    flexWrap: "wrap",
                                    justifyContent: "flex-end",
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => handleEdit(product)}
                                    style={secondaryButtonStyle(t)}
                                >
                                    Editar
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleToggleStatus(product)}
                                    style={secondaryButtonStyle(t)}
                                >
                                    {product.status === "active" ? "Desativar" : "Ativar"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleDelete(product.id)}
                                    style={dangerButtonStyle()}
                                >
                                    Excluir
                                </button>
                            </div>
                        </div>
                    ))}

                    {!products.length && !isLoading ? (
                        <div
                            style={{
                                borderRadius: 18,
                                padding: 18,
                                border: `1px solid ${t.cardBorder}`,
                                background: t.miniBg,
                                color: t.text,
                            }}
                        >
                            Nenhum produto cadastrado.
                        </div>
                    ) : null}
                </div>
            </section>
        </div>
    );
}

function calculatePromoPrice(salePrice: number, discountPercent: number) {
    if (!Number.isFinite(salePrice) || salePrice < 0) return 0;
    if (!Number.isFinite(discountPercent) || discountPercent <= 0) return salePrice;
    const result = salePrice - salePrice * (discountPercent / 100);
    return Number(result.toFixed(2));
}

function labelFromOptions<T extends string>(
    options: SelectOption<T>[],
    value: T
) {
    return options.find((item) => item.value === value)?.label ?? value;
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
        minHeight: 52,
        padding: "0 20px",
        borderRadius: 16,
        border: "1px solid rgba(74, 255, 186, 0.28)",
        background:
            "linear-gradient(180deg, rgba(57,232,169,0.96) 0%, rgba(47,220,159,0.96) 100%)",
        color: "#07261c",
        fontWeight: 900,
        fontSize: 15,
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

function dangerButtonStyle(): React.CSSProperties {
    return {
        minHeight: 48,
        padding: "0 16px",
        borderRadius: 14,
        border: "1px solid rgba(239,68,68,0.28)",
        background: "rgba(239,68,68,0.12)",
        color: "#ef4444",
        fontWeight: 800,
        fontSize: 14,
        cursor: "pointer",
    };
}

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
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

function Field({
    label,
    value,
    onChange,
    placeholder,
    t,
    type = "text",
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    t: ReturnType<typeof getThemeTokens>;
    type?: string;
}) {
    return (
        <div style={{ display: "grid", gap: 8 }}>
            <label style={labelStyle(t)}>{label}</label>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                style={inputStyle(t)}
            />
        </div>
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
                fontSize: 13,
                fontWeight: 800,
                flexShrink: 0,
            }}
        >
            Sem foto
        </div>
    );
}