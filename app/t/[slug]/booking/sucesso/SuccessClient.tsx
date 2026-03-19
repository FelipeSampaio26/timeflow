"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type TenantBrand = {
    logoUrl: string | null;
    bgUrl: string | null;
    primaryColor: string | null;
    logoX: number | null;
    logoY: number | null;
    logoSize: number | null;
};

type TenantPublicResponse = {
    tenant?: {
        id?: string;
        name?: string;
        slug?: string;
        themeJson?: any;
        siteConfigJson?: any;
        brand?: TenantBrand;
    };
};

type BookingResponse = {
    ok?: boolean;
    booking?: {
        id: string;
        tenant_slug?: string;
        staff_name?: string;
        service_name?: string;
        date_iso?: string;
        time?: string;
        customer_name?: string;
        customer_phone?: string;
        customer_email?: string;
        payment_status?: string;
        created_at?: number | string;
    };
    error?: string;
};

type SaleItemSummary = {
    id?: string;
    productId?: string;
    product_id?: string;
    name?: string;
    product_name?: string;
    quantity?: number;
    unitPrice?: number;
    unit_price?: number;
    totalPrice?: number;
    total_price?: number;
    imageUrl?: string | null;
    product_image_url?: string | null;
};

type SaleSummary = {
    id?: string;
    orderNumber?: string;
    order_number?: string;
    totalAmount?: number;
    total_amount?: number;
    pickupCode?: string;
    pickup_code?: string;
    pickupStatus?: string;
    pickup_status?: string;
    paymentMethod?: string;
    payment_method?: string;
    saleStatus?: string;
    sale_status?: string;
};

type SuccessPayload = {
    booking?: BookingResponse["booking"] | null;
    sale?: SaleSummary | null;
    saleItems?: SaleItemSummary[];
};

type NotificationsConfig = {
    ownerWhatsapp: string;
};


