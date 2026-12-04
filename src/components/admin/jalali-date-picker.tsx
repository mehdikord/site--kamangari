"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { faPlain } from "@/lib/format";
import {
  fromJalaliDateTime,
  JALALI_MONTHS,
  jalaliMonthLength,
  jalaliWeekday,
  toJalaliDateTime,
  todayJalali,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  type JalaliDate,
  type JalaliDateTime,
} from "@/lib/jalali";

const pad = (n: number) => faPlain(n).padStart(2, "۰");
const same = (a: JalaliDate | null, b: JalaliDate | null) => !!a && !!b && a.jy === b.jy && a.jm === b.jm && a.jd === b.jd;

/** "جمعه ۱۳ آذر ۱۴۰۵ · ۱۵:۳۹" */
export function formatJalaliValue(value: JalaliDateTime, withTime: boolean) {
  const weekday = WEEKDAYS[jalaliWeekday(value.jy, value.jm, value.jd)];
  const date = `${weekday} ${faPlain(value.jd)} ${JALALI_MONTHS[value.jm - 1]} ${faPlain(value.jy)}`;
  return withTime ? `${date} · ${pad(value.hour)}:${pad(value.minute)}` : date;
}

/** Moves a Jalali date by whole days, across months and years. */
function addDays(date: JalaliDate, days: number): JalaliDate {
  let { jy, jm, jd } = date;
  jd += days;
  while (jd < 1) {
    jm -= 1;
    if (jm < 1) [jm, jy] = [12, jy - 1];
    jd += jalaliMonthLength(jy, jm);
  }
  while (jd > jalaliMonthLength(jy, jm)) {
    jd -= jalaliMonthLength(jy, jm);
    jm += 1;
    if (jm > 12) [jm, jy] = [1, jy + 1];
  }
  return { jy, jm, jd };
}

function addMonths({ jy, jm }: { jy: number; jm: number }, months: number) {
  const index = jy * 12 + (jm - 1) + months;
  return { jy: Math.floor(index / 12), jm: (index % 12) + 1 };
}

/**
 * Jalali date (and time) picker. `value` and `onChange` use ISO strings (UTC) so storage stays standard;
 * the calendar and the time are Jalali and Iran time.
 */
