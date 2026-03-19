export default function TenantPublicLayout({ children }: { children: React.ReactNode }) {
    return (
        <div style={{ minHeight: "100vh", background: "transparent", color: "inherit" }}>
            <main style={{ padding: 0, maxWidth: "100%", margin: 0 }}>{children}</main>
        </div>
    );
}