export default function SuccessClient({
    slug,
    bookingId,
    saleId,
    mode,
}: {
    slug: string;
    bookingId: string;
    saleId: string;
    mode: "booking" | "products" | "booking-products";
}) {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [tenantName, setTenantName] = useState("TimeFlow");
    const [brand, setBrand] = useState<TenantBrand | null>(null);
    const [primary, setPrimary] = useState("#22c55e");
    const [booking, setBooking] = useState<BookingResponse["booking"] | null>(null);
    const [ownerWhatsapp, setOwnerWhatsapp] = useState("");
    const [notFound, setNotFound] = useState(false);
    const [showConfetti, setShowConfetti] = useState(true);

    const [sale, setSale] = useState<SaleSummary | null>(null);
    const [saleItems, setSaleItems] = useState<SaleItemSummary[]>([]);

    useEffect(() => {
        const t = window.setTimeout(() => setShowConfetti(false), 2400);
        return () => window.clearTimeout(t);
    }, []);

    useEffect(() => {
        let alive = true;

        async function loadAll() {
            try {
                setLoading(true);

                let nextBooking: BookingResponse["booking"] | null = null;
                let nextSale: SaleSummary | null = null;
                let nextSaleItems: SaleItemSummary[] = [];

                const tenantPromise = fetch(`/api/public/tenant/${slug}`, {
                    cache: "no-store",
                });

                const bookingPromise =
                    bookingId
                        ? fetch(
                            `/api/public/booking?id=${encodeURIComponent(
                                bookingId
                            )}&tenant=${encodeURIComponent(slug)}`,
                            { cache: "no-store" }
                        )
                        : Promise.resolve(null);

                const [tenantRes, bookingRes] = await Promise.all([
                    tenantPromise,
                    bookingPromise,
                ]);

                if (tenantRes.ok) {
                    const tenantData = (await tenantRes.json()) as TenantPublicResponse;
                    const t = tenantData?.tenant;

                    const themeFromDb = t?.themeJson ?? {};
                    const site = t?.siteConfigJson ?? {};
                    const themeColors = site?.themeColors ?? {};
                    const notifications: NotificationsConfig = site?.notifications ?? {
                        ownerWhatsapp: "",
                    };

                    const p = clampColor(
                        t?.brand?.primaryColor ||
                        themeColors?.primary ||
                        themeFromDb?.primary ||
                        "#22c55e",
                        "#22c55e"
                    );

                    if (!alive) return;

                    setPrimary(p);
                    setTenantName(String(t?.name ?? "TimeFlow"));
                    setBrand(t?.brand ?? null);
                    setOwnerWhatsapp(onlyDigits(notifications?.ownerWhatsapp ?? ""));
                }

                if (bookingRes) {
                    const bookingData = (await bookingRes.json()) as BookingResponse;

                    if (!alive) return;

                    if (bookingRes.ok && bookingData?.booking) {
                        nextBooking = bookingData.booking;
                    }
                }

                try {
                    const raw = localStorage.getItem(`timeflow:lastSuccess:${slug}`);
                    if (raw) {
                        const parsed = JSON.parse(raw) as SuccessPayload;

                        if (!alive) return;

                        if (parsed?.sale) {
                            nextSale = parsed.sale;
                        }

                        if (Array.isArray(parsed?.saleItems)) {
                            nextSaleItems = parsed.saleItems;
                        }

                        if (!nextBooking && parsed?.booking) {
                            nextBooking = parsed.booking;
                        }
                    }
                } catch {
                    // silêncio
                }

                if (!alive) return;

                setBooking(nextBooking);
                setSale(nextSale);
                setSaleItems(nextSaleItems);

                const needBooking = mode === "booking" || mode === "booking-products";
                const needSale = mode === "products" || mode === "booking-products";

                const bookingMissing = needBooking && !nextBooking;
                const saleMissing = needSale && !nextSale;

                setNotFound(bookingMissing || saleMissing);
            } catch {
                if (!alive) return;
                setNotFound(true);
            } finally {
                if (alive) setLoading(false);
            }
        }

        loadAll();

        return () => {
            alive = false;
        };
    }, [slug, bookingId, saleId, mode]);

    const bgUrl = brand?.bgUrl ?? null;
    const logoUrl = brand?.logoUrl ?? null;

    const dateLabel = useMemo(() => {
        if (!booking?.date_iso) return "Data não informada";
        return formatDatePtBr(booking.date_iso);
    }, [booking?.date_iso]);

    const shortDateLabel = useMemo(() => {
        if (!booking?.date_iso) return "—";
        return formatDateShortPtBr(booking.date_iso);
    }, [booking?.date_iso]);

    const timeLabel = booking?.time || "Horário não informado";
    const staffLabel = booking?.staff_name || "Profissional não informado";
    const serviceLabel = booking?.service_name || "Serviço não informado";
    const customerLabel = booking?.customer_name || "Cliente";
    const phoneLabel = booking?.customer_phone || "Não informado";
    const emailLabel = booking?.customer_email || "Não informado";
    const paymentLabel = humanPaymentStatus(booking?.payment_status);

    const pickupCodeLabel = useMemo(() => {
        return (
            sale?.pickupCode ||
            sale?.pickup_code ||
            "Não informado"
        );
    }, [sale]);

    const saleOrderNumberLabel = useMemo(() => {
        return (
            sale?.orderNumber ||
            sale?.order_number ||
            saleId ||
            "Pedido"
        );
    }, [sale, saleId]);

    const saleTotalLabel = useMemo(() => {
        const total =
            Number(sale?.totalAmount ?? sale?.total_amount ?? 0);

        return total > 0
            ? total.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
            })
            : "R$ 0,00";
    }, [sale]);

    const saleStatusLabel = useMemo(() => {
        const raw = String(
            sale?.saleStatus ||
            sale?.sale_status ||
            ""
        ).toLowerCase();

        if (raw === "paid") return "Pago";
        if (raw === "pending") return "Pendente";
        if (raw === "cancelled") return "Cancelado";
        return "Confirmado";
    }, [sale]);

    const pickupStatusLabel = useMemo(() => {
        const raw = String(
            sale?.pickupStatus ||
            sale?.pickup_status ||
            ""
        ).toLowerCase();

        if (raw === "delivered") return "Retirado";
        if (raw === "waiting") return "Aguardando retirada";
        return "Aguardando retirada";
    }, [sale]);

    const saleItemsTotalCount = useMemo(() => {
        return saleItems.reduce((acc, item) => {
            return acc + Number(item.quantity || 0);
        }, 0);
    }, [saleItems]);

    const modeTitle = useMemo(() => {
        if (mode === "products") return "Compra confirmada com sucesso.";
        if (mode === "booking-products") return "Agendamento e compra confirmados.";
        return "Seu horário foi reservado com sucesso.";
    }, [mode]);

    const modeSubtitle = useMemo(() => {
        if (mode === "products") {
            return "Seu pedido foi registrado e agora você já pode acompanhar os itens e o código de retirada.";
        }

        if (mode === "booking-products") {
            return "Seu agendamento foi confirmado e seus produtos já ficaram vinculados ao pedido para retirada.";
        }

        return "Tudo confirmado. Agora sua tela de sucesso tem presença de produto grande: elegante, clara e com assinatura visual do estabelecimento.";
    }, [mode]);

    const whatsappUrl = useMemo(() => {
        if (!ownerWhatsapp) return "";

        const lines = [
            mode === "products"
                ? "Olá! Minha compra foi confirmada."
                : mode === "booking-products"
                    ? "Olá! Meu agendamento e minha compra foram confirmados."
                    : "Olá! Meu agendamento foi confirmado.",
            "",
            booking?.id ? `Agendamento: ${booking.id}` : null,
            saleOrderNumberLabel ? `Pedido: ${saleOrderNumberLabel}` : null,
            sale && pickupCodeLabel !== "Não informado"
                ? `Código de retirada: ${pickupCodeLabel}`
                : null,
            `Cliente: ${customerLabel}`,
            booking ? `Serviço: ${serviceLabel}` : null,
            booking ? `Data: ${dateLabel}` : null,
            booking ? `Horário: ${timeLabel}` : null,
        ].filter(Boolean);

        return `https://wa.me/${ownerWhatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
    }, [
        ownerWhatsapp,
        mode,
        booking,
        sale,
        pickupCodeLabel,
        saleOrderNumberLabel,
        customerLabel,
        serviceLabel,
        dateLabel,
        timeLabel,
    ]);

    if (loading) {
        return (
            <ScreenShell bgUrl={bgUrl}>
                <div style={loadingWrap}>
                    <div style={spinner(primary)} />
                    <div style={{ fontSize: 18, fontWeight: 900 }}>Preparando sua confirmação</div>
                    <div style={{ opacity: 0.72 }}>Seu comprovante está vestindo roupa de gala ✨</div>
                </div>

                <style>{spinCss}</style>
            </ScreenShell>
        );
    }

    const requiresBooking = mode === "booking" || mode === "booking-products";
    const requiresSale = mode === "products" || mode === "booking-products";

    if (
        notFound ||
        (requiresBooking && !booking) ||
        (requiresSale && !sale)
    ) {
        return (
            <ScreenShell bgUrl={bgUrl}>
                <div style={centerCard}>
                    {logoUrl ? <img src={logoUrl} alt="Logo do estabelecimento" style={logoTop} /> : null}

                    <div style={badgeWarn}>Agendamento não encontrado</div>
                    <h1 style={titleStyle}>Não consegui carregar sua confirmação</h1>
                    <p style={subtitleStyle}>
                        Pode ser que o link esteja incompleto ou a página tenha sido aberta antes do
                        agendamento finalizar.
                    </p>

                    <div style={actionRowCenter}>
                        <button onClick={() => router.push(`/t/${slug}/booking`)} style={primaryButton(primary)}>
                            Voltar para o agendamento
                        </button>

                        <button onClick={() => window.location.reload()} style={ghostButton}>
                            Recarregar
                        </button>
                    </div>
                </div>
            </ScreenShell>
        );
    }

    return (
        <ScreenShell bgUrl={bgUrl}>
            <div style={pageWrap}>
                {showConfetti ? <ConfettiLayer primary={primary} /> : null}

                <div style={ambientGlow(primary)} />
                <div style={ambientGlow2(primary)} />

                <section style={heroShell}>
                    <div style={heroTopRow}>
                        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                            {logoUrl ? (
                                <img src={logoUrl} alt="Logo do estabelecimento" style={heroLogo} />
                            ) : (
                                <div style={heroLogoFallback(primary)}>
                                    {tenantName.slice(0, 1).toUpperCase()}
                                </div>
                            )}

                            <div>
                                <div style={miniLabel}>CONFIRMAÇÃO PREMIUM</div>
                                <div style={brandName}>{tenantName}</div>
                            </div>
                        </div>

                        <div style={successPill(primary)}>Agendamento confirmado</div>
                    </div>

                    <div style={checkStage}>
                        <div style={checkHalo(primary)} />
                        <div style={checkDisc(primary)}>
                            <span style={checkMark}>✓</span>
                        </div>
                    </div>

                    <h1 style={heroTitle}>{modeTitle}</h1>
                    <p style={heroSubtitle}>{modeSubtitle}</p>

                    <div style={heroMetrics}>
                        {booking ? (
                            <MetricCard label="Agendamento" value={booking.id} />
                        ) : null}

                        {sale ? (
                            <MetricCard label="Pedido" value={saleOrderNumberLabel} />
                        ) : null}

                        {sale ? (
                            <MetricCard label="Retirada" value={pickupCodeLabel} />
                        ) : null}

                        <MetricCard
                            label="Pagamento"
                            value={booking ? paymentLabel : saleStatusLabel}
                        />

                        {booking ? (
                            <MetricCard label="Data" value={shortDateLabel} />
                        ) : null}

                        {booking ? (
                            <MetricCard label="Horário" value={timeLabel} />
                        ) : null}

                        {sale ? (
                            <MetricCard label="Total" value={saleTotalLabel} />
                        ) : null}
                    </div>
                </section>

                <div style={contentGrid}>
                    <div style={leftColumn}>
                        <section style={boardingPassCard(primary)}>
                            <div style={boardingTop}>
                                <div>
                                    <div style={boardingLabel}>
                                        {mode === "products" ? "SEU PEDIDO" : "SEU COMPROVANTE"}
                                    </div>
                                    <div style={boardingTitle}>
                                        {mode === "products" ? "Pickup Pass" : "Booking Pass"}
                                    </div>
                                </div>

                                <div style={boardingCode}>
                                    {mode === "products" ? saleOrderNumberLabel : booking?.id}
                                </div>
                            </div>

                            <div style={boardingBody}>
                                <div style={boardingMainBlock}>
                                    {booking ? (
                                        <>
                                            <div style={boardingDate}>{shortDateLabel}</div>
                                            <div style={boardingTime}>{timeLabel}</div>
                                            <div style={boardingService}>{serviceLabel}</div>
                                            <div style={boardingStaff}>com {staffLabel}</div>
                                        </>
                                    ) : (
                                        <>
                                            <div style={boardingDate}>Pedido confirmado</div>
                                            <div style={boardingTime}>{saleTotalLabel}</div>
                                            <div style={boardingService}>
                                                {saleItemsTotalCount} item(ns)
                                            </div>
                                            <div style={boardingStaff}>
                                                retirada com código {pickupCodeLabel}
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div style={dottedDivider} />

                                <div style={boardingGrid}>
                                    <BoardingField label="Cliente" value={customerLabel} />
                                    <BoardingField label="Telefone" value={phoneLabel} />
                                    <BoardingField label="E-mail" value={emailLabel} />
                                    <BoardingField
                                        label="Status"
                                        value={booking ? paymentLabel : saleStatusLabel}
                                    />
                                    {sale ? (
                                        <BoardingField
                                            label="Código retirada"
                                            value={pickupCodeLabel}
                                        />
                                    ) : null}
                                    {sale ? (
                                        <BoardingField
                                            label="Retirada"
                                            value={pickupStatusLabel}
                                        />
                                    ) : null}
                                </div>
                            </div>
                        </section>



                        {booking ? (
                            <section style={glassCard}>
                                <div style={sectionTitle}>Resumo do agendamento</div>

                                <div style={detailGrid}>
                                    <DetailRow label="Cliente" value={customerLabel} />
                                    <DetailRow label="Serviço" value={serviceLabel} />
                                    <DetailRow label="Profissional" value={staffLabel} />
                                    <DetailRow label="Data" value={dateLabel} />
                                    <DetailRow label="Horário" value={timeLabel} />
                                    <DetailRow label="Telefone" value={phoneLabel} />
                                    <DetailRow label="Pagamento" value={paymentLabel} />
                                </div>
                            </section>

                        ) : null}

                        {sale ? (
                            <section style={glassCard}>
                                <div style={sectionTitle}>Resumo dos produtos</div>

                                <div style={detailGrid}>
                                    <DetailRow label="Pedido" value={saleOrderNumberLabel} />
                                    <DetailRow label="Código retirada" value={pickupCodeLabel} />
                                    <DetailRow label="Status retirada" value={pickupStatusLabel} />
                                    <DetailRow label="Total" value={saleTotalLabel} />
                                    <DetailRow
                                        label="Itens"
                                        value={`${saleItemsTotalCount} item(ns)`}
                                    />
                                </div>

                                {saleItems.length > 0 ? (
                                    <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
                                        {saleItems.map((item, index) => {
                                            const name =
                                                item.name ||
                                                item.product_name ||
                                                "Produto";

                                            const qty = Number(item.quantity || 0);
                                            const lineTotal = Number(
                                                item.totalPrice ??
                                                item.total_price ??
                                                (Number(item.unitPrice ?? item.unit_price ?? 0) * qty)
                                            );

                                            const priceLabel = lineTotal.toLocaleString("pt-BR", {
                                                style: "currency",
                                                currency: "BRL",
                                            });

                                            return (
                                                <div key={`${name}-${index}`} style={productLineCard}>
                                                    <div>
                                                        <div style={productLineTitle}>{name}</div>
                                                        <div style={productLineMeta}>
                                                            {qty} unidade(s)
                                                        </div>
                                                    </div>

                                                    <div style={productLinePrice}>{priceLabel}</div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : null}
                            </section>
                        ) : null}


                        <section style={glassCard}>
                            <div style={sectionTitle}>Próximos passos</div>

                            <div style={stepsWrap}>
                                {booking ? (
                                    <StepItem
                                        index="01"
                                        title="Reserva salva"
                                        text="O horário já foi registrado e está vinculado ao estabelecimento."
                                    />
                                ) : null}

                                {sale ? (
                                    <StepItem
                                        index={booking ? "02" : "01"}
                                        title="Retirada protegida"
                                        text={`Seu código de retirada é ${pickupCodeLabel}. Guarde esse código para apresentar no estabelecimento.`}
                                    />
                                ) : null}

                                <StepItem
                                    index={booking && sale ? "03" : booking || sale ? "02" : "01"}
                                    title="Contato facilitado"
                                    text="Você pode falar direto com o estabelecimento caso precise ajustar algo ou tirar dúvidas."
                                />

                                <StepItem
                                    index={booking && sale ? "04" : booking || sale ? "03" : "02"}
                                    title="Experiência premium"
                                    text="Agora é só seguir com tranquilidade. O TimeFlow já deixou tudo organizado."
                                />
                            </div>
                        </section>

                    </div>

                    <div style={rightColumn}>
                        <section style={highlightCard(primary)}>
                            <div style={miniLabel}>
                                {mode === "products" ? "SUA RETIRADA" : "SEU RESUMO"}
                            </div>

                            <div style={bigDate}>
                                {booking ? dateLabel : `Pedido ${saleOrderNumberLabel}`}
                            </div>

                            <div style={bigTime}>
                                {booking ? timeLabel : pickupCodeLabel}
                            </div>

                            <div style={divider} />

                            {booking ? (
                                <>
                                    <div style={sideMeta}>
                                        <div style={sideMetaLabel}>Serviço</div>
                                        <div style={sideMetaValue}>{serviceLabel}</div>
                                    </div>

                                    <div style={sideMeta}>
                                        <div style={sideMetaLabel}>Profissional</div>
                                        <div style={sideMetaValue}>{staffLabel}</div>
                                    </div>
                                </>
                            ) : null}

                            {sale ? (
                                <>
                                    <div style={sideMeta}>
                                        <div style={sideMetaLabel}>Código de retirada</div>
                                        <div style={sideMetaValue}>{pickupCodeLabel}</div>
                                    </div>

                                    <div style={sideMeta}>
                                        <div style={sideMetaLabel}>Status</div>
                                        <div style={sideMetaValue}>{pickupStatusLabel}</div>
                                    </div>

                                    <div style={sideMeta}>
                                        <div style={sideMetaLabel}>Total</div>
                                        <div style={sideMetaValue}>{saleTotalLabel}</div>
                                    </div>
                                </>
                            ) : null}

                            <div style={actionStack}>
                                {whatsappUrl ? (
                                    <a
                                        href={whatsappUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={whatsButton(primary)}
                                    >
                                        Falar no WhatsApp
                                    </a>
                                ) : null}

                                <button
                                    onClick={() => window.print()}
                                    style={primaryButton(primary)}
                                >
                                    Imprimir comprovante
                                </button>

                                <button
                                    onClick={() => router.push(`/t/${slug}/booking`)}
                                    style={ghostButton}
                                >
                                    {mode === "products"
                                        ? "Voltar para início"
                                        : "Fazer novo agendamento"}
                                </button>
                            </div>
                        </section>

                        <section style={glassCard}>
                            <div style={sectionTitle}>Mensagem final</div>
                            <p style={messageText}>
                                Obrigado por escolher <b>{tenantName}</b>.{" "}
                                {mode === "products"
                                    ? "Sua compra foi registrada com sucesso e o código de retirada já está pronto para uso."
                                    : mode === "booking-products"
                                        ? "Seu agendamento foi confirmado e seus produtos ficaram vinculados ao pedido, com retirada protegida por código."
                                        : "Seu agendamento foi concluído com sucesso, com uma confirmação forte, elegante e clara para o cliente final."}
                            </p>
                        </section>
                    </div>
                </div>
            </div>

            <style>{spinCss + pulseCss + confettiCss}</style>
        </ScreenShell>
    );
}

/* =========================
UI helpers
========================= */

function ScreenShell({
    bgUrl,
    children,
}: {
    bgUrl: string | null;
    children: React.ReactNode;
}) {
    return (
        <div
            style={{
                minHeight: "100vh",
                position: "relative",
                overflow: "hidden",
                color: "white",
                background: bgUrl
                    ? `linear-gradient(rgba(0,0,0,0.58), rgba(0,0,0,0.80)), url(${bgUrl}) center/cover no-repeat`
                    : "radial-gradient(circle at top, #1b2a22 0%, #0a0f0d 45%, #050706 100%)",
            }}
        >
            <div style={noiseLayer} />
            {children}
        </div>
    );
}

function MetricCard({ label, value }: { label: string; value: string }) {
    return (
        <div style={metricCard}>
            <div style={metricLabel}>{label}</div>
            <div style={metricValue}>{value}</div>
        </div>
    );
}

function BoardingField({ label, value }: { label: string; value: string }) {
    return (
        <div style={boardingField}>
            <div style={boardingFieldLabel}>{label}</div>
            <div style={boardingFieldValue}>{value}</div>
        </div>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <div style={detailRow}>
            <span style={detailLabel}>{label}</span>
            <span style={detailValue}>{value}</span>
        </div>
    );
}

function StepItem({
    index,
    title,
    text,
}: {
    index: string;
    title: string;
    text: string;
}) {
    return (
        <div style={stepItem}>
            <div style={stepIndex}>{index}</div>
            <div>
                <div style={stepTitle}>{title}</div>
                <div style={stepText}>{text}</div>
            </div>
        </div>
    );
}

function ConfettiLayer({ primary }: { primary: string }) {
    const items = Array.from({ length: 22 });

    return (
        <div style={confettiWrap}>
            {items.map((_, i) => (
                <span
                    key={i}
                    className="tf-confetti"
                    style={{
                        ...confettiPiece(primary, i),
                    }}
                />
            ))}
        </div>
    );
}

/* =========================
format helpers
========================= */

function clampColor(v: any, fallback: string) {
    const s = String(v ?? "").trim();
    if (!s) return fallback;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    return fallback;
}

function onlyDigits(v: any) {
    return String(v ?? "").replace(/\D+/g, "");
}

function formatDatePtBr(iso: string) {
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    return d.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

function formatDateShortPtBr(iso: string) {
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    return d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function humanPaymentStatus(v?: string) {
    const s = String(v ?? "").toUpperCase();
    if (s === "PAGO") return "Pago";
    if (s === "PENDENTE") return "Pendente";
    if (s === "RECUSADO") return "Recusado";
    if (s === "CANCELADO") return "Cancelado";
    return "Confirmado";
}

function hexToRgba(hex: string, alpha: number) {
    const clean = hex.replace("#", "").trim();
    if (clean.length !== 6) return `rgba(34,197,94,${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* =========================
styles
========================= */

const productLineCard: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 14,
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
};

const productLineTitle: React.CSSProperties = {
    fontWeight: 900,
    fontSize: 14,
};

const productLineMeta: React.CSSProperties = {
    marginTop: 4,
    fontSize: 12,
    opacity: 0.72,
};

const productLinePrice: React.CSSProperties = {
    fontWeight: 900,
    fontSize: 14,
    whiteSpace: "nowrap",
};

const pageWrap: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
    maxWidth: 1220,
    margin: "0 auto",
    padding: "32px 16px 60px",
    display: "grid",
    gap: 20,
};

const heroShell: React.CSSProperties = {
    position: "relative",
    borderRadius: 30,
    padding: 24,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.08), rgba(0,0,0,0.34))",
    backdropFilter: "blur(16px)",
    boxShadow: "0 20px 80px rgba(0,0,0,0.28)",
    overflow: "hidden",
};

const heroTopRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    flexWrap: "wrap",
    alignItems: "center",
};

const heroLogo: React.CSSProperties = {
    width: 64,
    height: 64,
    objectFit: "contain",
    borderRadius: 18,
    background: "rgba(255,255,255,0.10)",
    border: "1px solid rgba(255,255,255,0.12)",
    padding: 8,
};

function heroLogoFallback(primary: string): React.CSSProperties {
    return {
        width: 64,
        height: 64,
        borderRadius: 18,
        display: "grid",
        placeItems: "center",
        fontWeight: 900,
        fontSize: 28,
        color: "#04140b",
        background: primary,
        boxShadow: `0 10px 30px ${hexToRgba(primary, 0.35)}`,
    };
}

const miniLabel: React.CSSProperties = {
    fontSize: 11,
    letterSpacing: 1.4,
    opacity: 0.72,
    fontWeight: 800,
};

const brandName: React.CSSProperties = {
    fontSize: 22,
    fontWeight: 950,
};

function successPill(primary: string): React.CSSProperties {
    return {
        padding: "10px 14px",
        borderRadius: 999,
        background: hexToRgba(primary, 0.16),
        border: `1px solid ${hexToRgba(primary, 0.45)}`,
        color: "white",
        fontWeight: 900,
        fontSize: 13,
    };
}

