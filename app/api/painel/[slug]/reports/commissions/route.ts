import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRoleApi } from "@/lib/auth-guard";

type CommissionType = "service" | "product";
type FilterCommissionType = "all" | CommissionType;

type Context = {
    params: Promise<{ slug: string }>;
};

function normalizeText(value: unknown) {
    return String(value ?? "").trim();
}

function toNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

async function getTenantBySlug(slug: string) {
    const result = await db.query(
        `
        SELECT
            id,
            name,
            product_commission_enabled AS "productCommissionEnabled"
        FROM "Tenant"
        WHERE slug = $1
        LIMIT 1
        `,
        [slug]
    );

    return result.rows[0] ?? null;
}

export async function GET(req: NextRequest, context: Context) {
    const auth = await requireRoleApi(["super_admin", "tenant_admin"]);
    if (!auth.ok) return auth.response;

    try {
        const { slug } = await context.params;
        const { searchParams } = new URL(req.url);

        const commissionType = normalizeText(
            searchParams.get("commissionType")
        ) as FilterCommissionType;

        const professionalId = normalizeText(searchParams.get("professionalId"));
        const dateFrom = normalizeText(searchParams.get("dateFrom"));
        const dateTo = normalizeText(searchParams.get("dateTo"));
        const search = normalizeText(searchParams.get("search"));

        const tenant = await getTenantBySlug(slug);

        if (!tenant) {
            return NextResponse.json(
                { error: "Tenant não encontrado para carregar o relatório." },
                { status: 404 }
            );
        }

        const tenantId = tenant.id;
        const productCommissionEnabled = Boolean(tenant.productCommissionEnabled);

        const professionalsResult = await db.query(
            `
            SELECT
                id,
                name,
                service_commission_percent AS "serviceCommissionPercent",
                product_commission_percent AS "productCommissionPercent"
            FROM professionals
            WHERE tenant_id = $1
            ORDER BY name ASC
            `,
            [tenantId]
        );

        const professionals = professionalsResult.rows.map((item) => ({
            id: item.id,
            name: item.name,
            serviceCommissionPercent: toNumber(item.serviceCommissionPercent),
            productCommissionPercent: toNumber(item.productCommissionPercent),
        }));

        const serviceParams: unknown[] = [tenantId];
        const serviceWhere: string[] = [
            `b.tenant_id = $1`,
            `COALESCE(LOWER(b.status), 'confirmed') NOT IN ('cancelled', 'canceled')`,
        ];

        if (professionalId && professionalId !== "all") {
            serviceParams.push(professionalId);
            serviceWhere.push(`p.id = $${serviceParams.length}`);
        }

        if (dateFrom) {
            serviceParams.push(dateFrom);
            serviceWhere.push(`DATE(b.created_at) >= $${serviceParams.length}`);
        }

        if (dateTo) {
            serviceParams.push(dateTo);
            serviceWhere.push(`DATE(b.created_at) <= $${serviceParams.length}`);
        }

        if (search) {
            serviceParams.push(`%${search}%`);
            const idx = serviceParams.length;
            serviceWhere.push(`
                (
                    p.name ILIKE $${idx}
                    OR s.name ILIKE $${idx}
                )
            `);
        }

        const serviceWhereSql = `WHERE ${serviceWhere.join(" AND ")}`;

        const serviceRowsResult =
            commissionType === "product"
                ? { rows: [] as any[] }
                : await db.query(
                    `
                    SELECT
                        b.id::text AS "referenceId",
                        'service' AS "commissionType",
                        p.id AS "professionalId",
                        p.name AS "professionalName",
                        s.id AS "itemId",
                        s.name AS "itemName",
                        COALESCE(b.price, s.price, 0) AS "baseAmount",
                        COALESCE(s.commission_percent, p.service_commission_percent, 0) AS "commissionPercent",
                        (
                            COALESCE(b.price, s.price, 0)
                            * COALESCE(s.commission_percent, p.service_commission_percent, 0)
                            / 100.0
                        ) AS "commissionAmount",
                        b.created_at AS "createdAt"
                    FROM bookings b
                    INNER JOIN professionals p
                        ON p.id = b.professional_id
                       AND p.tenant_id = b.tenant_id
                    INNER JOIN services s
                        ON s.id = b.service_id
                       AND s.tenant_id = b.tenant_id
                    ${serviceWhereSql}
                    ORDER BY b.created_at DESC
                    `,
                    serviceParams
                );

        const productParams: unknown[] = [tenantId];
        const productWhere: string[] = [
            `s.tenant_id = $1`,
            `s.sale_status = 'paid'`,
            `COALESCE(s.archived, false) = false`,
        ];

        if (professionalId && professionalId !== "all") {
            productParams.push(professionalId);
            productWhere.push(`p.id = $${productParams.length}`);
        }

        if (dateFrom) {
            productParams.push(dateFrom);
            productWhere.push(`DATE(s.created_at) >= $${productParams.length}`);
        }

        if (dateTo) {
            productParams.push(dateTo);
            productWhere.push(`DATE(s.created_at) <= $${productParams.length}`);
        }

        if (search) {
            productParams.push(`%${search}%`);
            const idx = productParams.length;
            productWhere.push(`
                (
                    p.name ILIKE $${idx}
                    OR pr.name ILIKE $${idx}
                )
            `);
        }

        const productWhereSql = `WHERE ${productWhere.join(" AND ")}`;

        const productRowsResult =
            commissionType === "service" || !productCommissionEnabled
                ? { rows: [] as any[] }
                : await db.query(
                    `
                    SELECT
                        si.id::text AS "referenceId",
                        'product' AS "commissionType",
                        p.id AS "professionalId",
                        p.name AS "professionalName",
                        pr.id AS "itemId",
                        pr.name AS "itemName",
                        si.total_price AS "baseAmount",
                        COALESCE(p.product_commission_percent, 0) AS "commissionPercent",
                        (
                            si.total_price
                            * COALESCE(p.product_commission_percent, 0)
                            / 100.0
                        ) AS "commissionAmount",
                        s.created_at AS "createdAt"
                    FROM sale_items si
                    INNER JOIN sales s
                        ON s.id = si.sale_id
                       AND s.tenant_id = si.tenant_id
                    INNER JOIN products pr
                        ON pr.id = si.product_id
                       AND pr.tenant_id = si.tenant_id
                    INNER JOIN professionals p
                        ON LOWER(TRIM(p.name)) = LOWER(TRIM(s.seller_name))
                       AND p.tenant_id = s.tenant_id
                    ${productWhereSql}
                    ORDER BY s.created_at DESC
                    `,
                    productParams
                );

        const serviceRows = serviceRowsResult.rows.map((row) => ({
            referenceId: row.referenceId,
            commissionType: "service" as const,
            professionalId: row.professionalId,
            professionalName: row.professionalName,
            itemId: row.itemId,
            itemName: row.itemName,
            baseAmount: toNumber(row.baseAmount),
            commissionPercent: toNumber(row.commissionPercent),
            commissionAmount: toNumber(row.commissionAmount),
            createdAt: row.createdAt,
        }));

        const productRows = productRowsResult.rows.map((row) => ({
            referenceId: row.referenceId,
            commissionType: "product" as const,
            professionalId: row.professionalId,
            professionalName: row.professionalName,
            itemId: row.itemId,
            itemName: row.itemName,
            baseAmount: toNumber(row.baseAmount),
            commissionPercent: toNumber(row.commissionPercent),
            commissionAmount: toNumber(row.commissionAmount),
            createdAt: row.createdAt,
        }));

        const rows = [...serviceRows, ...productRows].sort((a, b) => {
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

        const summary = rows.reduce(
            (acc, item) => {
                acc.total += item.commissionAmount;

                if (item.commissionType === "service") {
                    acc.serviceTotal += item.commissionAmount;
                    acc.serviceCount += 1;
                }

                if (item.commissionType === "product") {
                    acc.productTotal += item.commissionAmount;
                    acc.productCount += 1;
                }

                return acc;
            },
            {
                total: 0,
                serviceTotal: 0,
                productTotal: 0,
                serviceCount: 0,
                productCount: 0,
            }
        );

        const groupedMap = new Map<
            string,
            {
                professionalId: string;
                professionalName: string;
                serviceTotal: number;
                productTotal: number;
                total: number;
                serviceCount: number;
                productCount: number;
            }
        >();

        for (const professional of professionals) {
            groupedMap.set(professional.id, {
                professionalId: professional.id,
                professionalName: professional.name,
                serviceTotal: 0,
                productTotal: 0,
                total: 0,
                serviceCount: 0,
                productCount: 0,
            });
        }

        for (const row of rows) {
            if (!groupedMap.has(row.professionalId)) {
                groupedMap.set(row.professionalId, {
                    professionalId: row.professionalId,
                    professionalName: row.professionalName,
                    serviceTotal: 0,
                    productTotal: 0,
                    total: 0,
                    serviceCount: 0,
                    productCount: 0,
                });
            }

            const current = groupedMap.get(row.professionalId)!;

            if (row.commissionType === "service") {
                current.serviceTotal += row.commissionAmount;
                current.serviceCount += 1;
            }

            if (row.commissionType === "product") {
                current.productTotal += row.commissionAmount;
                current.productCount += 1;
            }

            current.total += row.commissionAmount;
        }

        const groupedProfessionals = [...groupedMap.values()].sort(
            (a, b) => b.total - a.total
        );

        const topProfessional = groupedProfessionals[0] ?? null;

        return NextResponse.json({
            ok: true,
            report: {
                tenant: {
                    id: tenant.id,
                    name: tenant.name,
                    productCommissionEnabled,
                },
                filters: {
                    commissionType: commissionType || "all",
                    professionalId: professionalId || "all",
                    dateFrom: dateFrom || "",
                    dateTo: dateTo || "",
                    search: search || "",
                },
                summary,
                professionals: groupedProfessionals,
                topProfessional,
                entries: rows,
                filterOptions: {
                    professionals,
                },
            },
        });
    } catch (error: any) {
        console.error("GET /api/painel/[slug]/reports/commissions error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar relatório de comissões.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}