export function JalaliDatePicker({
  id,
  value,
  onChange,
  withTime = true,
  placeholder = "انتخاب تاریخ…",
  invalid,
  describedBy,
  defaultTime = { hour: 12, minute: 0 },
}: {
  id?: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  withTime?: boolean;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Time used when a day is picked before any time is set */
  defaultTime?: { hour: number; minute: number };
}) {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => (value && !Number.isNaN(Date.parse(value)) ? toJalaliDateTime(new Date(value)) : null), [value]);
  const today = useMemo(() => (open ? todayJalali() : null), [open]);
  const [view, setView] = useState(() => ({ jy: selected?.jy ?? 1400, jm: selected?.jm ?? 1 }));
  const [focus, setFocus] = useState<JalaliDate | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  // each time it opens, show the chosen month (or this month)
  function onOpenChange(next: boolean) {
    if (next) {
      const start = selected ?? todayJalali();
      setView({ jy: start.jy, jm: start.jm });
      setFocus({ jy: start.jy, jm: start.jm, jd: start.jd });
    }
    setOpen(next);
  }

  useEffect(() => {
    if (!open || !focus) return;
    const button = grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focus.jd}"]`);
    if (button && document.activeElement?.closest("[data-calendar-grid]")) button.focus();
  }, [focus, open]);

  const emit = (next: JalaliDateTime | null) => onChange(next ? fromJalaliDateTime(next).toISOString() : null);

  function pick(day: JalaliDate) {
    const time = selected ? { hour: selected.hour, minute: selected.minute } : withTime ? defaultTime : { hour: 0, minute: 0 };
    emit({ ...day, ...time });
    setFocus(day);
    if (!withTime) setOpen(false);
  }

  function setTime(part: "hour" | "minute", n: number) {
    const base = selected ?? { ...todayJalali(), ...defaultTime };
    emit({ ...base, [part]: n });
  }

  function onGridKey(e: React.KeyboardEvent) {
    if (!focus) return;
    // right-to-left: the right arrow goes back in time
    const step = { ArrowRight: -1, ArrowLeft: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      const next = addDays(focus, step);
      setFocus(next);
      setView({ jy: next.jy, jm: next.jm });
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const month = addMonths(view, e.key === "PageUp" ? -1 : 1);
      setView(month);
      setFocus({ ...month, jd: Math.min(focus.jd, jalaliMonthLength(month.jy, month.jm)) });
    }
  }

  const length = jalaliMonthLength(view.jy, view.jm);
  const offset = jalaliWeekday(view.jy, view.jm, 1);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const thisYear = (today ?? selected ?? { jy: view.jy }).jy;
  const years = Array.from({ length: 41 }, (_, i) => thisYear - 30 + i);
  if (!years.includes(view.jy)) years.push(view.jy);
  years.sort((a, b) => a - b);

  const select = "h-8 rounded-lg border border-input bg-white px-2 text-xs font-semibold outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <div className="relative">
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            aria-haspopup="dialog"
            className={cn(
              "flex h-10 w-full items-center gap-2 rounded-xl border border-input bg-white ps-3 pe-9 text-start text-[0.8125rem] outline-none transition-colors hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive",
              open && "border-ring ring-3 ring-ring/30",
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>{selected ? formatJalaliValue(selected, withTime) : placeholder}</span>
          </button>
        </Popover.Trigger>
        {selected && (
          <button type="button" onClick={() => onChange(null)} aria-label="پاک کردن تاریخ" className="absolute inset-y-0 end-1.5 my-auto grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-mist hover:text-danger">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>("[tabindex='0']")?.focus());
          }}
          className="z-[70] w-[19.5rem] rounded-2xl border bg-white p-3 shadow-[0_18px_50px_-18px_rgb(21_23_28/0.45)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97]"
          aria-label="انتخاب تاریخ شمسی"
        >
          <div className="mb-2 flex items-center gap-1.5">
            <button type="button" onClick={() => setView(addMonths(view, -1))} aria-label="ماه قبل" className="grid size-8 place-items-center rounded-lg hover:bg-mist"><ChevronRight className="size-4" /></button>
            <select aria-label="ماه" value={view.jm} onChange={(e) => setView({ ...view, jm: Number(e.target.value) })} className={cn(select, "flex-1")}>
              {JALALI_MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
            </select>
            <select aria-label="سال" value={view.jy} onChange={(e) => setView({ ...view, jy: Number(e.target.value) })} className={cn(select, "w-20")}>
              {years.map((y) => <option key={y} value={y}>{faPlain(y)}</option>)}
            </select>
            <button type="button" onClick={() => setView(addMonths(view, 1))} aria-label="ماه بعد" className="grid size-8 place-items-center rounded-lg hover:bg-mist"><ChevronLeft className="size-4" /></button>
          </div>

          <div role="grid" aria-label={`${JALALI_MONTHS[view.jm - 1]} ${faPlain(view.jy)}`} ref={grid} data-calendar-grid onKeyDown={onGridKey}>
            <div role="row" className="grid grid-cols-7">
              {WEEKDAYS_SHORT.map((d, i) => (
                <span key={d} role="columnheader" aria-label={WEEKDAYS[i]} className={cn("grid h-7 place-items-center text-[0.7rem] font-semibold text-muted-foreground", i === 6 && "text-danger/70")}>{d}</span>
              ))}
            </div>
            {Array.from({ length: cells.length / 7 }, (_, row) => (
              <div role="row" key={row} className="grid grid-cols-7 gap-y-0.5">
                {cells.slice(row * 7, row * 7 + 7).map((day, col) => {
                  if (day === null) return <span key={`e-${col}`} role="gridcell" />;
                  const date = { jy: view.jy, jm: view.jm, jd: day };
                  const isSelected = same(date, selected);
                  const isToday = same(date, today);
                  const isFocus = focus ? same(date, focus) : day === 1;
                  const inMonth = focus && focus.jy === view.jy && focus.jm === view.jm;
                  return (
                    <span key={day} role="gridcell" aria-selected={isSelected}>
                      <button
                        type="button"
                        data-day={day}
                        tabIndex={(inMonth ? isFocus : day === 1) ? 0 : -1}
                        onClick={() => pick(date)}
                        onFocus={() => setFocus(date)}
                        aria-label={`${WEEKDAYS[col]} ${faPlain(day)} ${JALALI_MONTHS[view.jm - 1]} ${faPlain(view.jy)}${isToday ? " (امروز)" : ""}`}
                        aria-current={isToday ? "date" : undefined}
                        className={cn(
                          "mx-auto grid size-9 place-items-center rounded-xl text-[0.8125rem] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                          isSelected ? "bg-brand font-bold text-white" : isToday ? "bg-accent font-bold text-brand" : col === 6 ? "text-danger/80 hover:bg-mist" : "hover:bg-mist",
                        )}
                      >
                        {faPlain(day)}
                      </button>
                    </span>
                  );
                })}
              </div>
            ))}
          </div>

          {withTime && (
            <div className="mt-2 flex items-center gap-2 border-t pt-3">
              <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs font-semibold">ساعت</span>
              <div dir="ltr" className="ms-auto flex items-center gap-1">
                <select aria-label="ساعت" value={selected?.hour ?? defaultTime.hour} onChange={(e) => setTime("hour", Number(e.target.value))} className={cn(select, "w-16 text-center")}>
                  {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{pad(h)}</option>)}
                </select>
                <span className="font-bold text-muted-foreground">:</span>
                <select aria-label="دقیقه" value={selected?.minute ?? defaultTime.minute} onChange={(e) => setTime("minute", Number(e.target.value))} className={cn(select, "w-16 text-center")}>
                  {Array.from({ length: 60 }, (_, m) => <option key={m} value={m}>{pad(m)}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center gap-1.5 border-t pt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const now = todayJalali();
                emit(withTime ? now : { ...now, hour: 0, minute: 0 });
                setView({ jy: now.jy, jm: now.jm });
                setFocus(now);
              }}
            >
              {withTime ? "اکنون" : "امروز"}
            </Button>
            {selected && <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => onChange(null)}>پاک کردن</Button>}
            <Popover.Close asChild>
              <Button type="button" size="sm" variant="brand" className="ms-auto min-w-16">تأیید</Button>
            </Popover.Close>
          </div>
          <p className="mt-2 text-[0.65rem] text-muted-foreground">زمان‌ها به وقت ایران است.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