const checkStage: React.CSSProperties = {
    position: "relative",
    width: 140,
    height: 140,
    margin: "18px auto 12px",
};

function checkHalo(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        background: hexToRgba(primary, 0.18),
        filter: "blur(26px)",
        animation: "tfPulse 2.1s ease-in-out infinite",
    };
}

function checkDisc(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        inset: 18,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        background: `linear-gradient(180deg, ${hexToRgba(primary, 0.95)}, ${hexToRgba(primary, 0.70)})`,
        boxShadow: `0 18px 44px ${hexToRgba(primary, 0.28)}`,
        border: "1px solid rgba(255,255,255,0.18)",
    };
}

const checkMark: React.CSSProperties = {
    fontSize: 44,
    fontWeight: 950,
    color: "#031109",
};

const heroTitle: React.CSSProperties = {
    margin: 0,
    textAlign: "center",
    fontSize: "clamp(30px, 4vw, 50px)",
    lineHeight: 1.04,
    fontWeight: 950,
};

const heroSubtitle: React.CSSProperties = {
    maxWidth: 780,
    margin: "14px auto 0",
    textAlign: "center",
    fontSize: 15,
    lineHeight: 1.6,
    opacity: 0.82,
};

const heroMetrics: React.CSSProperties = {
    marginTop: 24,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 12,
};

