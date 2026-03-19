import { db } from "@/lib/db";

export async function getWhatsappSettings(slug: string) {
    if (!slug || typeof slug !== "string") {
        throw new Error("Slug inválido para whatsapp_settings");
    }

    const res = await db.query(
        `SELECT * FROM whatsapp_settings WHERE slug = $1 LIMIT 1`,
        [slug]
    );

    if (res.rows.length === 0) {
        const created = await db.query(
            `INSERT INTO whatsapp_settings (slug, is_enabled, monthly_limit)
             VALUES ($1, false, 500)
             RETURNING *`,
            [slug]
        );
        return created.rows[0];
    }

    return res.rows[0];
}

export async function resetIfNeeded(settings: any) {
    const now = new Date();

    if (new Date(settings.current_period_end) < now) {
        const newPeriodEnd = new Date();
        newPeriodEnd.setDate(newPeriodEnd.getDate() + 30);

        const updated = await db.query(
            `UPDATE whatsapp_settings
             SET messages_sent = 0,
                 current_period_start = NOW(),
                 current_period_end = $1,
                 updated_at = NOW()
             WHERE slug = $2
             RETURNING *`,
            [newPeriodEnd, settings.slug]
        );

        return updated.rows[0];
    }

    return settings;
}

export async function canSendMessage(slug: string) {
    let settings = await getWhatsappSettings(slug);
    settings = await resetIfNeeded(settings);

    if (!settings.is_enabled) {
        return {
            allowed: false,
            reason: "WHATSAPP_DESATIVADO",
            settings,
        };
    }

    if (Number(settings.messages_sent) >= Number(settings.monthly_limit)) {
        return {
            allowed: false,
            reason: "LIMITE_ATINGIDO",
            settings,
        };
    }

    return {
        allowed: true,
        reason: null,
        settings,
    };
}

export async function registerMessage(slug: string) {
    await db.query(
        `UPDATE whatsapp_settings
         SET messages_sent = messages_sent + 1,
             updated_at = NOW()
         WHERE slug = $1`,
        [slug]
    );
}