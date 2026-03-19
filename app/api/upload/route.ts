import { NextRequest, NextResponse } from "next/server";
import { cloudinary } from "@/lib/cloudinary";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get("file");

        if (!file || !(file instanceof File)) {
            return NextResponse.json(
                { error: "Arquivo não enviado." },
                { status: 400 }
            );
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        const uploaded = await new Promise<any>((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: "timeflow",
                    resource_type: "image",
                },
                (error, result) => {
                    if (error) return reject(error);
                    resolve(result);
                }
            );

            stream.end(buffer);
        });

        return NextResponse.json({
            ok: true,
            url: uploaded.secure_url,
            publicId: uploaded.public_id,
        });
    } catch (error: any) {
        console.error("UPLOAD ERROR:", error);

        return NextResponse.json(
            {
                error: "Erro ao enviar imagem.",
                details: error?.message ?? "Sem detalhes",
            },
            { status: 500 }
        );
    }
}