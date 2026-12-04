import type { ReactNode } from "react";
import { AppLink } from "@/components/common/AppLink";

/** A workspace or item tile: a gold label strip ("WORKSPACE", "5 Items") over a pale yellow body holding the name. */
export function WorkspaceTile({ head, children, onClick, href }: { head: string; children: ReactNode; onClick?: () => void; href?: string }) {
  const cls = "block h-[106px] w-full overflow-hidden border border-[#efe0ae] bg-[#fdf8e6] text-left shadow-[0_1px_1px_rgba(0,0,0,.06)] hover:brightness-[0.98]";
  const inner = <><span className="block bg-[#f6d57d] px-2.5 py-[3px] text-[12px] font-bold uppercase leading-[16px] tracking-wide text-white">{head}</span><span className="block px-2.5 pt-2.5 text-[18px] leading-[22px] text-[#333]">{children}</span></>;
  return href ? <AppLink href={href} className={cls}>{inner}</AppLink> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}
