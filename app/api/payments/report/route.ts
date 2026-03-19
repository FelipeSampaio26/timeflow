export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getTenantToken } from "../../mercadopago/_tenantTokens";
import { db } from "@/lib/db";

type Range = "today" | "7d" | "month" | "year";

const TZ = "America/Sao_Paulo";

/* =========================
   TIMEZONE (BR) HELPERS
   ========================= */
function getTzParts(date: Date, timeZone: string) {
    const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
    const parts = dtf.formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;
    return map;
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string) {
    const map = getTzParts(date, timeZone);
    const asUTC = Date.UTC(
        Number(map.year),
        Number(map.month) - 1,
        Number(map.day),
        Number(map.hour),
        Number(map.minute),
        Number(map.second)
    );
    return (asUTC - date.getTime()) / 60000;
}

function startOfDayTZ(now: Date, timeZone: string) {
    const d = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);

    const y = Number(d.find((p) => p.type === "year")?.value || "0");
    const m = Number(d.find((p) => p.type === "month")?.value || "1");
    const day = Number(d.find((p) => p.type === "day")?.value || "1");

    const guessUTC = new Date(Date.UTC(y, m - 1, day, 0, 0, 0));
    const off = getTimeZoneOffsetMinutes(guessUTC, timeZone);
    return new Date(guessUTC.getTime() - off * 60 * 1000);
}

function startOfMonthTZ(now: Date, timeZone: string) {
    const d = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
    }).formatToParts(now);

    const y = Number(d.find((p) => p.type === "year")?.value || "0");
    const m = Number(d.find((p) => p.type === "month")?.value || "1");

    const guessUTC = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
    const off = getTimeZoneOffsetMinutes(guessUTC, timeZone);
    return new Date(guessUTC.getTime() - off * 60 * 1000);
}

function startOfYearTZ(now: Date, timeZone: string) {
    const d = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).formatToParts(now);
    const y = Number(d.find((p) => p.type === "year")?.value || "0");

    const guessUTC = new Date(Date.UTC(y, 0, 1, 0, 0, 0));
    const off = getTimeZoneOffsetMinutes(guessUTC, timeZone);
    return new Date(guessUTC.getTime() - off * 60 * 1000);
}

function addDays(d: Date, delta: number) {
    return new Date(d.getTime() + delta * 24 * 60 * 60 * 1000);
}

function pickRange(range: Range) {
    const now = new Date();
    const todayStart = startOfDayTZ(now, TZ);

    if (range === "today") return { label: "today" as const, start: todayStart, end: addDays(todayStart, 1) };

    if (range === "7d") {
        const start = addDays(todayStart, -6);
        const end = addDays(todayStart, 1);
        return { label: "7d" as const, start, end };
    }

    if (range === "month") {
        const start = startOfMonthTZ(now, TZ);
        const end = addDays(todayStart, 1);
        return { label: "month" as const, start, end };
    }

    const start = startOfYearTZ(now, TZ);
    const end = addDays(todayStart, 1);
    return { label: "year" as const, start, end };
}

