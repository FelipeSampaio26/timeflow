import { redirect } from "next/navigation";

type SearchParamsType =
    | Promise<{ tenant?: string | string[] }>
    | { tenant?: string | string[] };

export default async function PainelRootPage({
    searchParams,
}: {
    searchParams: SearchParamsType;
}) {
    const resolved = await Promise.resolve(searchParams);
    const tenantParam = resolved?.tenant;

    const tenant =
        Array.isArray(tenantParam) ? tenantParam[0] : tenantParam;

    const slug = String(tenant ?? "").trim();

    if (slug) {
        redirect(`/painel/${encodeURIComponent(slug)}/inicio/dashboard`);
    }

    redirect("/painel/login");
}