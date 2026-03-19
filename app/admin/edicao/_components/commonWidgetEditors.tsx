"use client";

import React from "react";
import type { WidgetEditorsMap, WidgetEditorProps } from "./EditorBasetypes";

function Divider() {
    return <div style={{ height: 1, background: "rgba(255,255,255,0.08)", margin: "14px 0" }} />;
}

function Input({
    label,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    value: string;
    placeholder?: string;
    onChange: (v: string) => void;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={inputStyle} />
        </label>
    );
}

function TextArea({
    label,
    value,
    onChange,
    rows = 4,
    placeholder,
}: {
    label: string;
    value: string;
    rows?: number;
    placeholder?: string;
    onChange: (v: string) => void;
}) {
    return (
        <label style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: 12, opacity: 0.78 }}>{label}</span>
            <textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} rows={rows} style={textAreaStyle} />
        </label>
    );
}

function ImagesEditor({
    label,
    images,
    onChange,
}: {
    label: string;
    images: string[];
    onChange: (imgs: string[]) => void;
}) {
    return (
        <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontWeight: 950, fontSize: 13 }}>{label}</div>

            {images.length ? (
                <div style={{ display: "grid", gap: 8 }}>
                    {images.map((url, idx) => (
                        <div key={`${url}_${idx}`} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
                            <input
                                value={url}
                                onChange={(e) => {
                                    const next = [...images];
                                    next[idx] = e.target.value;
                                    onChange(next);
                                }}
                                style={inputStyle}
                                placeholder="https://..."
                            />
                            <button
                                style={tinyDanger}
                                onClick={() => {
                                    const next = images.filter((_, i) => i !== idx);
                                    onChange(next);
                                }}
                            >
                                Remover
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div style={{ fontSize: 12, opacity: 0.72 }}>Nenhuma imagem adicionada.</div>
            )}

            <button
                style={tinyBtn}
                onClick={() => {
                    onChange([...(images ?? []), ""]);
                }}
            >
                + Adicionar imagem
            </button>

            <div style={{ fontSize: 12, opacity: 0.68 }}>Dica: use imagens leves (webp/jpg) para o booking ficar rápido.</div>
        </div>
    );
}

/* =======================
EDITORES DOS WIDGETS COMUNS
======================= */

const DadosPessoaisEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { customerFields } = state;

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Obrigatoriedade dos campos</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>Nome e telefone continuam obrigatórios ✅. Aqui você controla CPF e E-mail.</div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>CPF obrigatório</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Se ligado, o cliente precisa informar CPF.</div>
                    </div>
                    <input
                        type="checkbox"
                        checked={customerFields.cpfRequired}
                        onChange={(e) => setState((s) => ({ ...s, customerFields: { ...s.customerFields, cpfRequired: e.target.checked } }))}
                    />
                </label>

                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>E-mail obrigatório</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Se ligado, o cliente precisa informar e-mail.</div>
                    </div>
                    <input
                        type="checkbox"
                        checked={customerFields.emailRequired}
                        onChange={(e) => setState((s) => ({ ...s, customerFields: { ...s.customerFields, emailRequired: e.target.checked } }))}
                    />
                </label>
            </div>
        </div>
    );
};

const TextoEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { textWidget } = state;

    return (
        <div style={{ display: "grid", gap: 12 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Widget Texto</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
                    Você escolhe se é <b>título</b> ou <b>texto</b>. Enter quebra linha.
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>Modo Título</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Tipografia maior</div>
                    </div>
                    <input
                        type="radio"
                        name="text_mode"
                        checked={textWidget.mode === "title"}
                        onChange={() => setState((s) => ({ ...s, textWidget: { ...s.textWidget, mode: "title" } }))}
                    />
                </label>

                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>Modo Texto</div>
                        <div style={{ fontSize: 12, opacity: 0.75 }}>Parágrafo</div>
                    </div>
                    <input
                        type="radio"
                        name="text_mode"
                        checked={textWidget.mode === "text"}
                        onChange={() => setState((s) => ({ ...s, textWidget: { ...s.textWidget, mode: "text" } }))}
                    />
                </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>Alinhamento esquerda</div>
                    </div>
                    <input
                        type="radio"
                        name="text_align"
                        checked={(textWidget.align ?? "left") === "left"}
                        onChange={() => setState((s) => ({ ...s, textWidget: { ...s.textWidget, align: "left" } }))}
                    />
                </label>

                <label style={toggleCard}>
                    <div>
                        <div style={{ fontWeight: 950 }}>Alinhamento centro</div>
                    </div>
                    <input
                        type="radio"
                        name="text_align"
                        checked={textWidget.align === "center"}
                        onChange={() => setState((s) => ({ ...s, textWidget: { ...s.textWidget, align: "center" } }))}
                    />
                </label>
            </div>

            <TextArea
                label="Conteúdo"
                value={textWidget.content}
                onChange={(v) => setState((s) => ({ ...s, textWidget: { ...s.textWidget, content: v } }))}
                rows={7}
                placeholder="Digite aqui…"
            />
        </div>
    );
};

const SliderEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { slider } = state;

    return (
        <div style={{ display: "grid", gap: 10 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>Slide de imagens</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>Adicione URLs. No booking, vai deslizar automaticamente com transição suave (fade).</div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Input
                    label="Intervalo (ms)"
                    value={String(slider.intervalMs)}
                    onChange={(v) =>
                        setState((s) => ({
                            ...s,
                            slider: { ...s.slider, intervalMs: Number.isFinite(Number(v)) ? Number(v) : 3500 },
                        }))
                    }
                />
                <Input
                    label="Fade (ms)"
                    value={String(slider.fadeMs)}
                    onChange={(v) =>
                        setState((s) => ({
                            ...s,
                            slider: { ...s.slider, fadeMs: Number.isFinite(Number(v)) ? Number(v) : 450 },
                        }))
                    }
                />
            </div>

            <ImagesEditor
                label="Imagens"
                images={slider.images}
                onChange={(imgs) => setState((s) => ({ ...s, slider: { ...s.slider, images: imgs } }))}
            />
        </div>
    );
};

const TermosEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { terms } = state;

    return (
        <div style={{ display: "grid", gap: 10 }}>
            <Input label="Título" value={terms.title} onChange={(v) => setState((s) => ({ ...s, terms: { ...s.terms, title: v } }))} />
            <TextArea
                label="Texto (abre ao clicar)"
                value={terms.text}
                onChange={(v) => setState((s) => ({ ...s, terms: { ...s.terms, text: v } }))}
                rows={8}
            />
        </div>
    );
};

const RedesEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { socials } = state;

    return (
        <div style={{ display: "grid", gap: 10 }}>
            <div style={hintBox}>
                <div style={{ fontWeight: 950 }}>“Nos siga nas redes sociais”</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>No booking vamos renderizar ícones e links (Instagram / TikTok).</div>
            </div>

            <Input
                label="Instagram (URL)"
                value={socials.instagram}
                onChange={(v) => setState((s) => ({ ...s, socials: { ...s.socials, instagram: v } }))}
                placeholder="https://instagram.com/..."
            />
            <Input
                label="TikTok (URL)"
                value={socials.tiktok}
                onChange={(v) => setState((s) => ({ ...s, socials: { ...s.socials, tiktok: v } }))}
                placeholder="https://tiktok.com/@..."
            />
        </div>
    );
};

const LocalizacaoEditor: React.FC<WidgetEditorProps> = ({ state, setState }) => {
    const { location } = state;

    return (
        <div style={{ display: "grid", gap: 10 }}>
            <Input
                label="Endereço (texto)"
                value={location.address}
                onChange={(v) => setState((s) => ({ ...s, location: { ...s.location, address: v } }))}
                placeholder="Rua X, 123 - Bairro - Cidade/UF"
            />
            <Input
                label="Google Maps (URL)"
                value={location.mapsUrl}
                onChange={(v) => setState((s) => ({ ...s, location: { ...s.location, mapsUrl: v } }))}
                placeholder="https://maps.google.com/?q=..."
            />

            <div style={hintBox}>
                <div style={{ fontWeight: 900, fontSize: 12 }}>Dica</div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>Cole o link do “Compartilhar” do Google Maps.</div>
            </div>
        </div>
    );
};

const PagamentoInfo: React.FC = () => {
    return (
        <div style={hintBox}>
            <div style={{ fontWeight: 950 }}>Pagamento</div>
            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>Mantido intacto ✅. No editor é apenas informativo (Mercado Pago).</div>
        </div>
    );
};

export const commonWidgetEditors: WidgetEditorsMap = {
    dados_pessoais: DadosPessoaisEditor,
    texto: TextoEditor,
    slider_imagens: SliderEditor,
    termo: TermosEditor,
    redes_sociais: RedesEditor,
    localizacao: LocalizacaoEditor,
    pagamento: PagamentoInfo as any,
};

/* =======================
Styles (match premium glass)
======================= */

const tinyBtn: React.CSSProperties = {
    padding: "8px 10px",
    borderRadius: 999,
    border: "1px solid rgba(255,255,255,0.14)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
};

const tinyDanger: React.CSSProperties = {
    ...tinyBtn,
    border: "1px solid rgba(248,113,113,0.26)",
    background: "rgba(248,113,113,0.12)",
};

const hintBox: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(255,255,255,0.05)",
    padding: 12,
};

const toggleCard: React.CSSProperties = {
    borderRadius: 16,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.18)",
    padding: 12,
    display: "flex",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
    cursor: "pointer",
};

const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    minWidth: 0,
};

const textAreaStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(0,0,0,0.22)",
    color: "white",
    outline: "none",
    resize: "vertical",
    minWidth: 0,
};