import SuccessClient from "./SuccessClient";

type PageProps = {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{
        id?: string;
        saleId?: string;
        mode?: string;
    }>;
};

export default async function Page({ params, searchParams }: PageProps) {
    const { slug } = await params;
    const { id, saleId, mode } = await searchParams;

    return (
        <SuccessClient
            slug={slug}
            bookingId={id ?? ""}
            saleId={saleId ?? ""}
            mode={(mode as "booking" | "products" | "booking-products" | undefined) ?? "booking"}
        />
    );
}