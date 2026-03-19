"use client";

import type { Widget } from "@/data/demoTenants";

export default function EditorClient({
    slug,
    allowedWidgets,
}: {
    slug: string;
    allowedWidgets: Widget[];
}) {
    // aqui dentro fica o código do seu Builder atual
    // e na hora de montar a UI/bookingFlow você filtra:
    // widgets.filter(w => allowedWidgets.includes(w))
    return <div>TODO: mover builder pra cá</div>;
}