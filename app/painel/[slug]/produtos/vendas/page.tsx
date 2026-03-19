"use client";
import { shellCard } from "@/components/ui/shellCard";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";
import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type ThemeMode = "dark" | "light";
type SaleStatus = "paid" | "pending" | "cancelled";
type PickupStatus = "waiting" | "delivered";
type FilterSaleStatus = "all" | SaleStatus;
type FilterPickupStatus = "all" | PickupStatus;
type PaymentMethod = "cash" | "pix" | "card" | "other";
type ProductStatus = "active" | "inactive";
type ProductCategory =
    | "pomada"
    | "oleo-barba"
    | "shampoo"
    | "condicionador"
    | "acessorio"
    | "outro";

type SaleItem = {
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    productId: string;
    productName: string;
    productImageUrl: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    saleStatus: SaleStatus;
    pickupStatus: PickupStatus;
    pickupCode: string;
    createdAt: string;
    pickedUpAt: string | null;
    pickedUpBy: string | null;
    source?: "online" | "presential";
    paymentMethod?: PaymentMethod;
    sellerName?: string;
};

type ProductStockItem = {
    id: string;
    name: string;
    imageUrl: string;
    salePrice: number;
    stock: number;
    status: ProductStatus;
    sku: string;
    category: ProductCategory;
    costPrice: number;
    discountPercent: number;
    promoPrice: number | null;
    description: string;
};

type PresentialSaleForm = {
    productId: string;
    quantity: string;
    paymentMethod: PaymentMethod;
    sellerName: string;
    customerName: string;
    customerPhone: string;
};



const SALE_STATUS_OPTIONS: SelectOption<FilterSaleStatus>[] = [
    { label: "Todos", value: "all" },
    { label: "Pago", value: "paid" },
    { label: "Pendente", value: "pending" },
    { label: "Cancelado", value: "cancelled" },
];

const PICKUP_STATUS_OPTIONS: SelectOption<FilterPickupStatus>[] = [
    { label: "Todos", value: "all" },
    { label: "Aguardando retirada", value: "waiting" },
    { label: "Retirado", value: "delivered" },
];

const PAYMENT_METHOD_OPTIONS: SelectOption<PaymentMethod>[] = [
    { label: "Dinheiro", value: "cash" },
    { label: "PIX", value: "pix" },
    { label: "Cartão", value: "card" },
    { label: "Outro", value: "other" },
];

const INITIAL_PRESENTIAL_FORM: PresentialSaleForm = {
    productId: "",
    quantity: "1",
    paymentMethod: "pix",
    sellerName: "João Souza",
    customerName: "",
    customerPhone: "",
};

