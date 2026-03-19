"use client";

import React, { useEffect, useRef, useState } from "react";

export type SelectOption<T extends string> = {
    label: string;
    value: T;
};

type ThemeTokens = {
    inputBg: string;
    inputText: string;
    inputBorder: string;
    menuBg: string;
    menuShadow: string;
    title: string;
};

type CustomSelectProps<T extends string> = {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: SelectOption<T>[];
    t: ThemeTokens;
    placeholder?: string;
    disabled?: boolean;
};

function labelStyle(t: ThemeTokens): React.CSSProperties {
    return {
        fontSize: 14,
        fontWeight: 800,
        color: t.title,
    };
}

function inputStyle(t: ThemeTokens): React.CSSProperties {
    return {
        width: "100%",
        minHeight: 48,
        borderRadius: 14,
        border: `1px solid ${t.inputBorder}`,
        background: t.inputBg,
        color: t.inputText,
        padding: "0 14px",
        outline: "none",
        fontSize: 14,
        boxSizing: "border-box",
    };
}

export default function CustomSelect<T extends string>({
    label,
    value,
    onChange,
    options,
    t,
    placeholder = "Selecione",
    disabled = false,
}: CustomSelectProps<T>) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (!wrapRef.current) return;
            if (!wrapRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    const selected = options.find((item) => item.value === value);

    return (
        <div
            ref={wrapRef}
            style={{
                display: "grid",
                gap: 8,
                position: "relative",
                zIndex: open ? 200 : 1,
            }}
        >
            <label style={labelStyle(t)}>{label}</label>

            <button
                type="button"
                onClick={() => {
                    if (disabled) return;
                    setOpen((prev) => !prev);
                }}
                disabled={disabled}
                style={{
                    ...inputStyle(t),
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: disabled ? "not-allowed" : "pointer",
                    textAlign: "left",
                    opacity: disabled ? 0.7 : 1,
                }}
            >
                <span>{selected?.label || placeholder}</span>
                <span style={{ fontSize: 16, opacity: 0.9 }}>{open ? "▲" : "▼"}</span>
            </button>

            {open ? (
                <div
                    style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        marginTop: 8,
                        borderRadius: 16,
                        border: `1px solid ${t.inputBorder}`,
                        background: t.menuBg,
                        boxShadow: t.menuShadow,
                        overflow: "hidden",
                        zIndex: 9999,
                        maxHeight: 260,
                        overflowY: "auto",
                    }}
                >
                    {options.map((option, index) => {
                        const active = option.value === value;

                        return (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                    onChange(option.value);
                                    setOpen(false);
                                }}
                                style={{
                                    width: "100%",
                                    minHeight: 46,
                                    padding: "0 14px",
                                    border: "none",
                                    borderBottom:
                                        index !== options.length - 1
                                            ? `1px solid ${t.inputBorder}`
                                            : "none",
                                    background: active ? "rgba(59,130,246,0.16)" : "transparent",
                                    color: t.inputText,
                                    textAlign: "left",
                                    cursor: "pointer",
                                    fontSize: 14,
                                    fontWeight: active ? 800 : 600,
                                }}
                            >
                                {option.label}
                            </button>
                        );
                    })}
                </div>
            ) : null}
        </div>
    );
}