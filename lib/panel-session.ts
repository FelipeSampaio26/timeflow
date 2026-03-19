import { cookies } from "next/headers";
import { db } from "@/lib/db";

export type PanelUser = {
    id: string;
    name: string;
    role: "super_admin" | "tenant_admin" | "professional";
    tenantId: string;
};

export async function getPanelSession(): Promise<PanelUser | null> {
    try {
        const cookieStore = await cookies();

        const sessionToken = cookieStore.get("timeflow_session")?.value;

        if (!sessionToken) {
            return null;
        }

        const result = await db.query(
            `
            SELECT
                u.id,
                u.name,
                u.role,
                u.tenant_id AS "tenantId"
            FROM panel_users u
            INNER JOIN panel_sessions s
                ON s.user_id = u.id
            WHERE s.token = $1
            LIMIT 1
            `,
            [sessionToken]
        );

        if (result.rows.length === 0) {
            return null;
        }

        return result.rows[0];
    } catch (error) {
        console.error("panel-session error:", error);
        return null;
    }
}