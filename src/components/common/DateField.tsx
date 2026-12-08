import { format, parseISO } from "date-fns";
import { CalendarDays, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isoDay } from "@/lib/school-store";

/** The app's date picker: a button showing the date that opens the calendar (same calendar as assignment dates). Empty means no date. */
export function DateField({ value, onChange, label, className = "" }: { value: string | undefined; onChange: (v: string | undefined) => void; label: string; className?: string }) {
  const d = value ? parseISO(value) : undefined;
  return (
    <Popover>
      <div className="flex items-center gap-1">
        <PopoverTrigger asChild>
          <button type="button" aria-label={label} className={`flex items-center justify-between text-left ${d ? "" : "text-[#9aa0a6]"} ${className}`}>
            {d ? format(d, "MMMM d, yyyy") : "Select date"}<CalendarDays className="ml-2 size-3 text-[#555]" fill="currentColor" />
          </button>
        </PopoverTrigger>
        {d && <button type="button" aria-label={`Clear ${label}`} onClick={() => onChange(undefined)} className="text-[#777] hover:text-foreground"><X className="size-3.5" /></button>}
      </div>
      <PopoverContent align="start" sideOffset={8} className="w-[246px] rounded-[3px] border-[#f0f0f0] p-2 shadow-[0_2px_14px_rgba(0,0,0,.12)] [--cell-size:28px] [&_[data-selected-single=true]]:!rounded-[2px] [&_[data-selected-single=true]]:!bg-[#2f6fc4] [&_button]:text-[11px]">
        <Calendar mode="single" selected={d} {...(d ? { defaultMonth: d } : {})} onSelect={(x) => x && onChange(isoDay(x))} />
      </PopoverContent>
    </Popover>
  );
}
