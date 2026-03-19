import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMasterSession } from "@/lib/auth-master";

function mapCommission(row: any) {
    return {
        id: row.id,
        memberId: row.member_id,
        memberName: row.member_name,
        tenantId: row.tenant_id,
        tenantSlug: row.tenant_slug,
        tenantName: row.tenant_name,
        setupValue: Number(row.setup_value ?? 0),
        commissionPercent: Number(row.commission_percent ?? 0),
        commissionAmount: Number(row.commission_amount ?? 0),
        status: row.status,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

export async function GET(req: Request) {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const status = String(searchParams.get("status") || "").trim();
        const q = String(searchParams.get("q") || "").trim().toLowerCase();

        const values: any[] = [];
        const where: string[] = [];

        if (status && ["pendente", "pago", "cancelado"].includes(status)) {
            values.push(status);
            where.push(`c.status = $${values.length}`);
        }

        if (q) {
            values.push(`%${q}%`);
            where.push(
                `(lower(c.tenant_name) like $${values.length}
                  or lower(c.tenant_slug) like $${values.length}
                  or lower(m.name) like $${values.length})`
            );
        }

        const result = await db.query(
            `
            select
              c.id,
              c.member_id,
              m.name as member_name,
              c.tenant_id,
              c.tenant_slug,
              c.tenant_name,
              c.setup_value,
              c.commission_percent,
              c.commission_amount,
              c.status,
              c.notes,
              c.created_at,
              c.updated_at
            from admin_commissions c
            inner join admin_team_members m on m.id = c.member_id
            ${where.length ? `where ${where.join(" and ")}` : ""}
            order by c.created_at desc
            `,
            values
        );

        return NextResponse.json({
            ok: true,
            commissions: result.rows.map(mapCommission),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_LIST_COMMISSIONS" },
            { status: 500 }
        );
    }
}