import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { monthDate, type Entry, type Finance } from "./model";
import { billsForMonth } from "./planning";

const monthFormat = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function BillCalendar({
  f,
  asOf,
  cash,
  onChoose,
}: {
  f: Finance;
  asOf: string;
  cash: (value: number) => string;
  onChoose: (e: Entry) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState("");
  const start = monthDate(asOf.slice(0, 7) + "-01", offset);
  const month = start.slice(0, 7);
  const days = useMemo(() => {
    const byDate = new Map<string, Entry[]>();
    if (loaded)
      for (const bill of billsForMonth(f, month)) {
        const group = byDate.get(bill.date);
        if (group) group.push(bill);
        else byDate.set(bill.date, [bill]);
      }
    return byDate;
  }, [f, month, loaded]);
  const last = new Date(
    Date.parse(monthDate(start, 1)) - 86_400_000,
  ).getUTCDate();
  const chosen = days.get(selected) ?? [];
  function navigate(by: number) {
    setOffset((n) => n + by);
    setSelected("");
  }
  return (
    <section className="panel planning-calendar">
      <button
        type="button"
        className="calendar-toggle"
        aria-expanded={open}
        aria-controls="bill-calendar"
        onClick={event => {
          if (!open) {
            setLoaded(true);
            const toggle = event.currentTarget;
            if (toggle.getBoundingClientRect().bottom + 400 > window.innerHeight)
              toggle.scrollIntoView?.({ block:"start", behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          }
          setOpen((v) => !v);
        }}
      >
        <CalendarDays size={19} />
        <strong>Calendário de contas</strong>
        <ChevronRight size={18} className={open ? "turned" : ""} />
      </button>
      <div className="bill-reveal" data-open={open} inert={!open} aria-hidden={!open} id="bill-calendar">
        <div className="bill-interior">
         {loaded && <>
          <div className="calendar-navigation">
            <button
              type="button"
              className="icon-button"
              aria-label="Mês anterior"
              onClick={() => navigate(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <strong aria-live="polite">
              {monthFormat.format(new Date(start))}
            </strong>
            <button
              type="button"
              className="icon-button"
              aria-label="Próximo mês"
              onClick={() => navigate(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="bill-days" key={month}>
            {weekdays.map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: new Date(start).getUTCDay() }, (_, i) => (
              <span key={"space" + i} />
            ))}
            {Array.from({ length: last }, (_, i) => {
              const date = month + "-" + String(i + 1).padStart(2, "0");
              const bills = days.get(date) ?? [];
              return (
                <button
                  key={date}
                  type="button"
                  disabled={!bills.length}
                  aria-current={date === asOf ? "date" : undefined}
                  aria-pressed={selected === date}
                  aria-label={`${date.split("-").reverse().join("/")}, ${bills.length} conta(s)`}
                  onClick={() => {
                    setSelected(date);
                    if (bills.length === 1) onChoose(bills[0]);
                  }}
                >
                  {i + 1}
                  {!!bills.length && (
                    <i className={date < asOf ? "late" : ""} />
                  )}
                </button>
              );
            })}
          </div>
          {chosen.length ? (
            <div className="planning-list" aria-label="Contas do dia">
              {chosen.map((e) => (
                <button key={e.id} type="button" onClick={() => onChoose(e)}>
                  <strong>{e.description}</strong>
                  <span>{cash(e.cents)}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <p className="muted">
              {days.size
                ? "Toque em um dia marcado para consultar as contas."
                : "Nenhuma conta pendente neste mês."}
            </p>
          )}
         </>}
        </div>
      </div>
    </section>
  );
}
