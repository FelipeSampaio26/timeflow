import { NextResponse } from "next/server";
import { listBookings } from "@/lib/bookingsStore";

export async function GET(
    _: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    const all = listBookings();
    const booking = all.find((b) => b.id === id);

    if (!booking) {
        return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, booking });
}