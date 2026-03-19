import { canSendMessage, registerMessage } from "@/lib/whatsappLimits";
import { createWhatsappMessageLog } from "@/lib/whatsappLogs";

type SendWhatsappMessageInput = {
    slug: string;
    phone: string;
    message: string;
    type?: "manual" | "automatic";
    bookingId?: string | null;
};

type SendWhatsappMessageResult =
    | {
        ok: true;
        usage: {
            messagesSent: number;
            monthlyLimit: number;
        };
    }
    | {
        ok: false;
        error: string;
        reason?: string;
        usage?: {
            messagesSent: number;
            monthlyLimit: number;
        };
    };

export async function sendWhatsappMessage(
    input: SendWhatsappMessageInput
): Promise<SendWhatsappMessageResult> {
    const safeSlug = String(input?.slug ?? "").trim();
    const phone = String(input?.phone ?? "").trim();
    const message = String(input?.message ?? "").trim();
    const type = input?.type ?? "manual";
    const bookingId = input?.bookingId ? String(input.bookingId).trim() : null;

    if (!safeSlug) {
        return {
            ok: false,
            error: "SLUG_REQUIRED",
        };
    }

    if (!phone) {
        return {
            ok: false,
            error: "PHONE_REQUIRED",
        };
    }

    if (!message) {
        return {
            ok: false,
            error: "MESSAGE_REQUIRED",
        };
    }

    try {
        const limitCheck = await canSendMessage(safeSlug);

        if (!limitCheck.allowed) {
            const reason =
                limitCheck.reason === "WHATSAPP_DESATIVADO"
                    ? "WHATSAPP_DESATIVADO"
                    : "LIMITE_ATINGIDO";

            await createWhatsappMessageLog({
                tenantSlug: safeSlug,
                bookingId,
                phone,
                message,
                type,
                status: "blocked",
                reason,
            });

            return {
                ok: false,
                error:
                    limitCheck.reason === "WHATSAPP_DESATIVADO"
                        ? "WhatsApp desativado para este cliente."
                        : "Limite mensal de mensagens atingido.",
                reason: limitCheck.reason ?? undefined,
                usage: {
                    messagesSent: Number(limitCheck.settings?.messages_sent ?? 0),
                    monthlyLimit: Number(limitCheck.settings?.monthly_limit ?? 0),
                },
            };
        }

        // =========================================================
        // ENVIO REAL VAI ENTRAR AQUI DEPOIS
        // Exemplo futuro:
        // await sendMetaWhatsapp({
        //   slug: safeSlug,
        //   phone,
        //   message,
        //   type,
        //   bookingId,
        // });
        // =========================================================

        console.log("[WHATSAPP CORE SEND]", {
            slug: safeSlug,
            phone,
            type,
            bookingId,
            message,
        });

        await registerMessage(safeSlug);

        await createWhatsappMessageLog({
            tenantSlug: safeSlug,
            bookingId,
            phone,
            message,
            type,
            status: "sent",
            reason: null,
        });

        return {
            ok: true,
            usage: {
                messagesSent: Number(limitCheck.settings?.messages_sent ?? 0) + 1,
                monthlyLimit: Number(limitCheck.settings?.monthly_limit ?? 0),
            },
        };
    } catch (e: any) {
        await createWhatsappMessageLog({
            tenantSlug: safeSlug,
            bookingId,
            phone,
            message,
            type,
            status: "error",
            reason: e?.message ?? "SEND_ERROR",
        });

        return {
            ok: false,
            error: e?.message ?? "SEND_ERROR",
        };
    }
}