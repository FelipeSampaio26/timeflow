import React from "react";

type ShellCardTokens = {
    cardBorder: string;
    cardBg: string;
    cardShadow: string;
};

export function shellCard(t: ShellCardTokens): React.CSSProperties {
    return {
        borderRadius: 26,
        border: `1px solid ${t.cardBorder}`,
        background: t.cardBg,
        boxShadow: t.cardShadow,
        overflow: "visible",
        position: "relative",
    };
}