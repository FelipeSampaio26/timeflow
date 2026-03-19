import { cookies } from "next/headers";
import FinanceiroGateClient from "./FinanceiroGateClient";
import FinanceiroClient from "./FinanceiroClient";

export default async function FinanceiroPage() {
    const cookieStore = await cookies();
    const ok = cookieStore.get("timeflow_fin_ok")?.value === "1";

    if (!ok) return <FinanceiroGateClient />;

    return <FinanceiroClient />;
}