export default function VendasClient() {

    const params = useParams();
    const slug = String(params?.slug ?? "");
    const [theme, setTheme] = useState<ThemeMode>("dark");
    const [sales, setSales] = useState<SaleItem[]>([]);
    const [products, setProducts] = useState<ProductStockItem[]>([]);
    const [search, setSearch] = useState("");
    const [saleStatusFilter, setSaleStatusFilter] = useState<FilterSaleStatus>("all");
    const [pickupStatusFilter, setPickupStatusFilter] = useState<FilterPickupStatus>("all");
    const [feedback, setFeedback] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [pickupModal, setPickupModal] = useState<{
        open: boolean;
        sale: SaleItem | null;
        code: string;
        error: string;
    }>({
        open: false,
        sale: null,
        code: "",
        error: "",
    });

    const [presentialModalOpen, setPresentialModalOpen] = useState(false);
    const [presentialForm, setPresentialForm] = useState<PresentialSaleForm>(INITIAL_PRESENTIAL_FORM);
    const [presentialError, setPresentialError] = useState("");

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
        loadSales();
    }, [slug]);

    const t = useMemo(() => getThemeTokens(theme), [theme]);

    const salesStats = useMemo(() => {
        let waiting = 0;
        let delivered = 0;

        for (const item of sales) {
            if (item.pickupStatus === "waiting") waiting++;
            if (item.pickupStatus === "delivered") delivered++;
        }

        return {
            total: sales.length,
            waiting,
            delivered,
        };
    }, [sales]);

    const filteredSales = useMemo(() => {
        const term = search.trim().toLowerCase();



        return sales.filter((sale) => {
            const matchSearch =
                !term ||
                sale.orderNumber.toLowerCase().includes(term) ||
                sale.customerName.toLowerCase().includes(term) ||
                sale.customerPhone.toLowerCase().includes(term) ||
                sale.productName.toLowerCase().includes(term) ||
                String(sale.sellerName ?? "").toLowerCase().includes(term);

            const matchSaleStatus =
                saleStatusFilter === "all" || sale.saleStatus === saleStatusFilter;

            const matchPickupStatus =
                pickupStatusFilter === "all" || sale.pickupStatus === pickupStatusFilter;

            return matchSearch && matchSaleStatus && matchPickupStatus;
        });
    }, [sales, search, saleStatusFilter, pickupStatusFilter]);

    const activeProducts = useMemo(
        () => products.filter((product) => product.status === "active"),
        [products]
    );

    const selectedPresentialProduct = useMemo(
        () => products.find((product) => product.id === presentialForm.productId) ?? null,
        [products, presentialForm.productId]
    );

    const presentialQuantity = Math.max(0, Number(presentialForm.quantity || 0));
    const presentialUnitPrice = selectedPresentialProduct
        ? getEffectiveSalePrice(selectedPresentialProduct)
        : 0;

    const presentialTotal =
        selectedPresentialProduct && presentialQuantity > 0
            ? presentialUnitPrice * presentialQuantity
            : 0;

    async function loadProducts() {
        try {
            if (!slug) return;

            const res = await fetch(`/api/painel/${slug}/products`, {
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

    async function loadSales() {
        try {
            if (!slug) return;

            setIsLoading(true);

            const res = await fetch(`/api/painel/${slug}/sales`, {
                cache: "no-store",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao carregar vendas.");
                return;
            }

            setSales(Array.isArray(data?.sales) ? data.sales : []);
        } catch {
            setFeedback("Erro ao carregar vendas.");
        } finally {
            setIsLoading(false);
        }
    }

    const updatePresentialForm = useCallback(
        <K extends keyof PresentialSaleForm>(
            field: K,
            value: PresentialSaleForm[K]
        ) => {
            setPresentialForm((prev) => ({ ...prev, [field]: value }));
            setPresentialError("");
        },
        []
    );

    const openPickupModal = useCallback((sale: SaleItem) => {
        setPickupModal({
            open: true,
            sale,
            code: "",
            error: "",
        });
        setFeedback("");
    }, []);

    const closePickupModal = useCallback(() => {
        setPickupModal({
            open: false,
            sale: null,
            code: "",
            error: "",
        });
    }, []);

    const openPresentialModal = useCallback(() => {
        setPresentialModalOpen(true);
        setPresentialForm(INITIAL_PRESENTIAL_FORM);
        setPresentialError("");
        setFeedback("");
    }, []);

    const closePresentialModal = useCallback(() => {
        setPresentialModalOpen(false);
        setPresentialForm(INITIAL_PRESENTIAL_FORM);
        setPresentialError("");
    }, []);

    function validatePresentialSale() {
        if (!presentialForm.productId) return "Selecione um produto.";
        if (!selectedPresentialProduct) return "Produto inválido.";
        if (selectedPresentialProduct.status !== "active") return "Esse produto está inativo.";
        if (selectedPresentialProduct.stock <= 0) return "Produto sem estoque.";
        if (!presentialForm.quantity.trim()) return "Informe a quantidade.";

        const quantity = Number(presentialForm.quantity);
        if (!Number.isFinite(quantity) || quantity <= 0) {
            return "A quantidade precisa ser maior que zero.";
        }

        if (quantity > selectedPresentialProduct.stock) {
            return `Estoque insuficiente. Disponível: ${selectedPresentialProduct.stock}.`;
        }

        if (!presentialForm.sellerName.trim()) {
            return "Informe quem realizou a venda.";
        }

        return "";
    }

    async function confirmPickup() {
        if (!pickupModal.sale || !slug) return;

        try {
            setIsLoading(true);

            const res = await fetch(`/api/painel/${slug}/sales/${pickupModal.sale.id}/pickup`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    pickupCode: pickupModal.code,
                    pickedUpBy: "Administrador",
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setPickupModal((prev) => ({
                    ...prev,
                    error: data?.details || data?.error || "Erro ao confirmar retirada.",
                }));
                return;
            }

            await loadSales();
            closePickupModal();
            setFeedback("Retirada confirmada com sucesso.");
        } catch {
            setPickupModal((prev) => ({
                ...prev,
                error: "Erro ao confirmar retirada.",
            }));
        } finally {
            setIsLoading(false);
        }
    }

    async function confirmPresentialSale() {
        const error = validatePresentialSale();
        if (error) {
            setPresentialError(error);
            return;
        }

        if (!slug) {
            setPresentialError("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setPresentialError("");
            setFeedback("");

            const res = await fetch(`/api/painel/${slug}/sales`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    productId: presentialForm.productId,
                    quantity: Number(presentialForm.quantity),
                    paymentMethod: presentialForm.paymentMethod,
                    sellerName: presentialForm.sellerName.trim(),
                    customerName: presentialForm.customerName.trim(),
                    customerPhone: presentialForm.customerPhone.trim(),
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setPresentialError(
                    data?.details || data?.error || "Erro ao lançar venda presencial."
                );
                return;
            }

            await loadProducts();
            await loadSales();
            closePresentialModal();

            setFeedback("Venda presencial lançada com sucesso.");
        } catch {
            setPresentialError("Erro ao lançar venda presencial.");
        } finally {
            setIsLoading(false);
        }
    }

    async function archiveOldSales() {
        if (!slug) {
            setFeedback("Slug do cliente não encontrado.");
            return;
        }

        try {
            setIsLoading(true);
            setFeedback("");

            const res = await fetch(`/api/painel/${slug}/sales/archive-old`, {
                method: "PUT",
            });

            const data = await res.json();

            if (!res.ok) {
                setFeedback(data?.details || data?.error || "Erro ao arquivar vendas.");
                return;
            }

            await loadSales();
            setFeedback(data?.message || "Arquivação concluída com sucesso.");
        } catch {
            setFeedback("Erro ao arquivar vendas.");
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
                            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                            alignItems: "end",
                        }}
                    >
                        <div>
                            <div style={{ fontSize: 22, fontWeight: 900, color: t.title }}>
                                Vendas
                            </div>
                            <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                                Acompanhe as vendas dos produtos, confirme retirada e lance vendas presenciais com baixa automática de estoque.
                            </div>
                        </div>

                        <StatCard label="Total de vendas" value={String(salesStats.total)} t={t} />
                        <StatCard label="Aguardando retirada" value={String(salesStats.waiting)} t={t} />
                        <StatCard label="Entregues" value={String(salesStats.delivered)} t={t} />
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
                                    <label style={labelStyle(t)}>Buscar venda</label>
                                    <input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Buscar por pedido, cliente, telefone, produto ou vendedor"
                                        style={inputStyle(t)}
                                    />
                                </div>

                                <CustomSelect
                                    label="Status do pagamento"
                                    value={saleStatusFilter}
                                    onChange={setSaleStatusFilter}
                                    options={SALE_STATUS_OPTIONS}
                                    t={t}
                                />

                                <CustomSelect
                                    label="Status da retirada"
                                    value={pickupStatusFilter}
                                    onChange={setPickupStatusFilter}
                                    options={PICKUP_STATUS_OPTIONS}
                                    t={t}
                                />
                            </div>

                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    onClick={archiveOldSales}
                                    style={secondaryButtonStyle(t)}
                                    disabled={isLoading}
                                >
                                    Arquivar vendas +2 meses
                                </button>

                                <button
                                    type="button"
                                    onClick={openPresentialModal}
                                    style={{
                                        ...primaryButtonStyle(),
                                        opacity: isLoading ? 0.7 : 1,
                                        cursor: isLoading ? "not-allowed" : "pointer",
                                    }}
                                    disabled={isLoading}
                                >
                                    Nova venda presencial
                                </button>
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
                                }}
                            >
                                {feedback}
                            </div>
                        ) : null}
                    </div>

                    <div style={{ display: "grid", gap: 14 }}>
                        {filteredSales.map((sale) => (
                            <div
                                key={sale.id}
                                style={{
                                    borderRadius: 20,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 16,
                                    display: "grid",
                                    gridTemplateColumns: "84px minmax(0, 1fr)",
                                    gap: 16,
                                    alignItems: "center",
                                }}
                            >
                                <ProductPreview imageUrl={sale.productImageUrl} name={sale.productName} t={t} />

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
                                            {sale.orderNumber}
                                        </div>

                                        <Badge
                                            text={
                                                sale.saleStatus === "paid"
                                                    ? "Pago"
                                                    : sale.saleStatus === "pending"
                                                        ? "Pendente"
                                                        : "Cancelado"
                                            }
                                            color={
                                                sale.saleStatus === "paid"
                                                    ? "#22c55e"
                                                    : sale.saleStatus === "pending"
                                                        ? "#f59e0b"
                                                        : "#ef4444"
                                            }
                                        />

                                        <Badge
                                            text={sale.pickupStatus === "waiting" ? "Aguardando retirada" : "Retirado"}
                                            color={sale.pickupStatus === "waiting" ? "#3b82f6" : "#22c55e"}
                                        />

                                        <Badge
                                            text={sale.source === "presential" ? "Presencial" : "Online"}
                                            color={sale.source === "presential" ? "#8b5cf6" : "#06b6d4"}
                                        />
                                    </div>

                                    <div style={{ fontSize: 15, color: t.title, fontWeight: 800 }}>
                                        {sale.productName}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                        Cliente: {sale.customerName} • {sale.customerPhone}
                                    </div>

                                    <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6 }}>
                                        Quantidade: {sale.quantity} • Unitário: {moneyBR(sale.unitPrice)} • Total:{" "}
                                        {moneyBR(sale.totalPrice)}
                                    </div>

                                    {(sale.sellerName || sale.paymentMethod) ? (
                                        <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                            {sale.sellerName ? `Vendedor: ${sale.sellerName}` : ""}
                                            {sale.sellerName && sale.paymentMethod ? " • " : ""}
                                            {sale.paymentMethod ? `Pagamento: ${paymentMethodLabel(sale.paymentMethod)}` : ""}
                                        </div>
                                    ) : null}

                                    {sale.pickupStatus === "delivered" && sale.pickedUpAt ? (
                                        <div style={{ fontSize: 13, color: t.text, lineHeight: 1.6, marginTop: 6 }}>
                                            Retirado em: {formatDateTimeBR(sale.pickedUpAt)}
                                            {sale.pickedUpBy ? ` • Confirmado por: ${sale.pickedUpBy}` : ""}
                                        </div>
                                    ) : null}
                                </div>

                                <div
                                    style={{
                                        display: "flex",
                                        gap: 10,
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        flexWrap: "wrap",
                                        gridColumn: "1 / -1",
                                        paddingTop: 4,
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 12,
                                            color: t.text,
                                            fontWeight: 700,
                                        }}
                                    >
                                        {sale.pickupStatus === "delivered"
                                            ? "Retirada concluída"
                                            : `Código: ${maskPickupCode(sale.pickupCode)}`}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => openPickupModal(sale)}
                                        disabled={
                                            isLoading ||
                                            sale.pickupStatus === "delivered" ||
                                            sale.saleStatus !== "paid"
                                        }
                                        style={{
                                            ...primaryButtonStyle(),
                                            opacity:
                                                isLoading ||
                                                    sale.pickupStatus === "delivered" ||
                                                    sale.saleStatus !== "paid"
                                                    ? 0.55
                                                    : 1,
                                            cursor:
                                                isLoading ||
                                                    sale.pickupStatus === "delivered" ||
                                                    sale.saleStatus !== "paid"
                                                    ? "not-allowed"
                                                    : "pointer",
                                        }}
                                    >
                                        {sale.pickupStatus === "delivered"
                                            ? "Retirada confirmada"
                                            : "Confirmar retirada"}
                                    </button>
                                </div>
                            </div>
                        ))}

                        {!filteredSales.length ? (
                            <div
                                style={{
                                    borderRadius: 18,
                                    padding: 18,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    color: t.text,
                                }}
                            >
                                Nenhuma venda encontrada.
                            </div>
                        ) : null}
                    </div>
                </section>

                <section style={{ ...shellCard(t), padding: 22 }}>
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: t.title }}>
                            Estoque rápido
                        </div>
                        <div style={{ fontSize: 14, color: t.text, marginTop: 6 }}>
                            Visual simples para conferir a baixa automática após as vendas presenciais.
                        </div>
                    </div>

                    <div style={{ display: "grid", gap: 12 }}>
                        {activeProducts.map((product) => (
                            <div
                                key={product.id}
                                style={{
                                    borderRadius: 18,
                                    border: `1px solid ${t.cardBorder}`,
                                    background: t.miniBg,
                                    padding: 14,
                                    display: "grid",
                                    gridTemplateColumns: "72px minmax(0,1fr)",
                                    gap: 14,
                                    alignItems: "center",
                                }}
                            >
                                <ProductPreview
                                    imageUrl={product.imageUrl}
                                    name={product.name}
                                    t={t}
                                />

                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                        {product.name}
                                    </div>

                                    <div
                                        style={{
                                            gridColumn: "1 / -1",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            flexWrap: "wrap",
                                            gap: 10,
                                            marginTop: 8,
                                        }}
                                    >
                                        <div style={{ fontSize: 14, color: t.text }}>
                                            Valor: {moneyBR(getEffectiveSalePrice(product))}
                                        </div>

                                        <div style={{ textAlign: "right" }}>
                                            <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                                Estoque
                                            </div>
                                            <div
                                                style={{
                                                    fontSize: 24,
                                                    fontWeight: 900,
                                                    color: product.stock > 0 ? t.title : "#ef4444",
                                                    marginTop: 4,
                                                }}
                                            >
                                                {product.stock}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            {pickupModal.open && pickupModal.sale ? (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        display: "grid",
                        placeItems: "center",
                        zIndex: 100,
                        padding: 20,
                    }}
                >
                    <div
                        style={{
                            width: "min(520px, 100%)",
                            borderRadius: 24,
                            background: t.cardBg,
                            border: `1px solid ${t.cardBorder}`,
                            boxShadow: t.cardShadow,
                            padding: 22,
                        }}
                    >
                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginBottom: 8 }}>
                            Confirmar retirada
                        </div>

                        <div style={{ fontSize: 14, color: t.text, lineHeight: 1.6, marginBottom: 18 }}>
                            Digite o código informado ao cliente para liberar a retirada do pedido{" "}
                            <strong>{pickupModal.sale.orderNumber}</strong>.
                        </div>

                        <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
                            <label style={labelStyle(t)}>Código de retirada</label>
                            <input
                                value={pickupModal.code}
                                onChange={(e) =>
                                    setPickupModal((prev) => ({
                                        ...prev,
                                        code: e.target.value,
                                        error: "",
                                    }))
                                }
                                placeholder="Digite o código"
                                style={inputStyle(t)}
                            />
                        </div>

                        {pickupModal.error ? (
                            <div
                                style={{
                                    borderRadius: 14,
                                    padding: "12px 14px",
                                    background: "rgba(239,68,68,0.10)",
                                    border: "1px solid rgba(239,68,68,0.18)",
                                    color: "#ef4444",
                                    fontSize: 14,
                                    fontWeight: 700,
                                    marginBottom: 14,
                                }}
                            >
                                {pickupModal.error}
                            </div>
                        ) : null}

                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                            <button
                                type="button"
                                onClick={confirmPickup}
                                style={{
                                    ...primaryButtonStyle(),
                                    opacity: isLoading ? 0.7 : 1,
                                    cursor: isLoading ? "not-allowed" : "pointer",
                                }}
                                disabled={isLoading}
                            >
                                Confirmar retirada
                            </button>

                            <button
                                type="button"
                                onClick={closePickupModal}
                                style={secondaryButtonStyle(t)}
                                disabled={isLoading}
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}

            {presentialModalOpen ? (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        display: "grid",
                        placeItems: "center",
                        zIndex: 110,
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
                                Nova venda presencial
                            </div>
                            <div style={{ fontSize: 14, color: t.text, marginTop: 6, lineHeight: 1.6 }}>
                                Lance a venda no balcão e o sistema fará a baixa automática do estoque.
                            </div>
                        </div>

                        <div style={{ display: "grid", gap: 14 }}>
                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "minmax(0,1fr) 140px",
                                }}
                            >
                                <CustomSelect
                                    label="Produto"
                                    value={presentialForm.productId}
                                    onChange={(value) => updatePresentialForm("productId", value)}
                                    options={activeProducts.map((product) => ({
                                        label: `${product.name} • Estoque: ${product.stock}`,
                                        value: product.id,
                                    }))}
                                    t={t}
                                />

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Quantidade</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={presentialForm.quantity}
                                        onChange={(e) => updatePresentialForm("quantity", e.target.value)}
                                        placeholder="1"
                                        style={inputStyle(t)}
                                    />
                                </div>
                            </div>

                            {selectedPresentialProduct ? (
                                <div
                                    style={{
                                        borderRadius: 18,
                                        border: `1px solid ${t.cardBorder}`,
                                        background: t.miniBg,
                                        padding: 14,
                                        display: "grid",
                                        gridTemplateColumns: "84px minmax(0,1fr) auto",
                                        gap: 14,
                                        alignItems: "center",
                                    }}
                                >
                                    <ProductPreview
                                        imageUrl={selectedPresentialProduct.imageUrl}
                                        name={selectedPresentialProduct.name}
                                        t={t}
                                    />

                                    <div>
                                        <div style={{ fontSize: 16, fontWeight: 900, color: t.title }}>
                                            {selectedPresentialProduct.name}
                                        </div>
                                        <div style={{ fontSize: 14, color: t.text, marginTop: 4 }}>
                                            Unitário: {moneyBR(presentialUnitPrice)} • Estoque atual: {selectedPresentialProduct.stock}
                                        </div>
                                    </div>

                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontSize: 12, color: t.text, fontWeight: 700 }}>
                                            Total
                                        </div>
                                        <div style={{ fontSize: 22, fontWeight: 900, color: t.title, marginTop: 4 }}>
                                            {moneyBR(presentialTotal)}
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                                }}
                            >
                                <CustomSelect
                                    label="Forma de pagamento"
                                    value={presentialForm.paymentMethod}
                                    onChange={(value) => updatePresentialForm("paymentMethod", value)}
                                    options={PAYMENT_METHOD_OPTIONS}
                                    t={t}
                                />

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Vendedor</label>
                                    <input
                                        value={presentialForm.sellerName}
                                        onChange={(e) => updatePresentialForm("sellerName", e.target.value)}
                                        placeholder="Nome do barbeiro"
                                        style={inputStyle(t)}
                                    />
                                </div>
                            </div>

                            <div
                                style={{
                                    display: "grid",
                                    gap: 14,
                                    gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                                }}
                            >
                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Cliente</label>
                                    <input
                                        value={presentialForm.customerName}
                                        onChange={(e) => updatePresentialForm("customerName", e.target.value)}
                                        placeholder="Opcional"
                                        style={inputStyle(t)}
                                    />
                                </div>

                                <div style={{ display: "grid", gap: 8 }}>
                                    <label style={labelStyle(t)}>Telefone</label>
                                    <input
                                        value={presentialForm.customerPhone}
                                        onChange={(e) => updatePresentialForm("customerPhone", e.target.value)}
                                        placeholder="Opcional"
                                        style={inputStyle(t)}
                                    />
                                </div>
                            </div>

                            {presentialError ? (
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
                                    {presentialError}
                                </div>
                            ) : null}

                            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    onClick={confirmPresentialSale}
                                    style={{
                                        ...primaryButtonStyle(),
                                        opacity: isLoading ? 0.7 : 1,
                                        cursor: isLoading ? "not-allowed" : "pointer",
                                    }}
                                    disabled={isLoading}
                                >
                                    Confirmar venda presencial
                                </button>

                                <button
                                    type="button"
                                    onClick={closePresentialModal}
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

function calculatePromoPrice(salePrice: number, discountPercent: number) {
    if (!Number.isFinite(salePrice) || salePrice < 0) return 0;
    if (!Number.isFinite(discountPercent) || discountPercent <= 0) return salePrice;

    const result = salePrice - salePrice * (discountPercent / 100);
    return Number(result.toFixed(2));
}

function getEffectiveSalePrice(product: ProductStockItem) {
    if (product.discountPercent > 0 && product.promoPrice != null) {
        return product.promoPrice;
    }

    if (product.discountPercent > 0) {
        return calculatePromoPrice(product.salePrice, product.discountPercent);
    }

    return product.salePrice;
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

function moneyBR(value: number) {
    return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function paymentMethodLabel(value: PaymentMethod) {
    if (value === "cash") return "Dinheiro";
    if (value === "pix") return "PIX";
    if (value === "card") return "Cartão";
    return "Outro";
}

function maskPickupCode(code: string) {
    return `••${code.slice(-2)}`;
}

function formatDateTimeBR(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
    });
}

const Badge = memo(function Badge({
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
});



const ProductPreview = memo(function ProductPreview({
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
});

const StatCard = memo(function StatCard({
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
});

