import { AlignLeft, Bold, Indent, Italic, Link2, List, ListOrdered, Maximize2, Minus, Outdent, Pilcrow, Play, Strikethrough, Table } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

const TABLE = "<table style=\"border-collapse:collapse;width:100%\"><tbody><tr><td style=\"border:1px solid #ccc;padding:4px\">&nbsp;</td><td style=\"border:1px solid #ccc;padding:4px\">&nbsp;</td></tr><tr><td style=\"border:1px solid #ccc;padding:4px\">&nbsp;</td><td style=\"border:1px solid #ccc;padding:4px\">&nbsp;</td></tr></tbody></table><p></p>";

/** The lesson plan editor: a toolbar (paragraph, bold, italic, strike, lists, indent, align, link, media, table, rule, expand) over an editable page. */
export function RichText({ value, onChange, label, minHeight = 150 }: { value: string; onChange: (html: string) => void; label: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const big = useRef(false);
  // Only write the value in when it differs from what is on the page, so typing never loses the cursor.
  useEffect(() => { if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value; }, [value]);
  const run = (cmd: string, arg?: string) => { ref.current?.focus(); document.execCommand(cmd, false, arg); onChange(ref.current?.innerHTML ?? ""); };
  const B = ({ cmd, arg, title, children, onClick }: { cmd?: string; arg?: string; title: string; children: ReactNode; onClick?: () => void }) => (
    <button type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick ?? (() => run(cmd!, arg))} className="grid size-[34px] place-items-center text-[#333] hover:bg-[#f0f0f0]">{children}</button>
  );
  return (
    <div>
      <div className="flex flex-wrap items-center border border-[#eee] bg-background px-3 shadow-[0_2px_3px_rgba(0,0,0,.06)]">
        <B cmd="formatBlock" arg="p" title="Paragraph"><Pilcrow className="size-4" strokeWidth={2.6} /></B>
        <B cmd="bold" title="Bold"><Bold className="size-4" strokeWidth={3} /></B>
        <B cmd="italic" title="Italic"><Italic className="size-4" strokeWidth={2.6} /></B>
        <B cmd="strikeThrough" title="Strikethrough"><Strikethrough className="size-4" strokeWidth={2.6} /></B>
        <B cmd="insertUnorderedList" title="Bulleted list"><List className="size-4" strokeWidth={2.6} /></B>
        <B cmd="insertOrderedList" title="Numbered list"><ListOrdered className="size-4" strokeWidth={2.6} /></B>
        <B cmd="outdent" title="Outdent"><Outdent className="size-4" strokeWidth={2.6} /></B>
        <B cmd="indent" title="Indent"><Indent className="size-4" strokeWidth={2.6} /></B>
        <B cmd="justifyLeft" title="Align"><AlignLeft className="size-4" strokeWidth={2.6} /></B>
        <B title="Link" onClick={() => { const url = window.prompt("Link address (https://…)"); if (url && /^https?:\/\//i.test(url)) run("createLink", url); }}><Link2 className="size-4" strokeWidth={2.6} /></B>
        <B title="Media" onClick={() => { const url = window.prompt("Video or media address (https://…)"); if (url && /^https?:\/\//i.test(url)) run("insertHTML", `<p><a href="${encodeURI(url)}">${encodeURI(url)}</a></p>`); }}><Play className="size-4" strokeWidth={2.6} /></B>
        <B title="Table" onClick={() => run("insertHTML", TABLE)}><Table className="size-4" strokeWidth={2.6} /></B>
        <B cmd="insertHorizontalRule" title="Divider"><Minus className="size-4" strokeWidth={3} /></B>
        <B title="Expand" onClick={() => { big.current = !big.current; if (ref.current) ref.current.style.minHeight = `${big.current ? minHeight * 2.2 : minHeight}px`; }}><Maximize2 className="size-4" strokeWidth={2.6} /></B>
      </div>
      <div ref={ref} role="textbox" aria-multiline aria-label={label} contentEditable suppressContentEditableWarning onInput={() => onChange(ref.current?.innerHTML ?? "")}
        style={{ minHeight }} className="border border-t-0 border-[#eee] bg-background px-3 py-2 text-[14px] leading-6 outline-none [&_a]:text-vc-link [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" />
    </div>
  );
}
