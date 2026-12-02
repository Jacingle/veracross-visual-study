import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlignCenter, AlignLeft, AlignRight, Bold, Eraser, Indent, Maximize2, Minimize2, Type, Italic, Link2, List, ListOrdered, Outdent, Redo2, Strikethrough, Underline, Undo2 } from "lucide-react";

/**
 * Veracross's full-screen writing window: a white panel floating over the page (a little left of centre, upper middle),
 * placed in viewport units. It is drawn on <body>, outside any zoomed page, so it is the same size on every screen.
 */
export const POPOUT_STYLE: CSSProperties = { left: "max(8px, 29vw)", top: "26vh", width: "min(42vw, calc(100vw - 16px))", minWidth: "min(420px, calc(100vw - 16px))", height: "44.5vh", minHeight: 260 };

/** An editor in the page, or popped out into the floating window (the page keeps an empty outline where it was). */
export function PopOut({ big, minHeight, children }: { big: boolean; minHeight: number; children: ReactNode }) {
  if (!big || typeof document === "undefined") return <div className="border border-[#d6d6d6] bg-white">{children}</div>;
  return (
    <>
      <div aria-hidden style={{ minHeight }} className="border border-dashed border-[#d6d6d6] bg-[#fafafa]" />
      {createPortal(<div role="dialog" aria-label="Full screen editor" className="fixed z-[80] flex flex-col border border-[#b9c6dc] bg-white shadow-[0_2px_8px_rgba(0,0,0,.25)]" style={POPOUT_STYLE}>{children}</div>, document.body)}
    </>
  );
}

