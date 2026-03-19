import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRoleApi } from "@/lib/auth-guard";

type ProfessionalPayload = {
    id: string;
    serviceCommissionPercent: number;
    productCommissionPercent: number;
};

type ServicePayload = {
    id: string;
    commissionPercent: number | null;
};

type SettingsPayload = {
    productCommissionEnabled?: boolean;
    professionals?: ProfessionalPayload[];
    services?: ServicePayload[];
};

function parseNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
}

function normalizeNullablePercent(value: unknown) {
    if (value === null || value === undefined || value === "") return null;

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return NaN;
    return parsed;
}

function isValidPercent(value: number) {
    return Number.isFinite(value) && value >= 0 && value <= 100;
}

export async function GET() {
    const auth = await requireRoleApi(["super_admin", "tenant_admin"]);
    if (!auth.ok) return auth.response;

    try {
        const tenantId = auth.user.tenantId;

        const tenantResult = await db.query(
            `
            SELECT
                id,
                name,
                product_commission_enabled AS "productCommissionEnabled"
            FROM "Tenant"
            WHERE id = $1
            LIMIT 1
            `,
            [tenantId]
        );

        if (tenantResult.rows.length === 0) {
            return NextResponse.json(
                { error: "Tenant do usuário não encontrado para carregar as comissões." },
                { status: 404 }
            );
        }

        const tenant = tenantResult.rows[0];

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

        const servicesResult = await db.query(
            `
            SELECT
                id,
                name,
                price,
                commission_percent AS "commissionPercent"
            FROM services
            WHERE tenant_id = $1
            ORDER BY name ASC
            `,
            [tenantId]
        );

        return NextResponse.json({
            ok: true,
            settings: {
                tenant: {
                    id: tenant.id,
                    name: tenant.name,
                    productCommissionEnabled: Boolean(tenant.productCommissionEnabled),
                },
                professionals: professionalsResult.rows.map((item) => ({
                    id: item.id,
                    name: item.name,
                    serviceCommissionPercent: Number(item.serviceCommissionPercent ?? 0),
                    productCommissionPercent: Number(item.productCommissionPercent ?? 0),
                })),
                services: servicesResult.rows.map((item) => ({
                    id: item.id,
                    name: item.name,
                    price: Number(item.price ?? 0),
                    commissionPercent:
                        item.commissionPercent === null
                            ? null
                            : Number(item.commissionPercent),
                })),
            },
        });
    } catch (error: any) {
        console.error("GET /api/painel/commissions/settings error:", error);
        return NextResponse.json(
            {
                error: "Erro ao carregar configurações de comissão.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    }
}

export async function PUT(req: NextRequest) {
    const auth = await requireRoleApi(["super_admin", "tenant_admin"]);
    if (!auth.ok) return auth.response;

    const client = await db.connect();

    try {
        const tenantId = auth.user.tenantId;
        const body = (await req.json()) as SettingsPayload;

        const productCommissionEnabled = Boolean(body.productCommissionEnabled);
        const professionals = Array.isArray(body.professionals) ? body.professionals : [];
        const services = Array.isArray(body.services) ? body.services : [];

        for (const professional of professionals) {
            const serviceCommissionPercent = parseNumber(
                professional.serviceCommissionPercent
            );
            const productCommissionPercent = parseNumber(
                professional.productCommissionPercent
            );

            if (!professional.id) {
                return NextResponse.json(
                    { error: "Profissional inválido encontrado no envio." },
                    { status: 400 }
                );
            }

            if (!isValidPercent(serviceCommissionPercent)) {
                return NextResponse.json(
                    {
                        error: `Comissão de serviço inválida para o profissional ${professional.id}. Use um valor entre 0 e 100.`,
                    },
                    { status: 400 }
                );
            }

            if (!isValidPercent(productCommissionPercent)) {
                return NextResponse.json(
                    {
                        error: `Comissão de produto inválida para o profissional ${professional.id}. Use um valor entre 0 e 100.`,
                    },
                    { status: 400 }
                );
            }
        }

        for (const service of services) {
            const commissionPercent = normalizeNullablePercent(service.commissionPercent);

            if (!service.id) {
                return NextResponse.json(
                    { error: "Serviço inválido encontrado no envio." },
                    { status: 400 }
                );
            }

            if (
                commissionPercent !== null &&
                !isValidPercent(Number(commissionPercent))
            ) {
                return NextResponse.json(
                    {
                        error: `Comissão inválida para o serviço ${service.id}. Use vazio ou um valor entre 0 e 100.`,
                    },
                    { status: 400 }
                );
            }
        }

        await client.query("BEGIN");

        const tenantResult = await client.query(
            `
            SELECT id
            FROM "Tenant"
            WHERE id = $1
            LIMIT 1
            `,
            [tenantId]
        );

        if (tenantResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return NextResponse.json(
                { error: "Tenant do usuário não encontrado para salvar as comissões." },
                { status: 404 }
            );
        }

        await client.query(
            `
            UPDATE "Tenant"
            SET
                product_commission_enabled = $1
            WHERE id = $2
            `,
            [productCommissionEnabled, tenantId]
        );

        for (const professional of professionals) {
            const ownershipCheck = await client.query(
                `
                SELECT id
                FROM professionals
                WHERE id = $1
                  AND tenant_id = $2
                LIMIT 1
                `,
                [professional.id, tenantId]
            );

            if (ownershipCheck.rows.length === 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {
                        error: `Profissional ${professional.id} não pertence ao tenant atual.`,
                    },
                    { status: 403 }
                );
            }

            await client.query(
                `
                UPDATE professionals
                SET
                    service_commission_percent = $1,
                    product_commission_percent = $2
                WHERE id = $3
                  AND tenant_id = $4
                `,
                [
                    Number(professional.serviceCommissionPercent),
                    Number(professional.productCommissionPercent),
                    professional.id,
                    tenantId,
                ]
            );
        }

        for (const service of services) {
            const normalized =
                service.commissionPercent === null ||
                    service.commissionPercent === undefined
                    ? null
                    : Number(service.commissionPercent);

            const ownershipCheck = await client.query(
                `
                SELECT id
                FROM services
                WHERE id = $1
                  AND tenant_id = $2
                LIMIT 1
                `,
                [service.id, tenantId]
            );

            if (ownershipCheck.rows.length === 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {
                        error: `Serviço ${service.id} não pertence ao tenant atual.`,
                    },
                    { status: 403 }
                );
            }

            await client.query(
                `
                UPDATE services
                SET
                    commission_percent = $1
                WHERE id = $2
                  AND tenant_id = $3
                `,
                [normalized, service.id, tenantId]
            );
        }

        await client.query("COMMIT");

        return NextResponse.json({
            ok: true,
            message: "Configurações de comissão salvas com sucesso.",
        });
    } catch (error: any) {
        await client.query("ROLLBACK");
        console.error("PUT /api/painel/commissions/settings error:", error);
        return NextResponse.json(
            {
                error: "Erro ao salvar configurações de comissão.",
                details: error?.message || "Sem detalhes do erro",
            },
            { status: 500 }
        );
    } finally {
        client.release();
    }
}