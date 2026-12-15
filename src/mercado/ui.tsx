import { useEffect, useRef, type ReactNode, type FormEvent } from "react";
import {
  X,
  Package,
  Camera,
  CarFront,
  BottleWine,
  Headphones,
  Backpack,
  Projector,
  Gamepad2,
  Speaker,
  Watch,
  Search,
  Check,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { type Produto, situacao } from "./core";
export const simbolos: Record<string, [LucideIcon, string, string]> = {
  caixa: [Package, "#ffbf60", "Caixa"],
  camera: [Camera, "#c9bcff", "Câmera"],
  carro: [CarFront, "#ff8a75", "Carro"],
  garrafa: [BottleWine, "#6be2bd", "Garrafa"],
  fone: [Headphones, "#89bbff", "Fone"],
  mochila: [Backpack, "#efbc76", "Mochila"],
  projetor: [Projector, "#c6a7ff", "Projetor"],
  controle: [Gamepad2, "#81d9ec", "Controle"],
  som: [Speaker, "#ff9baf", "Som"],
  relogio: [Watch, "#9cbbff", "Relógio"],
};
export function Figura({ p }: { p: Pick<Produto, "icone"> }) {
  const [Icon, color] = Object.hasOwn(simbolos, p.icone)
    ? simbolos[p.icone]
    : simbolos.caixa;
  return (
    <span
      className="m-figure"
      style={{
        background: `linear-gradient(135deg,${color}25,${color}0c)`,
        color,
      }}
    >
      <Icon size={23} fill={color + "20"} strokeWidth={1.8} />
    </span>
  );
}
export function tag(p: Produto) {
  return situacao(p) === "Repor"
    ? "orange"
    : situacao(p) === "Esgotado"
      ? "red"
      : "mint";
}
export const real = (c: number | null) =>
  c == null
    ? "—"
    : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (n: number | null, d = 0) =>
  n == null
    ? "—"
    : n.toLocaleString("pt-BR", {
        maximumFractionDigits: d,
        minimumFractionDigits: d,
      });
export const pct = (n: number | null) => (n == null ? "—" : num(n, 1) + "%");
export const dataBR = (s: string) =>
  s.split("-").reverse().slice(0, 2).join("/");
export type Cash = (v: number | null) => string;
export const findText = (s: string) =>
  s
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export function SearchBox({
  query,
  set,
  placeholder,
}: {
  query: string;
  set: (s: string) => void;
  placeholder: string;
}) {
  return (
    <div className="m-search">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder}
        value={query}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
export function IconButton({
  label,
  icon: Icon,
  action,
  disabled = false,
}: {
  label: string;
  icon: LucideIcon;
  action: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="m-icon"
      disabled={disabled}
      title={label}
      aria-label={label}
      onClick={action}
    >
      <Icon size={18} />
    </button>
  );
}
export function Metric({
  icon: Icon,
  title,
  value,
  sub,
  tone = "gold",
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: string;
  onClick?: () => void;
}) {
  const Content = (
    <>
      <span className={"m-metricIcon " + tone}>
        <Icon size={21} strokeWidth={1.8} />
      </span>
      <span className="m-metricBody">
        <span>{title}</span>
        <strong>{value}</strong>
        {sub && <small>{sub}</small>}
      </span>
      {onClick && <ArrowUpRight className="m-linkarrow" size={16} />}
    </>
  );
  return onClick ? (
    <button className="m-metric" onClick={onClick}>
      {Content}
    </button>
  ) : (
    <div className="m-metric">{Content}</div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="m-empty">
      <Package size={28} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
export function Dialog({
  title,
  children,
  close,
  submit,
  busy,
  error,
  label,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  submit?: (e: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  error?: string;
  label?: string;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const m = ref.current!,
      old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    m.showModal();
    return () => {
      m.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={"m-popup" + (wide ? " wide" : "")}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit?.(e);
        }}
      >
        <div className="m-row m-popHead">
          <h2>{title}</h2>
          <IconButton label="Fechar" icon={X} action={close} disabled={busy} />
        </div>
        <div className="m-popBody">{children}</div>
        {error && (
          <p role="alert" className="m-error">
            {error}
          </p>
        )}
        {submit && (
          <div className="m-popFoot">
            <button
              type="button"
              className="m-btn"
              onClick={close}
              disabled={busy}
            >
              Voltar
            </button>
            <button type="submit" className="m-btn primary" disabled={busy}>
              <Check size={17} />
              {busy ? "Salvando…" : label || "Salvar"}
            </button>
          </div>
        )}
      </form>
    </dialog>
  );
}
export function NumberBox({
  title,
  name,
  value,
  kind = "int",
  change,
  optional = false,
  min = 0,
  max,
}: {
  title: string;
  name: string;
  value: number | null;
  kind?: "int" | "cash" | "decimal";
  change?: (v: number | null) => void;
  optional?: boolean;
  min?: number;
  max?: number;
}) {
  const money = kind === "cash";
  return (
    <label>
      {title}
      <input
        type="number"
        name={name}
        placeholder={optional ? "Sem dado" : kind === "int" ? "0" : "0,00"}
        min={min}
        max={max ?? (kind === "int" ? 999999 : 999999999)}
        step={kind === "int" ? 1 : 0.01}
        inputMode={kind === "int" ? "numeric" : "decimal"}
        required={!optional}
        defaultValue={
          value == null ? "" : money ? (value / 100).toFixed(2) : value
        }
        onChange={(e) =>
          change?.(
            !e.target.value
              ? null
              : money
                ? Math.round(+e.target.value * 100)
                : +e.target.value,
          )
        }
      />
    </label>
  );
}
export function read(e: FormEvent<HTMLFormElement>) {
  const data = new FormData(e.currentTarget);
  const str = (n: string) => String(data.get(n) ?? "").trim();
  return {
    str,
    n: (k: string) => Number(str(k)),
    cents: (k: string) => Math.round(Number(str(k)) * 100),
  };
}
