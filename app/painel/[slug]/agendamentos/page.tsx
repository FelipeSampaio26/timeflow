import { headers } from "next/headers";
import { db } from "@/lib/db";
import AgendamentosClient from "./AgendamentosClient";

type SP = { tenant?: string } | Promise<{ tenant?: string }>;

export type Booking = {
    id: string;
    tenantSlug: string;
    dateISO: string; // YYYY-MM-DD
    time: string; // HH:mm
    serviceName: string;
    staffName: string;
    customerName: string;
    customerPhone: string;
    paymentStatus: string; // PAGO | PENDENTE | etc
    serviceValue: number; // em reais
};

function normalizeBooking(raw: any): Booking | null {
    if (!raw) return null;

    const serviceValueRaw =
        raw.serviceValue ??
        raw.service_value ??
        raw.servicePrice ??
        raw.service_price ??
        raw.price ??
        raw.value ??
        raw.amount ??
        0;

    const serviceValue = Number(String(serviceValueRaw ?? 0).replace(",", "."));
    const valueOk = Number.isFinite(serviceValue) ? serviceValue : 0;

    return {
        id: String(raw.id ?? ""),
        tenantSlug: String(raw.tenantSlug ?? raw.tenant_slug ?? ""),
        dateISO: String(raw.dateISO ?? raw.date_iso ?? ""),
        time: String(raw.time ?? ""),
        serviceName: String(raw.serviceName ?? raw.service_name ?? ""),
        staffName: String(raw.staffName ?? raw.staff_name ?? ""),
        customerName: String(raw.customerName ?? raw.customer_name ?? ""),
        customerPhone: String(raw.customerPhone ?? raw.customer_phone ?? ""),
        paymentStatus: String(raw.paymentStatus ?? raw.payment_status ?? "PENDENTE"),
        serviceValue: valueOk,
    };
}

// ✅ Server Component: precisa URL absoluta
async function getBaseUrl() {
    const h = await headers();
    const host = h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "http";
    if (!host) return "http://localhost:3000";
    return `${proto}://${host}`;
}

async function readTenant(searchParams?: SP) {
    const sp =
        searchParams && "then" in (searchParams as any)
            ? await (searchParams as Promise<{ tenant?: string }>)
            : (searchParams as { tenant?: string } | undefined);

    const t = String(sp?.tenant ?? "").trim();
    return t || "cliente-teste";
}

async function getBookings(tenantSlug: string): Promise<Booking[]> {
    const baseUrl = await getBaseUrl();

    const res = await fetch(
        `${baseUrl}/api/public/booking?tenant=${encodeURIComponent(tenantSlug)}`,
        { cache: "no-store" }
    );

    const data = await res.json().catch(() => ({}));
    const all = Array.isArray((data as any)?.bookings) ? (data as any).bookings : [];
    const norm = all.map(normalizeBooking).filter(Boolean) as Booking[];

    // ✅ segurança extra: filtra pelo tenant
    return norm.filter((b) => String(b.tenantSlug) === tenantSlug);
}

async function getTenantSegment(tenantSlug: string): Promise<string> {
    try {
        const r = await db.query(`select "siteConfigJson" from "Tenant" where slug = $1 limit 1`, [tenantSlug]);
        const site = r?.rows?.[0]?.siteConfigJson ?? null;
        const seg = String(site?.segmento ?? "").toLowerCase().trim();
        return seg || "";
    } catch {
        return "";
    }
}

export default async function PainelAgendamentos({ searchParams }: { searchParams?: SP }) {
    const tenant = await readTenant(searchParams);

    const [bookings, segment] = await Promise.all([
        getBookings(tenant).catch(() => [] as Booking[]),
        getTenantSegment(tenant).catch(() => ""),
    ]);

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <AgendamentosClient
                tenant={tenant}
                segment={segment || ""}
                initialBookings={Array.isArray(bookings) ? bookings : []}
            />
        </div>
    );
}