const metricCard: React.CSSProperties = {
    borderRadius: 18,
    padding: 14,
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.10)",
};

const metricLabel: React.CSSProperties = {
    fontSize: 11,
    opacity: 0.68,
    fontWeight: 800,
    letterSpacing: 1.2,
};

const metricValue: React.CSSProperties = {
    marginTop: 6,
    fontSize: 15,
    fontWeight: 850,
    wordBreak: "break-word",
};

const contentGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1.3fr 0.92fr",
    gap: 20,
};

const leftColumn: React.CSSProperties = {
    display: "grid",
    gap: 20,
};

const rightColumn: React.CSSProperties = {
    display: "grid",
    gap: 20,
};

function boardingPassCard(primary: string): React.CSSProperties {
    return {
        borderRadius: 28,
        overflow: "hidden",
        border: `1px solid ${hexToRgba(primary, 0.30)}`,
        background: "linear-gradient(180deg, rgba(255,255,255,0.08), rgba(0,0,0,0.28))",
        boxShadow: `0 18px 50px ${hexToRgba(primary, 0.10)}`,
    };
}

const boardingTop: React.CSSProperties = {
    padding: 20,
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "center",
    flexWrap: "wrap",
};

const boardingLabel: React.CSSProperties = {
    fontSize: 11,
    letterSpacing: 1.3,
    opacity: 0.7,
    fontWeight: 800,
};

