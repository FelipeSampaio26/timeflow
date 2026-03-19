import { NextRequest, NextResponse } from "next/server";
import { clearMasterSession } from "@/lib/auth-master";

export async function GET(req: NextRequest) {
    await clearMasterSession();
    return NextResponse.redirect(new URL("/admin/login?logout=1", req.url));
}

export async function POST() {
    await clearMasterSession();

    return NextResponse.json({
        ok: true,
    });
}