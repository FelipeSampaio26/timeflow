import { getMasterSession } from "@/lib/auth-master";
import AdminIdleLogout from "./_components/AdminIdleLogout";
import AdminChrome from "./_components/AdminChrome";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const session = await getMasterSession();

    return (
        <div
            style={{
                minHeight: "100vh",
                background:
                    "radial-gradient(1200px 700px at 0% 0%, rgba(25,163,92,0.14), transparent 45%), radial-gradient(900px 600px at 100% 0%, rgba(59,130,246,0.10), transparent 40%), linear-gradient(180deg, #07111f 0%, #08101c 45%, #060c16 100%)",
                color: "white",
            }}
        >
            {session ? (
                <AdminIdleLogout
                    timeoutMs={10 * 60 * 1000}
                    warningBeforeMs={60 * 1000}
                />
            ) : null}

            <AdminChrome session={session}>{children}</AdminChrome>
        </div>
    );
}