const boardingTitle: React.CSSProperties = {
    marginTop: 4,
    fontSize: 24,
    fontWeight: 950,
};

const boardingCode: React.CSSProperties = {
    padding: "10px 12px",
    borderRadius: 14,
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.10)",
    fontWeight: 900,
    fontSize: 13,
};

const boardingBody: React.CSSProperties = {
    padding: 20,
    borderTop: "1px solid rgba(255,255,255,0.08)",
    background: "rgba(0,0,0,0.18)",
};

const boardingMainBlock: React.CSSProperties = {
    display: "grid",
    gap: 6,
};

const boardingDate: React.CSSProperties = {
    fontSize: 18,
    opacity: 0.82,
    fontWeight: 800,
};

const boardingTime: React.CSSProperties = {
    fontSize: 44,
    lineHeight: 1,
    fontWeight: 950,
};

const boardingService: React.CSSProperties = {
    fontSize: 18,
    fontWeight: 900,
};

const boardingStaff: React.CSSProperties = {
    opacity: 0.78,
};

const dottedDivider: React.CSSProperties = {
    height: 1,
    margin: "18px 0",
    background:
        "repeating-linear-gradient(to right, rgba(255,255,255,0.20) 0, rgba(255,255,255,0.20) 8px, transparent 8px, transparent 16px)",
};