const COLORS = ["#000000", "#555555", "#c0392b", "#e67e22", "#27ae60", "#2980b9", "#8e44ad"];
const SIZES: [string, string][] = [["Small", "2"], ["Normal", "3"], ["Large", "5"], ["Huge", "6"]];
const FONTS = ["Source Sans 3", "Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];

/** Rich-text writing area for school mail: fonts, sizes, colours, lists, alignment, links. Reports its HTML on every edit. */
export function MailEditor({ onChange, minHeight = 260, label = "Message", initial = "", compact = false }: { onChange: (html: string, text: string) => void; minHeight?: number; label?: string; initial?: string; /** Slim Veracross page-editor toolbar with a pop-out writing window. */ compact?: boolean }) {
  const area = useRef<HTMLDivElement | null>(null);
  const html = useRef(initial);
  const [big, setBig] = useState(false);
  const [ink, setInk] = useState("#000000");
  // The writing area is a new element each time the editor pops out or back, so it is refilled with the latest text.
  const setArea = useCallback((el: HTMLDivElement | null) => { area.current = el; if (el && html.current && el.innerHTML !== html.current) el.innerHTML = html.current; }, []);
  const mounted = useRef(false);
  useEffect(() => { if (mounted.current) area.current?.focus(); mounted.current = true; }, [big]);
  useEffect(() => { try { document.execCommand("styleWithCSS", false, "false"); } catch { /* older browsers */ } }, []);
  const run = (cmd: string, arg?: string) => { area.current?.focus(); try { document.execCommand(cmd, false, arg); } catch { /* ignore */ } emit(); };
  const emit = () => { const el = area.current; if (el) { html.current = el.innerHTML; onChange(el.innerHTML, el.innerText); } };
  const Btn = ({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick} className="grid h-[26px] w-[26px] place-items-center rounded-[3px] text-[#555] hover:bg-[#e8eef4]">{children}</button>
  );
  const sel = "h-[26px] rounded-[3px] border border-[#d6d6d6] bg-white px-1 text-[12px] text-[#444]";
  const sep = <span aria-hidden className="mx-1 h-[18px] w-px bg-[#d6d6d6]" />;
  return (
    <PopOut big={big} minHeight={minHeight + 48}>
      {compact && (
        <div role="toolbar" aria-label="Writing tools" className="flex h-[48px] items-center gap-1 border-b border-[#e3e3e3] bg-white px-3">
          <Btn title="Bold" onClick={() => run("bold")}><Bold className="size-3.5" /></Btn>
          <Btn title="Italic" onClick={() => run("italic")}><Italic className="size-3.5" /></Btn>
          <Btn title="Underline" onClick={() => run("underline")}><Underline className="size-3.5" /></Btn>
          <label title="Text size" className="relative grid h-[26px] w-[26px] place-items-center text-[#555] hover:bg-[#e8eef4]"><Type className="size-3.5" /><select aria-label="Text size" defaultValue="" onChange={(e) => { if (e.target.value) run("fontSize", e.target.value); e.target.value = ""; }} className="absolute inset-0 cursor-pointer opacity-0"><option value="">Size</option>{SIZES.map(([l, v]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <Btn title="Insert link" onClick={() => { const u = window.prompt("Link address (https://…)"); if (u && /^(https?:|mailto:)/i.test(u.trim())) run("createLink", u.trim()); }}><Link2 className="size-3.5" /></Btn>
          <Btn title="Bulleted list" onClick={() => run("insertUnorderedList")}><List className="size-3.5" /></Btn>
          <Btn title="Numbered list" onClick={() => run("insertOrderedList")}><ListOrdered className="size-3.5" /></Btn>
          <span className={big ? "bg-[#e3e3e3]" : ""}><Btn title={big ? "Close full screen" : "Full screen"} onClick={() => setBig(!big)}>{big ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}</Btn></span>
          {!big && <input type="color" aria-label="Text color" value={ink} onChange={(e) => { setInk(e.target.value); run("foreColor", e.target.value); }} className="ml-auto h-[30px] w-[34px] cursor-pointer border border-[#d6d6d6] bg-white p-0.5" />}
        </div>)}
      {!compact && <div role="toolbar" aria-label="Writing tools" className="flex flex-wrap items-center gap-0.5 border-b border-[#d6d6d6] bg-[#f7f7f7] px-1.5 py-1">
        <Btn title="Undo" onClick={() => run("undo")}><Undo2 className="size-3.5" /></Btn>
        <Btn title="Redo" onClick={() => run("redo")}><Redo2 className="size-3.5" /></Btn>{sep}
        <select aria-label="Font" className={sel} defaultValue="" onChange={(e) => { if (e.target.value) run("fontName", e.target.value); e.target.value = ""; }}><option value="">Font</option>{FONTS.map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <select aria-label="Size" className={sel} defaultValue="" onChange={(e) => { if (e.target.value) run("fontSize", e.target.value); e.target.value = ""; }}><option value="">Size</option>{SIZES.map(([l, v]) => <option key={v} value={v}>{l}</option>)}</select>{sep}
        <Btn title="Bold" onClick={() => run("bold")}><Bold className="size-3.5" /></Btn>
        <Btn title="Italic" onClick={() => run("italic")}><Italic className="size-3.5" /></Btn>
        <Btn title="Underline" onClick={() => run("underline")}><Underline className="size-3.5" /></Btn>
        <Btn title="Strikethrough" onClick={() => run("strikeThrough")}><Strikethrough className="size-3.5" /></Btn>{sep}
        {COLORS.map((c) => <button key={c} type="button" title={`Text colour ${c}`} aria-label={`Text colour ${c}`} onMouseDown={(e) => e.preventDefault()} onClick={() => run("foreColor", c)} className="size-[14px] rounded-full border border-black/10" style={{ background: c }} />)}{sep}
        <Btn title="Bulleted list" onClick={() => run("insertUnorderedList")}><List className="size-3.5" /></Btn>
        <Btn title="Numbered list" onClick={() => run("insertOrderedList")}><ListOrdered className="size-3.5" /></Btn>
        <Btn title="Decrease indent" onClick={() => run("outdent")}><Outdent className="size-3.5" /></Btn>
        <Btn title="Increase indent" onClick={() => run("indent")}><Indent className="size-3.5" /></Btn>{sep}
        <Btn title="Align left" onClick={() => run("justifyLeft")}><AlignLeft className="size-3.5" /></Btn>
        <Btn title="Align centre" onClick={() => run("justifyCenter")}><AlignCenter className="size-3.5" /></Btn>
        <Btn title="Align right" onClick={() => run("justifyRight")}><AlignRight className="size-3.5" /></Btn>{sep}
        <Btn title="Insert link" onClick={() => { const u = window.prompt("Link address (https://…)"); if (u && /^(https?:|mailto:)/i.test(u.trim())) run("createLink", u.trim()); }}><Link2 className="size-3.5" /></Btn>
        <Btn title="Clear formatting" onClick={() => run("removeFormat")}><Eraser className="size-3.5" /></Btn>{sep}
        <span className={big ? "bg-[#e3e3e3]" : ""}><Btn title={big ? "Close full screen" : "Full screen"} onClick={() => setBig(!big)}>{big ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}</Btn></span>
      </div>}
      <div ref={setArea} role="textbox" aria-multiline aria-label={label} contentEditable suppressContentEditableWarning onInput={emit} onKeyDown={(e) => { if (e.key === "Escape" && big) { e.stopPropagation(); setBig(false); } }} style={big ? undefined : { minHeight }} className={`${big ? "min-h-0 flex-1 overflow-y-auto text-[15px] leading-[22px] " : "text-[13px] leading-[18px] "}px-3 py-2.5 text-black outline-none [&_a]:text-vc-link [&_a]:underline [&_ol]:ml-5 [&_ol]:list-decimal [&_ul]:ml-5 [&_ul]:list-disc`} />
    </PopOut>
  );
}
