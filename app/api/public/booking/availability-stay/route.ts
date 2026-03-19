import { NextResponse } from "next/server";
import { db } from "@/lib/db";

type StayType = "festiveSpace" | "accommodations";

function safeStr(v: any) {
    return String(v ?? "").trim();
}

function isoToDate(iso: string) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mm = Number(m[2]);
    const dd = Number(m[3]);
    if (!Number.isFinite(y) || !Number.isFinite(mm) || !Number.isFinite(dd)) return null;
    return new Date(y, mm - 1, dd, 12, 0, 0);
}

function rangesOverlap(
    startA: string,
    endA: string,
    startB: string,
    endB: string
) {
    const aStart = isoToDate(startA);
    const aEnd = isoToDate(endA);
    const bStart = isoToDate(startB);
    const bEnd = isoToDate(endB);

    if (!aStart || !aEnd || !bStart || !bEnd) return false;

    return aStart.getTime() < bEnd.getTime() && aEnd.getTime() > bStart.getTime();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);

        const tenantSlug = safeStr(searchParams.get("tenant"));
        const type = safeStr(searchParams.get("type")) as StayType;
        const checkIn = safeStr(searchParams.get("checkIn"));
        const checkOut = safeStr(searchParams.get("checkOut"));

        if (!tenantSlug) {
            return NextResponse.json(
                { ok: false, error: "MISSING_TENANT" },
                { status: 400 }
            );
        }

        if (type !== "festiveSpace" && type !== "accommodations") {
            return NextResponse.json(
                { ok: false, error: "INVALID_TYPE" },
                { status: 400 }
            );
        }

        const hasRequestedRange = !!checkIn && !!checkOut;

        if ((checkIn && !checkOut) || (!checkIn && checkOut)) {
            return NextResponse.json(
                { ok: false, error: "INVALID_RANGE" },
                { status: 400 }
            );
        }

        if (hasRequestedRange) {
            const start = isoToDate(checkIn);
            const end = isoToDate(checkOut);

            if (!start || !end || start.getTime() >= end.getTime()) {
                return NextResponse.json(
                    { ok: false, error: "INVALID_RANGE" },
                    { status: 400 }
                );
            }
        }

        const bookingsRes = await db.query(
            `
      select
        id,
        tenant_slug,
        payment_status,
        stay_type,
        stay_check_in_iso,
        stay_check_out_iso,
        stay_unit_id
      from bookings
      where tenant_slug = $1
        and payment_status in ('PENDENTE', 'PAGO')
        and stay_type = $2
        and stay_check_in_iso is not null
        and stay_check_out_iso is not null
      order by stay_check_in_iso asc
      `,
            [tenantSlug, type]
        );

        const rows = Array.isArray(bookingsRes.rows) ? bookingsRes.rows : [];

        if (type === "festiveSpace") {
            const blockedRanges = rows.map((row: any) => ({
                checkInISO: safeStr(row?.stay_check_in_iso),
                checkOutISO: safeStr(row?.stay_check_out_iso),
            }));

            const isRequestedRangeBlocked = hasRequestedRange
                ? blockedRanges.some((range) =>
                    rangesOverlap(checkIn, checkOut, range.checkInISO, range.checkOutISO)
                )
                : false;

            return NextResponse.json({
                ok: true,
                type: "festiveSpace",
                blockedRanges,
                requestedRange: hasRequestedRange
                    ? {
                        checkInISO: checkIn,
                        checkOutISO: checkOut,
                        isBlocked: isRequestedRangeBlocked,
                    }
                    : null,
            });
        }

        const tenantRes = await db.query(
            `
      select site_config_json
      from "Tenant"
      where slug = $1
      limit 1
      `,
            [tenantSlug]
        );

        const siteConfig = tenantRes.rows?.[0]?.site_config_json ?? null;
        const unitsRaw = Array.isArray(siteConfig?.accommodations?.units)
            ? siteConfig.accommodations.units
            : [];

        const allActiveUnitIds = unitsRaw
            .filter((u: any) => safeStr(u?.id) && u?.active !== false)
            .map((u: any) => safeStr(u.id));

        const blockedByUnit: Record<
            string,
            { checkInISO: string; checkOutISO: string }[]
        > = {};

        for (const unitId of allActiveUnitIds) {
            blockedByUnit[unitId] = [];
        }

        for (const row of rows) {
            const unitId = safeStr(row?.stay_unit_id);
            const rowCheckIn = safeStr(row?.stay_check_in_iso);
            const rowCheckOut = safeStr(row?.stay_check_out_iso);

            if (!unitId || !rowCheckIn || !rowCheckOut) continue;

            if (!blockedByUnit[unitId]) {
                blockedByUnit[unitId] = [];
            }

            blockedByUnit[unitId].push({
                checkInISO: rowCheckIn,
                checkOutISO: rowCheckOut,
            });
        }

        let availableUnitIds = [...allActiveUnitIds];
        let blockedUnitIds: string[] = [];

        if (hasRequestedRange) {
            blockedUnitIds = allActiveUnitIds.filter((unitId: string) => {
                const ranges = blockedByUnit[unitId] || [];
                return ranges.some((range) =>
                    rangesOverlap(checkIn, checkOut, range.checkInISO, range.checkOutISO)
                );
            });

            availableUnitIds = allActiveUnitIds.filter(
                (unitId: string) => !blockedUnitIds.includes(unitId)
            );
        }

        return NextResponse.json({
            ok: true,
            type: "accommodations",
            requestedRange: hasRequestedRange
                ? {
                    checkInISO: checkIn,
                    checkOutISO: checkOut,
                }
                : null,
            allActiveUnitIds,
            availableUnitIds,
            blockedUnitIds,
            blockedByUnit,
            allBlocked: hasRequestedRange ? availableUnitIds.length === 0 : false,
        });
    } catch (err: any) {
        console.error("availability-stay GET error:", err?.message || err);

        return NextResponse.json(
            {
                ok: false,
                error: err?.message || "AVAILABILITY_STAY_FAILED",
            },
            { status: 500 }
        );
    }
}