const boardingGrid: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
};

const boardingField: React.CSSProperties = {
    borderRadius: 16,
    padding: 12,
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.08)",
};

const boardingFieldLabel: React.CSSProperties = {
    fontSize: 11,
    opacity: 0.68,
    fontWeight: 800,
    letterSpacing: 1.2,
};

const boardingFieldValue: React.CSSProperties = {
    marginTop: 6,
    fontWeight: 850,
    wordBreak: "break-word",
};

const glassCard: React.CSSProperties = {
    borderRadius: 24,
    padding: 20,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(0,0,0,0.28))",
    backdropFilter: "blur(14px)",
};

function highlightCard(primary: string): React.CSSProperties {
    return {
        borderRadius: 24,
        padding: 20,
        border: `1px solid ${hexToRgba(primary, 0.38)}`,
        background: `linear-gradient(180deg, ${hexToRgba(primary, 0.18)}, rgba(0,0,0,0.30))`,
        backdropFilter: "blur(14px)",
        boxShadow: `0 20px 60px ${hexToRgba(primary, 0.12)}`,
    };
}

const sectionTitle: React.CSSProperties = {
    fontSize: 18,
    fontWeight: 950,
    marginBottom: 14,
};

const detailGrid: React.CSSProperties = {
    display: "grid",
    gap: 12,
};

const detailRow: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "flex-start",
    paddingBottom: 12,
    borderBottom: "1px solid rgba(255,255,255,0.08)",
};

const detailLabel: React.CSSProperties = {
    opacity: 0.7,
    fontSize: 13,
    minWidth: 110,
};

const detailValue: React.CSSProperties = {
    fontWeight: 850,
    fontSize: 14,
    textAlign: "right",
    wordBreak: "break-word",
};

const stepsWrap: React.CSSProperties = {
    display: "grid",
    gap: 14,
};

const stepItem: React.CSSProperties = {
    display: "flex",
    gap: 14,
    alignItems: "flex-start",
};

const stepIndex: React.CSSProperties = {
    width: 42,
    height: 42,
    borderRadius: 14,
    display: "grid",
    placeItems: "center",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.10)",
    fontWeight: 950,
    fontSize: 13,
    flexShrink: 0,
};

const stepTitle: React.CSSProperties = {
    fontWeight: 900,
    marginBottom: 4,
};

const stepText: React.CSSProperties = {
    opacity: 0.76,
    lineHeight: 1.55,
    fontSize: 14,
};

const bigDate: React.CSSProperties = {
    fontSize: 26,
    fontWeight: 950,
    marginTop: 10,
    lineHeight: 1.15,
};

const bigTime: React.CSSProperties = {
    fontSize: 42,
    fontWeight: 950,
    marginTop: 8,
};

const divider: React.CSSProperties = {
    height: 1,
    background: "rgba(255,255,255,0.12)",
    margin: "18px 0",
};

const sideMeta: React.CSSProperties = {
    display: "grid",
    gap: 4,
    marginBottom: 12,
};

const sideMetaLabel: React.CSSProperties = {
    fontSize: 12,
    opacity: 0.7,
    fontWeight: 800,
};

const sideMetaValue: React.CSSProperties = {
    fontSize: 16,
    fontWeight: 850,
};

const actionStack: React.CSSProperties = {
    display: "grid",
    gap: 10,
    marginTop: 18,
};

const messageText: React.CSSProperties = {
    margin: 0,
    lineHeight: 1.7,
    opacity: 0.84,
};

