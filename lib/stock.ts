import { db } from "@/lib/db";
import { randomUUID } from "crypto";

type MpStatus = "approved" | "pending" | "rejected" | "cancelled";

export async function applyStockMovementsIfApproved(
    tenantSlug: string,
    draftId: string,
    mpStatus: MpStatus
) {
    if (mpStatus !== "approved") return;

    const client = await db.connect();

    try {
        await client.query("BEGIN");

        // 🔎 pega tenant
        const tenantRes = await client.query(
            `select id
               from "Tenant"
              where slug = $1
              limit 1`,
            [tenantSlug]
        );

        const tenantId = tenantRes.rows?.[0]?.id;
        if (!tenantId) {
            await client.query("ROLLBACK");
            return;
        }

        // 🔎 pega venda
        const saleRes = await client.query(
            `
            select id, sale_status, mp_status
              from sales
             where tenant_id = $1
               and payment_draft_id = $2
             limit 1
            `,
            [tenantId, draftId]
        );

        const sale = saleRes.rows?.[0];
        if (!sale) {
            await client.query("ROLLBACK");
            return;
        }

        // 🔐 só continua se pago
        if (
            String(sale.sale_status ?? "").toLowerCase() !== "paid" &&
            String(sale.mp_status ?? "").toLowerCase() !== "approved"
        ) {
            await client.query("ROLLBACK");
            return;
        }

        // 🔒 evita duplicar baixa
        const alreadyMoved = await client.query(
            `
    select 1
      from stock_movements
     where sale_id = $1
       and movement_type = 'sale'
     limit 1
    `,
            [sale.id]
        );

        if (alreadyMoved.rowCount) {
            await client.query("ROLLBACK");
            return;
        }

        // 🔎 itens da venda
        const items = await client.query(
            `
    select product_id, quantity
      from sale_items
     where sale_id = $1
    `,
            [sale.id]
        );
        for (const item of items.rows) {
            // 🔎 pega estoque atual
            const productRes = await client.query(
                `
                select stock
                  from products
                 where id = $1
                   and tenant_id = $2
                 limit 1
                `,
                [item.product_id, tenantId]
            );

            const currentStock = Number(productRes.rows?.[0]?.stock ?? 0);

            if (currentStock < item.quantity) {
                throw new Error(`INSUFFICIENT_STOCK:${item.product_id}`);
            }

            const newStock = currentStock - item.quantity;

            // 🔻 atualiza estoque
            await client.query(
                `
                update products
                   set stock = $1,
                       updated_at = NOW()
                 where id = $2
                   and tenant_id = $3
                `,
                [newStock, item.product_id, tenantId]
            );

            // 🧾 registra movimento CORRETO
            await client.query(
                `
                insert into stock_movements (
                    id,
                    tenant_id,
                    product_id,
                    sale_id,
                    movement_type,
                    quantity,
                    previous_stock,
                    new_stock,
                    reason,
                    created_at
                )
                values ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
                `,
                [
                    randomUUID(),
                    tenantId,
                    item.product_id,
                    sale.id,
                    "sale",
                    item.quantity,
                    currentStock,
                    newStock,
                    "Venda online",
                ]
            );
        }

        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("stock movement error:", err);
    } finally {
        client.release();
    }
}