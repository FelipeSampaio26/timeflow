import EditorClient from "./EditorClient";

export const dynamic = "force-dynamic";

type ParamsLike = { slug: string } | Promise<{ slug: string }>;

export default async function Page({ params }: { params: ParamsLike }) {
    const p = await Promise.resolve(params);
    const slug = String(p?.slug ?? "").trim();

    return <EditorClient slug={slug} />;
}