function primaryButton(primary: string): React.CSSProperties {
    return {
        padding: "14px 18px",
        borderRadius: 16,
        border: "none",
        background: primary,
        color: "#04140b",
        fontWeight: 950,
        cursor: "pointer",
        textAlign: "center",
        textDecoration: "none",
        boxShadow: `0 14px 34px ${hexToRgba(primary, 0.28)}`,
    };
}

function whatsButton(primary: string): React.CSSProperties {
    return {
        padding: "14px 18px",
        borderRadius: 16,
        border: `1px solid ${hexToRgba(primary, 0.38)}`,
        background: "rgba(255,255,255,0.10)",
        color: "white",
        fontWeight: 950,
        cursor: "pointer",
        textAlign: "center",
        textDecoration: "none",
    };
}

const ghostButton: React.CSSProperties = {
    padding: "14px 18px",
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(255,255,255,0.06)",
    color: "white",
    fontWeight: 900,
    cursor: "pointer",
};

const centerCard: React.CSSProperties = {
    position: "relative",
    zIndex: 2,
    maxWidth: 760,
    margin: "0 auto",
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    padding: 20,
    textAlign: "center",
};

const logoTop: React.CSSProperties = {
    width: 88,
    height: 88,
    objectFit: "contain",
    margin: "0 auto 18px",
    borderRadius: 20,
    background: "rgba(255,255,255,0.10)",
    border: "1px solid rgba(255,255,255,0.12)",
    padding: 10,
};

const badgeWarn: React.CSSProperties = {
    display: "inline-flex",
    padding: "8px 12px",
    borderRadius: 999,
    background: "rgba(250,204,21,0.12)",
    border: "1px solid rgba(250,204,21,0.30)",
    fontWeight: 850,
    marginBottom: 14,
};

const titleStyle: React.CSSProperties = {
    margin: 0,
    fontSize: "clamp(28px, 4vw, 42px)",
    fontWeight: 950,
};

const subtitleStyle: React.CSSProperties = {
    marginTop: 12,
    lineHeight: 1.65,
    opacity: 0.8,
    maxWidth: 620,
};

const actionRowCenter: React.CSSProperties = {
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    justifyContent: "center",
    marginTop: 12,
};

const loadingWrap: React.CSSProperties = {
    minHeight: "100vh",
    position: "relative",
    zIndex: 2,
    display: "grid",
    placeItems: "center",
    gap: 10,
    textAlign: "center",
    padding: 24,
};

function spinner(primary: string): React.CSSProperties {
    return {
        width: 56,
        height: 56,
        borderRadius: "50%",
        border: `4px solid ${hexToRgba(primary, 0.18)}`,
        borderTopColor: primary,
        animation: "spin 1s linear infinite",
    };
}

function ambientGlow(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        width: 320,
        height: 320,
        borderRadius: "50%",
        background: hexToRgba(primary, 0.16),
        filter: "blur(70px)",
        top: 0,
        left: -80,
        pointerEvents: "none",
    };
}

function ambientGlow2(primary: string): React.CSSProperties {
    return {
        position: "absolute",
        width: 240,
        height: 240,
        borderRadius: "50%",
        background: hexToRgba(primary, 0.1),
        filter: "blur(60px)",
        top: 180,
        right: -30,
        pointerEvents: "none",
    };
}

const noiseLayer: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
    opacity: 0.06,
    backgroundImage:
        "radial-gradient(circle at 20% 20%, white 0.8px, transparent 0.8px), radial-gradient(circle at 80% 30%, white 0.8px, transparent 0.8px), radial-gradient(circle at 40% 80%, white 0.8px, transparent 0.8px)",
    backgroundSize: "120px 120px, 160px 160px, 140px 140px",
};

const confettiWrap: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: 5,
};

function confettiPiece(primary: string, i: number): React.CSSProperties {
    const colors = [primary, "#ffffff", "#bbf7d0", "#86efac"];
    const left = 4 + (i * 4.1) % 92;
    const delay = (i % 7) * 0.08;
    const duration = 1.8 + (i % 5) * 0.18;
    const size = 8 + (i % 4) * 3;

    return {
        position: "absolute",
        top: -20,
        left: `${left}%`,
        width: size,
        height: size * 1.6,
        borderRadius: 3,
        background: colors[i % colors.length],
        opacity: 0.92,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
    };
}

/* =========================
css animations
========================= */

const spinCss = `
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
`;

const pulseCss = `
@keyframes tfPulse {
  0% { transform: scale(0.92); opacity: 0.65; }
  50% { transform: scale(1.02); opacity: 1; }
  100% { transform: scale(0.92); opacity: 0.65; }
}
`;

const confettiCss = `
.tf-confetti {
  animation-name: tfConfettiFall;
  animation-timing-function: ease-in;
  animation-fill-mode: forwards;
}
@keyframes tfConfettiFall {
  0% {
    transform: translateY(0) rotate(0deg);
    opacity: 0;
  }
  8% {
    opacity: 1;
  }
  100% {
    transform: translateY(110vh) rotate(720deg);
    opacity: 0;
  }
}
`;