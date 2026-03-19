import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMasterSession } from "@/lib/auth-master";

function mapCommission(row: any) {
    return {
        id: row.id,
        memberId: row.member_id,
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

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const session = await getMasterSession();
    if (!session) {
        return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    try {
        const { id } = await context.params;
        const body = await req.json().catch(() => ({}));

        const status = String(body?.status || "").trim().toLowerCase();
        const notes =
            body?.notes !== undefined && body?.notes !== null
                ? String(body.notes)
                : null;

        if (!["pendente", "pago", "cancelado"].includes(status)) {
            return NextResponse.json({ error: "INVALID_STATUS" }, { status: 400 });
        }

        const result = await db.query(
            `
            update admin_commissions
            set
              status = $2,
              notes = $3,
              updated_at = now()
            where id = $1
            returning
              id,
              member_id,
              tenant_id,
              tenant_slug,
              tenant_name,
              setup_value,
              commission_percent,
              commission_amount,
              status,
              notes,
              created_at,
              updated_at
            `,
            [id, status, notes]
        );

        if ((result.rowCount ?? 0) === 0) {
            return NextResponse.json({ error: "COMMISSION_NOT_FOUND" }, { status: 404 });
        }

        return NextResponse.json({
            ok: true,
            commission: mapCommission(result.rows[0]),
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message ?? "FAILED_TO_UPDATE_COMMISSION" },
            { status: 500 }
        );
    }
}