function toIsoLike(d: Date) {
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mi = String(d.getUTCMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}Z`;
}

function safeStr(v: any) {
    return String(v ?? "").trim();
}

function num(v: any) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function isApprovedStatus(v: any) {
    const s = String(v ?? "").toLowerCase().trim();
    return s === "approved" || s === "pago" || s === "paid";
}

function toEpochMsFromMpDate(dateLike: any): number | null {
    const s = String(dateLike ?? "").trim();
    if (!s) return null;
    const t = new Date(s).getTime();
    return Number.isFinite(t) ? t : null;
}

function buildMpSearchUrl() {
    return "https://api.mercadopago.com/v1/payments/search?status=approved&limit=100&sort=date_created&criteria=desc";
}

async function tryFetchMpApproved(accessToken: string) {
    const resp = await fetch(buildMpSearchUrl(), {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
    });

    const text = await resp.text();
    let data: any = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = { raw: text };
    }

    if (!resp.ok) return { ok: false as const, status: resp.status, details: data };

    const results = Array.isArray(data?.results) ? data.results : [];
    return { ok: true as const, results };
}

async function upsertPaymentFromMp(args: {
    tenantSlug: string;
    draftId: string;
    status: string;
    paymentId?: string | number | null;
    amount?: number | null;
    mpCreatedAt?: number | null;
    mpApprovedAt?: number | null;
}) {
    const now = Date.now();

    await db.query(
        `
        insert into payments (
            draft_id,
            tenant_slug,
            status,
            payment_id,
            amount,
            mp_created_at,
            mp_approved_at,
            created_at,
            updated_at
        )
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        on conflict (draft_id)
        do update set
            tenant_slug = excluded.tenant_slug,
            status = excluded.status,
            payment_id = coalesce(excluded.payment_id, payments.payment_id),
            amount = coalesce(excluded.amount, payments.amount),
            mp_created_at = coalesce(excluded.mp_created_at, payments.mp_created_at),
            mp_approved_at = coalesce(excluded.mp_approved_at, payments.mp_approved_at),
            updated_at = excluded.updated_at
        `,
        [
            args.draftId,
            args.tenantSlug,
            args.status,
            args.paymentId != null ? String(args.paymentId) : null,
            typeof args.amount === "number" && Number.isFinite(args.amount) ? args.amount : null,
            typeof args.mpCreatedAt === "number" && Number.isFinite(args.mpCreatedAt) ? args.mpCreatedAt : null,
            typeof args.mpApprovedAt === "number" && Number.isFinite(args.mpApprovedAt) ? args.mpApprovedAt : null,
            now,
            now,
        ]
    );
}

// ✅ usa date_approved como fonte principal
function pickPaymentTimeMs(r: any): number {
    const t =
        Number(r?.mp_approved_at ?? NaN) ||
        Number(r?.mp_created_at ?? NaN) ||
        Number(r?.updated_at ?? NaN) ||
        Number(r?.created_at ?? NaN);

    return Number.isFinite(t) ? t : 0;
}

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const tenantSlug = url.searchParams.get("tenant")?.trim();
        const rangeParam = (url.searchParams.get("range")?.trim() || "month") as Range;

        const range: Range = (["today", "7d", "month", "year"] as const).includes(rangeParam)
            ? rangeParam
            : "month";

        if (!tenantSlug) {
            return NextResponse.json({ ok: false, error: "tenant obrigatório" }, { status: 400 });
        }

        const { start, end, label } = pickRange(range);
        const startMs = start.getTime();
        const endMs = end.getTime();

        // =========================================
        // 0) (OPCIONAL) BACKFILL VIA MP (ANTES do DB)
        // =========================================
        let mpRawCount = 0;
        let mpTimeflowCount = 0;
        let mpOk = false;
        let mpError: any = null;

        const tok = getTenantToken(tenantSlug);
        if (tok?.access_token) {
            const mp = await tryFetchMpApproved(tok.access_token);
            if (mp.ok) {
                mpOk = true;
                mpRawCount = mp.results.length;

                const prefix = `timeflow:${tenantSlug}:`;
                const onlyTimeFlow = mp.results.filter((p: any) => safeStr(p?.external_reference).startsWith(prefix));
                mpTimeflowCount = onlyTimeFlow.length;

                const slice = onlyTimeFlow.slice(0, 200);

                for (const p of slice) {
                    const ext = safeStr(p?.external_reference);
                    const draftId = ext.startsWith(prefix) ? ext.slice(prefix.length) : "";
                    if (!draftId) continue;

                    const mpCreatedAt = toEpochMsFromMpDate(p?.date_created);
                    const mpApprovedAt = toEpochMsFromMpDate(p?.date_approved) ?? mpCreatedAt;

                    await upsertPaymentFromMp({
                        tenantSlug,
                        draftId,
                        status: "approved",
                        paymentId: p?.id ?? null,
                        amount:
                            typeof p?.transaction_amount === "number" && Number.isFinite(p.transaction_amount)
                                ? p.transaction_amount
                                : null,
                        mpCreatedAt,
                        mpApprovedAt,
                    });
                }
            } else {
                mpError = { status: mp.status, details: mp.details };
            }
        }

        // =========================
        // 1) RELATÓRIO PELO BANCO
        // =========================
        const dbRes = await db.query(
            `
            select
                p.draft_id,
                p.tenant_slug,
                p.status,
                p.payment_id,
                p.amount,
                p.mp_created_at,
                p.mp_approved_at,
                p.created_at,
                p.updated_at,
                b.service_name
            from payments p
            left join bookings b
                on b.tenant_slug = p.tenant_slug
               and b.payment_draft_id = p.draft_id
            where p.tenant_slug = $1
            order by p.updated_at desc
            limit 500
            `,
            [tenantSlug]
        );

        const rows = Array.isArray(dbRes?.rows) ? dbRes.rows : [];

        const approvedInRange = rows.filter((r: any) => {
            if (!isApprovedStatus(r?.status)) return false;
            const t = pickPaymentTimeMs(r);
            return t >= startMs && t < endMs;
        });

        let totalRange = 0;
        const serviceAgg: Record<string, { count: number; total: number }> = {};

        for (const r of approvedInRange) {
            const amount = num(r?.amount);
            totalRange += amount;

            const serviceName = safeStr(r?.service_name) || "Serviço";
            if (!serviceAgg[serviceName]) serviceAgg[serviceName] = { count: 0, total: 0 };
            serviceAgg[serviceName].count += 1;
            serviceAgg[serviceName].total += amount;
        }

        const countApproved = approvedInRange.length;
        const ticketMedio = countApproved > 0 ? totalRange / countApproved : 0;

        const maisVendidos = Object.entries(serviceAgg)
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 5)
            .map(([name, v]) => ({ name, count: v.count, total: v.total }));

        // extras "hoje" e "mês" usando a MESMA regra de data ✅
        const now = new Date();
        const todayStartMs = startOfDayTZ(now, TZ).getTime();
        const monthStartMs = startOfMonthTZ(now, TZ).getTime();

        const approvedAll = rows.filter((r: any) => isApprovedStatus(r?.status));

        const totalToday = approvedAll
            .filter((r: any) => {
                const t = pickPaymentTimeMs(r);
                return t >= todayStartMs;
            })
            .reduce((acc: number, r: any) => acc + num(r?.amount), 0);

        const totalMonth = approvedAll
            .filter((r: any) => {
                const t = pickPaymentTimeMs(r);
                return t >= monthStartMs;
            })
            .reduce((acc: number, r: any) => acc + num(r?.amount), 0);

        return NextResponse.json({
            ok: true,
            tenantSlug,
            tz: TZ,
            range: { key: label, startISO: toIsoLike(start), endISO: toIsoLike(end) },

            totalRange,
            countApproved,
            ticketMedio,
            maisVendidos,
            totalToday,
            totalMonth,

            rawCount: rows.length,
            source: "db",

            mpOk,
            mpRawCount,
            mpTimeflowCount,
            mpError,
        });
    } catch (err: any) {
        console.error("payments/report error:", err?.message || err);
        return NextResponse.json({ ok: false, error: err?.message || "REPORT_FAILED" }, { status: 500 });
    }
}