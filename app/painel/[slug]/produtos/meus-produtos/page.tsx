"use client";
import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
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

export default function MeusProdutosClient() {
    const params = useParams<{ slug: string }>();
    const slug = String(params?.slug ?? "").trim();

    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [products, setProducts] = useState<ProductItem[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    const editingProduct = products.find((item) => item.id === editingId) || null;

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
                setFeedback(data?.details || data?.error || "Erro ao carregar produtos.");
                return;
            }

            setProducts(Array.isArray(data?.products) ? data.products : []);
        } catch {
            setFeedback("Erro ao carregar produtos.");
        } finally {
            setIsLoading(false);
        }
    }

    function openEdit(product: ProductItem) {
        setEditingId(product.id);
        setForm({
            name: product.name,
            imageUrl: product.imageUrl || "",
            sku: product.sku,
            category: product.category,
            costPrice: String(product.costPrice),
            salePrice: String(product.salePrice),
            discountPercent: String(product.discountPercent ?? 0),
            stock: String(product.stock),
            description: product.description || "",
            status: product.status,
            minStock: String(product.minStock ?? 3),
            lowStockAlert: product.lowStockAlert ?? true,
        });
        setFeedback("");
        if (fileInputRef.current) fileInputRef.current.value = "";
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function closeEdit() {
        setEditingId(null);
        setForm(INITIAL_FORM);
        setFeedback("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    function updateForm<K extends keyof ProductFormState>(
        field: K,
        value: ProductFormState[K]
    ) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    function validateForm() {
        if (!form.name.trim()) return "Informe o nome do produto.";
        if (!form.sku.trim()) return "Informe o SKU/código interno.";
        if (!form.costPrice.trim()) return "Informe o custo do produto.";
        if (!form.salePrice.trim()) return "Informe o valor final do produto.";
        if (!form.stock.trim()) return "Informe o estoque.";
        if (!form.minStock.trim()) return "Informe o estoque mínimo.";

        const costPrice = Number(form.costPrice.replace(",", "."));
        const salePrice = Number(form.salePrice.replace(",", "."));
        const discountPercent = Number((form.discountPercent || "0").replace(",", "."));
        const stock = Number(form.stock);
        const minStock = Number((form.minStock || "0").replace(",", "."));

        if (!Number.isFinite(minStock) || minStock < 0) return "Estoque mínimo inválido.";

        if (!Number.isFinite(costPrice) || costPrice < 0) return "Custo inválido.";
        if (!Number.isFinite(salePrice) || salePrice < 0) return "Valor final inválido.";
        if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
            return "O desconto deve ficar entre 0 e 100.";
        }
        if (!Number.isFinite(stock) || stock < 0) return "Estoque inválido.";

        const duplicatedSku = products.some(
            (product) =>
                product.sku.trim().toLowerCase() === form.sku.trim().toLowerCase() &&
                product.id !== editingId
        );

        if (duplicatedSku) {
            return "Já existe outro produto com esse SKU.";
        }

        return "";
    }

    async function saveEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editingId) return;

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
            const discountPercent = Number((form.discountPercent || "0").replace(",", "."));
            const stock = Number(form.stock);
            const minStock = Number(form.minStock.replace(",", "."));
            const promoPrice =
                discountPercent > 0 ? calculatePromoPrice(salePrice, discountPercent) : null;

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/products/${editingId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: form.name.trim(),
                        imageUrl: form.imageUrl || "",
                        sku: form.sku.trim(),
                        category: form.category,
                        costPrice,
                        salePrice,
                        discountPercent,
                        promoPrice,
                        stock,
                        description: form.description.trim(),
                        status: form.status,
                        minStock,
                        lowStockAlert: form.lowStockAlert,
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao atualizar produto.");
                return;
            }

            await loadProducts();
            closeEdit();
            setFeedback("Produto atualizado com sucesso.");
        } catch {
            setFeedback("Erro ao atualizar produto.");
        } finally {
            setIsLoading(false);
        }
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
                        imageUrl: product.imageUrl || "",
                        sku: product.sku,
                        category: product.category,
                        costPrice: product.costPrice,
                        salePrice: product.salePrice,
                        discountPercent: product.discountPercent,
                        promoPrice:
                            product.discountPercent > 0
                                ? calculatePromoPrice(product.salePrice, product.discountPercent)
                                : null,
                        stock: product.stock,
                        minStock: product.minStock,
                        lowStockAlert: product.lowStockAlert,
                        description: product.description || "",
                        status: product.status === "active" ? "inactive" : "active",
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao alterar status do produto.");
                return;
            }

            await loadProducts();
            setFeedback("Status do produto atualizado.");
        } catch {
            setFeedback("Erro ao alterar status do produto.");
        } finally {
            setIsLoading(false);
        }
    }

    async function handleQuickDiscount(product: ProductItem, delta: number) {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const nextDiscount = Math.max(0, Math.min(100, product.discountPercent + delta));
            const nextPromoPrice =
                nextDiscount > 0 ? calculatePromoPrice(product.salePrice, nextDiscount) : null;

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/products/${product.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: product.name,
                        imageUrl: product.imageUrl || "",
                        sku: product.sku,
                        category: product.category,
                        costPrice: product.costPrice,
                        salePrice: product.salePrice,
                        discountPercent: nextDiscount,
                        promoPrice: nextPromoPrice,
                        stock: product.stock,
                        minStock: product.minStock,
                        lowStockAlert: product.lowStockAlert,
                        description: product.description || "",
                        status: product.status,
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao atualizar desconto.");
                return;
            }

            await loadProducts();
            setFeedback("Desconto atualizado.");
        } catch {
            setFeedback("Erro ao atualizar desconto.");
        } finally {
            setIsLoading(false);
        }
    }

    async function handleQuickStock(product: ProductItem, delta: number) {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const nextStock = Math.max(0, product.stock + delta);

            const res = await fetch(
                `/api/painel/${encodeURIComponent(slug)}/products/${product.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: product.name,
                        imageUrl: product.imageUrl || "",
                        sku: product.sku,
                        category: product.category,
                        costPrice: product.costPrice,
                        salePrice: product.salePrice,
                        discountPercent: product.discountPercent,
                        promoPrice:
                            product.discountPercent > 0
                                ? calculatePromoPrice(product.salePrice, product.discountPercent)
                                : null,
                        stock: nextStock,
                        minStock: product.minStock,
                        lowStockAlert: product.lowStockAlert,
                        description: product.description || "",
                        status: product.status,
                    }),
                }
            );

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao atualizar estoque.");
                return;
            }

            await loadProducts();
            setFeedback("Estoque atualizado.");
        } catch {
            setFeedback("Erro ao atualizar estoque.");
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
            {editingProduct ? (
                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ marginBottom: 18 }}>
                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                            Editar produto
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Ajuste foto, desconto, estoque, status e dados gerais do produto.
                        </div>
                    </div>

                    <form onSubmit={saveEdit} style={{ display: "grid", gap: 14 }}>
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
                                <ProductPreview imageUrl={form.imageUrl} name={form.name || "Produto"} t={t} large />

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
                                                if (fileInputRef.current) fileInputRef.current.value = "";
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

                        <div
                            style={{
                                borderRadius: 16,
                                border: `1px solid ${t.inputBorder}`,
                                background: t.controlBg,
                                padding: 12,
                                display: "grid",
                                gap: 10,
                            }}
                        >
                            <label
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 10,
                                    color: t.title,
                                    fontSize: 14,
                                    fontWeight: 800,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={form.lowStockAlert}
                                    onChange={(e) => updateForm("lowStockAlert", e.target.checked)}
                                />
                                Ativar alerta de estoque baixo
                            </label>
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

                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                            <button
                                type="submit"
                                style={{
                                    ...primaryButtonStyle(),
                                    opacity: isLoading ? 0.7 : 1,
                                    cursor: isLoading ? "not-allowed" : "pointer",
                                }}
                                disabled={isLoading}
                            >
                                {isLoading ? "Salvando..." : "Salvar alterações"}
                            </button>

                            <button
                                type="button"
                                onClick={closeEdit}
                                style={secondaryButtonStyle(t)}
                                disabled={isLoading}
                            >
                                Cancelar edição
                            </button>
                        </div>
                    </form>
                </section>
            ) : null}

            <section style={{ ...shellCard(t), padding: 22 }}>
                <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                        Meus Produtos
                    </div>
                    <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                        Gerencie desconto, estoque, status, foto e edição dos produtos.
                    </div>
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
                            marginBottom: 16,
                        }}
                    >
                        {feedback}
                    </div>
                ) : null}

                <div style={{ display: "grid", gap: 14 }}>
                    {products.map((product) => {
                        const saleWithDiscount = getDiscountedPrice(product.salePrice, product.discountPercent);
                        const isOutOfStock = product.stock <= 0;
                        const isLowStock =
                            product.lowStockAlert && product.stock > 0 && product.stock <= product.minStock;
                        const suggestedRestock = Math.max(product.minStock * 2 - product.stock, 1);
                        return (
                            <div
                                key={product.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "96px minmax(0, 1fr) auto",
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

                                        {isOutOfStock ? (
                                            <Badge text="Sem estoque" color="#ef4444" />
                                        ) : null}

                                        {isLowStock ? (
                                            <Badge text="Estoque baixo" color="#f59e0b" />
                                        ) : null}

                                        {product.discountPercent > 0 ? (
                                            <Badge
                                                text={`${product.discountPercent}% OFF`}
                                                color="#f59e0b"
                                            />
                                        ) : null}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.5 }}>
                                        SKU: {product.sku} • Custo: {moneyBR(product.costPrice)} • Venda:{" "}
                                        {moneyBR(product.salePrice)} • Estoque: {product.stock}
                                    </div>

                                    <div style={{ fontSize: 13, color: t.text, lineHeight: 1.5, marginTop: 6 }}>
                                        Estoque mínimo: <strong style={{ color: t.title }}>{product.minStock}</strong>
                                        {isLowStock ? (
                                            <>
                                                {" "}• Sugestão de reposição:{" "}
                                                <strong style={{ color: "#f59e0b" }}>{suggestedRestock} unidade(s)</strong>
                                            </>
                                        ) : null}
                                    </div>

                                    <div
                                        style={{
                                            marginTop: 6,
                                            fontSize: 14,
                                            color: t.title,
                                            fontWeight: 800,
                                        }}
                                    >
                                        Preço com desconto: {moneyBR(saleWithDiscount)}
                                    </div>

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
                                        display: "grid",
                                        gap: 10,
                                        justifyItems: "end",
                                    }}
                                >
                                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                        <button
                                            type="button"
                                            onClick={() => openEdit(product)}
                                            style={secondaryButtonStyle(t)}
                                            disabled={isLoading}
                                        >
                                            Editar
                                        </button>

                                        {isOutOfStock ? (
                                            <div
                                                style={{
                                                    marginTop: 8,
                                                    fontSize: 13,
                                                    fontWeight: 800,
                                                    color: "#ef4444",
                                                    textAlign: "right",
                                                }}
                                            >
                                                Produto indisponível para venda até nova reposição.
                                            </div>
                                        ) : null}

                                        <button
                                            type="button"
                                            onClick={() => handleToggleStatus(product)}
                                            style={secondaryButtonStyle(t)}
                                            disabled={isLoading}
                                        >
                                            {product.status === "active" ? "Desativar" : "Ativar"}
                                        </button>
                                    </div>

                                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                        <MiniControl
                                            label="Desconto"
                                            value={`${product.discountPercent}%`}
                                            onMinus={() => handleQuickDiscount(product, -5)}
                                            onPlus={() => handleQuickDiscount(product, 5)}
                                            t={t}
                                        />

                                        <MiniControl
                                            label="Estoque"
                                            value={String(product.stock)}
                                            onMinus={() => handleQuickStock(product, -1)}
                                            onPlus={() => handleQuickStock(product, 1)}
                                            t={t}
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}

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
            controlBg: "rgba(255,255,255,0.72)",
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
        controlBg: "rgba(255,255,255,0.04)",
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

function getDiscountedPrice(price: number, discountPercent: number) {
    const discountValue = (price * discountPercent) / 100;
    return Math.max(0, price - discountValue);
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
    large = false,
}: {
    imageUrl: string;
    name: string;
    t: ReturnType<typeof getThemeTokens>;
    large?: boolean;
}) {
    const size = large ? 120 : 84;

    if (imageUrl) {
        return (
            <div
                style={{
                    width: size,
                    height: size,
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
                width: size,
                height: size,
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

function MiniControl({
    label,
    value,
    onMinus,
    onPlus,
    t,
}: {
    label: string;
    value: string;
    onMinus: () => void;
    onPlus: () => void;
    t: ReturnType<typeof getThemeTokens>;
}) {
    return (
        <div
            style={{
                minWidth: 170,
                borderRadius: 16,
                border: `1px solid ${t.inputBorder}`,
                background: t.controlBg,
                padding: 10,
                display: "grid",
                gap: 8,
            }}
        >
            <div style={{ fontSize: 12, fontWeight: 800, color: t.text }}>{label}</div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "40px 1fr 40px",
                    gap: 8,
                    alignItems: "center",
                }}
            >
                <button type="button" onClick={onMinus} style={controlButtonStyle(t)}>
                    −
                </button>

                <div
                    style={{
                        minHeight: 40,
                        borderRadius: 12,
                        border: `1px solid ${t.inputBorder}`,
                        background: t.inputBg,
                        display: "grid",
                        placeItems: "center",
                        color: t.title,
                        fontWeight: 900,
                        fontSize: 14,
                    }}
                >
                    {value}
                </div>

                <button type="button" onClick={onPlus} style={controlButtonStyle(t)}>
                    +
                </button>
            </div>
        </div>
    );
}

function controlButtonStyle(
    t: ReturnType<typeof getThemeTokens>
): React.CSSProperties {
    return {
        width: 40,
        height: 40,
        borderRadius: 12,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        fontWeight: 900,
        fontSize: 20,
        cursor: "pointer",
    };
}