import { Engraving, FinanceBrand, ImpMark } from "../finance/Identity";
import { FinanceOpening } from "../finance/FinanceOpening";
import { appearances, getAppearance, readAppearance, saveAppearance, alternateAppearance, type AppearanceId } from "../finance/appearance";
import "../finance/appearance.css";
import { ProductionPanel } from "../finance/ProductionPanel";
import { initialProduction } from "../finance/production";
import { applyProduction, productionPots, isProductionEntry } from "../finance/productionIntegration";
import { Fragment, type CSSProperties } from "react";
import { BillCalendar } from "../finance/BillCalendar";
import { HomeLayoutEditor, ReorderControls } from "../finance/HomeLayoutEditor";
import { arrangePots, defaultHomeLayout, layoutKey, moveItem, readHomeLayout, type HomeLayout } from "../finance/homeLayout";
import "../finance/home-customize.css";
import { familyPlanning, recordBillPayment, alertStage, dueLabel } from "../finance/planning";
import { FamilyProfile } from "../finance/FamilyProfile";
import { familyEvolution } from "../finance/evolution";
import "../finance/refinements.css";
import { PotSymbol, potSymbol, symbols } from "../finance/PotSymbol";
import { AnimatedMoney } from "../finance/AnimatedMoney";
import { PercentageControl } from "../finance/PercentageControl";
import { storage } from "../finance/storage";
import { useMemo, useState, FormEvent, useEffect, useLayoutEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Home,
  List,
  Wallet,
  Target,
  Settings,
  LogOut,
  Sun,
  Moon,
  X,
  Pencil,
  Trash2,
  RotateCcw,
  Copy,
  ArrowRightLeft,
  Download,
  Search,
  Check,
  ChevronRight,
  ShieldCheck,
  CalendarDays,
  Bell,
  Eye,
  EyeOff,
  ChevronLeft,
  PiggyBank,
  TrendingUp,
  TrendingDown,
  Camera,
  Sparkles,
  User,
  Menu as MenuIcon,
  Crown,
  ReceiptText,
  SlidersHorizontal,
  ListChecks,
} from "lucide-react";
import { useFinance } from "../finance/useFinance";
import {
  Finance,
  Pot,
  Entry,
  Recurrence,
  Goal,
  balances,
  today,
  money,
  parseMoney,
  decimal,
  entry,
  uid,
  allocate,
  allocateContribution,
  directIncomeAllocations,
  potAllocationBase,
  validatePots,
  closeMonth,
  generateRecurring,
  validateFinance,
  migrate,
  monthDate,
  Actor,
  actorName,
  resetFinance,
  MARKETPLACE_ID,
  contributionPolicy,
  marketplacePolicyPot,
  validateMarketplace,
} from "../finance/model";
import "../finance/finance.css";
import "../finance/dashboard-v5-2.css";
import "../finance/planning.css";
import "../finance/experience.css";
import { normalizeSearch, entryMatches, canArchive, csvForEntries, assertUnchanged, pageSlice, LEDGER_PAGE_SIZE, filteredLedgerTotals } from "../finance/experience";
type View =
  "home" | "ledger" | "pots" | "bills" | "goals" | "settings" | "profile" | "production";
const navViews: Exclude<View, "profile">[] = [
  "home",
  "ledger",
  "pots",
  "bills",
  "goals",
  "settings",
  "production",
];
type Modal =
  | {
      type: "entry";
      kind: Entry["kind"];
      incomeMode?: "direct" | "distributed";
      existing?: Entry;
      presetPot?: string;
      presetDest?: string;
      presetDate?: string;
    }
  | { type: "pot"; existing?: Pot }
  | { type: "bill"; existing?: Recurrence }
  | { type: "goal"; existing?: Goal }
  | { type: "rule" }
  | { type: "asset" }
  | { type: "setup" }
  | { type: "marketplace" }
  | { type: "reset" }
  | null;
const labels = {
  home: "Visão geral",
  ledger: "Extrato",
  pots: "Potes",
  bills: "Contas",
  goals: "Metas",
  settings: "Configurações",
  profile: "Meu perfil",
  production: "Gestão de Capturas",
};
const icons = {
  home: Home,
  ledger: List,
  pots: Wallet,
  bills: CalendarDays,
  goals: Target,
  settings: Settings,
  profile: User,
  production: Camera,
};
const kindNames = {
  income: "Entrada",
  expense: "Gasto",
  transfer: "Transferência",
};
const displayDate = (s: string) => s.split("-").reverse().join("/");
const ledgerDayTitle = (date: string, reference = today()) => {
  if (date === reference) return "Hoje";
  const yesterday = new Date(`${reference}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (date === yesterday.toISOString().slice(0, 10)) return "Ontem";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
};
const ledgerMonthTitle = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T12:00:00Z`));
function Field({ label, children }: { label: string; children: any }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function ModalShell({
  title,
  onClose,
  children,
  entrySheet = false,
}: {
  title: string;
  onClose: () => void;
  children: any;
  entrySheet?: boolean;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      document.documentElement.style.setProperty(
        "--visual-height",
        `${viewport?.height || window.innerHeight}px`,
      );
      document.documentElement.style.setProperty(
        "--visual-top",
        `${viewport?.offsetTop || 0}px`,
      );
    };
    updateViewport();
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport);
    (dialogRef.current?.querySelector<HTMLElement>("[data-initial-focus]") || dialogRef.current?.querySelector<HTMLButtonElement>("button"))?.focus();
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        const items = Array.from(
          dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ) || [],
        );
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", fn);
    const old = document.body.style.overflow;
    const originalBodyPosition = document.body.style.position;
    const originalBodyTop = document.body.style.top;
    const originalBodyWidth = document.body.style.width;
    const originalBodyLeft = document.body.style.left;
    const pageScroll = window.scrollY;
    document.body.style.overflow = "hidden";
    // iOS Safari: impede pan horizontal do fundo ao focar valor/data/select.
    if (entrySheet) {
      document.body.style.position = "fixed";
      document.body.style.top = `-${pageScroll}px`;
      document.body.style.left = "0";
      document.body.style.width = "100%";
    }
    return () => {
      document.removeEventListener("keydown", fn);
      document.body.style.overflow = old;
      if (entrySheet) {
        document.body.style.position = originalBodyPosition;
        document.body.style.top = originalBodyTop;
        document.body.style.left = originalBodyLeft;
        document.body.style.width = originalBodyWidth;
        window.scrollTo(0, pageScroll);
      }
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
      document.documentElement.style.removeProperty("--visual-height");
      document.documentElement.style.removeProperty("--visual-top");
      previouslyFocused?.focus();
    };
  }, []);
  return (
    <div className={`modal-backdrop${entrySheet ? " finance-v53-backdrop" : ""}`} onClick={onClose}>
      <section
        className={`modal${entrySheet ? " finance-v53-sheet" : ""}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-button" aria-label="Fechar" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function exportFile(name: string, text: string, type = "application/json") {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function FinanceCenterView({
  demo = false,
  actor = "voce",
  onLogout,
}: {
  demo?: boolean;
  actor?: Actor;
  onLogout?: () => void;
  emailUsuario?: string;
}) {
  const [asOf, setAsOf] = useState(today);
  useEffect(() => {
    const refresh = () => setAsOf(today());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const {
    data: f,
    save,
    status,
    error,
    saving,
    lastReset,
    lastSync, retry,
  } = useFinance(demo, actor, asOf);
  const [view, setView] = useState<View>("home"),
    [modal, setModal] = useState<Modal>(null),
    [toast, setToast] = useState(""),
    [localError, setLocalError] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7)),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [potFilter, setPotFilter] = useState("all"),
    [showDeleted, setShowDeleted] = useState(false),
    [hidden, setHidden] = useState(false),
    [surplusDismissed, setSurplusDismissed] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceId>(() => readAppearance(storage, actor));
  const homeLayoutKey=layoutKey(actor,demo);
  const [homeLayout,setHomeLayout]=useState<HomeLayout>(()=>readHomeLayout(storage.getItem(homeLayoutKey)));
  const [homeDraft,setHomeDraft]=useState<HomeLayout|null>(null);
  const [layoutNotice,setLayoutNotice]=useState("");
  const visibleLayout=homeDraft??homeLayout;
  useEffect(()=>{if(!layoutNotice)return;const clear=window.setTimeout(()=>setLayoutNotice(""),5000);return ()=>window.clearTimeout(clear)},[layoutNotice]);
  function startHomeLayout(){setLayoutNotice("");setHomeDraft({...homeLayout});}
  function finishHomeLayout(){
    if(!homeDraft)return;
    const saved=storage.setItem(homeLayoutKey,JSON.stringify(homeDraft));
    setHomeLayout(homeDraft);setHomeDraft(null);
    setLayoutNotice(saved?"Início personalizado neste dispositivo.":"Preferência aplicada nesta sessão, mas o armazenamento local está indisponível.");
  }

  const activeAppearance = getAppearance(appearance)!;
  const dark = activeAppearance.dark;
  function chooseAppearance(id: AppearanceId) {
    saveAppearance(storage, actor, id);
    setAppearance(id);
  }
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(()=>{
    setMenuOpen(false);
    if(window.scrollY) window.scrollTo({top:0,behavior:"instant"});
  },[view]);
  const [globalOpen, setGlobalOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const movementDraftKey = `imp-finance-draft:${demo?"demo":"personal"}:${actor}`;
  const [globalTerm, setGlobalTerm] = useState("");
  const [ledgerTerm, setLedgerTerm] = useState("");
  const [allMonths, setAllMonths] = useState(false);
  const [entryStatus, setEntryStatus] = useState("all");
  const [ledgerFiltersOpen, setLedgerFiltersOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerSort, setLedgerSort] = useState<"recent"|"old">("recent");
  const [captureTarget, setCaptureTarget] = useState("");
  const [focusEntry, setFocusEntry] = useState<string | null>(null);
  const modalRevision = useRef<number|null>(null);
  useEffect(() => { setLedgerPage(1); }, [month, allMonths, ledgerTerm, filter, potFilter, showDeleted, entryStatus, ledgerSort]);
  useEffect(() => { const t = window.setTimeout(() => setLedgerTerm(search), 180); return () => clearTimeout(t); }, [search]);
  useEffect(() => { const t = window.setTimeout(() => setGlobalTerm(globalQuery), 180); return () => clearTimeout(t); }, [globalQuery]);
  useEffect(() => { setSelectedIds([]); setSelectionMode(false); }, [view, month, allMonths, ledgerTerm, filter, potFilter, showDeleted, entryStatus, ledgerSort]);

  const [patrimonyDetail, setPatrimonyDetail] = useState<string | null>(null);
  const [potDetail, setPotDetail] = useState<string | null>(null);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    value: number;
    balance: number;
    label: string;
    market: boolean;
    scheduled: boolean;
    medals: string[];
    xpGained: number;
  } | null>(null);
  const setupPrompted = useRef(false);
  useEffect(() => {
    const color = activeAppearance.bg;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", color);
    document
      .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute("content", dark ? "black-translucent" : "default");
    const previous = document.body.style.backgroundColor;
    document.body.style.backgroundColor = color;
    return () => { document.body.style.backgroundColor = previous; };
  }, [dark, activeAppearance.bg]);
  const [billDialog, setBillDialog] = useState<"alerts" | Entry | null>(null);
  const [actorFilter, setActorFilter] = useState("all");
  useEffect(() => { setSelectedIds([]);setLedgerPage(1); }, [actorFilter]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menuOpen) setMenuOpen(false);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !modal && !billDialog && !potDetail && !patrimonyDetail && !(event.target instanceof HTMLElement && (event.target.matches("input,textarea,select") || event.target.isContentEditable))) {
        event.preventDefault(); setMenuOpen(false); setGlobalOpen(v => !v);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [modal, billDialog, potDetail, patrimonyDetail, menuOpen]);
  const [undo, setUndo] = useState<Entry | null>(null);
  const b = useMemo(() => (f ? balances(f, asOf) : null), [f, asOf]);
  const plan = useMemo(() => f && b ? familyPlanning(f, asOf, b) : null, [f, b, asOf]);

  const [notice, setNotice] = useState("");
  const seenNotice = useRef("");
  const firstAlert = plan?.alerts[0];
  const alertKey = firstAlert ? [actor, demo, asOf, firstAlert.id, alertStage(firstAlert.date, asOf)].join("/") : "";
  useEffect(() => {
    if (!alertKey || view !== "home" || !f?.configured || modal || billDialog || seenNotice.current === alertKey) return;
    seenNotice.current = alertKey;
    try {
      if (sessionStorage.getItem("imperio-planning-alert") === alertKey) return;
      sessionStorage.setItem("imperio-planning-alert", alertKey);
    } catch { /* In private mode the in-memory key still works. */ }
    setNotice(alertKey);
  }, [alertKey, view, f?.configured, modal, billDialog]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 9000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  function pay(bill: Entry) {
    setLocalError("");
    setNotice("");
    setBillDialog(bill);
  }
  useEffect(() => {
    if (f && (demo || status==="Salvo") && !f.configured && !setupPrompted.current && !modal) {
      setupPrompted.current = true;
      modalRevision.current = f.revision;
      setModal({ type: "setup" });
    }
  }, [f, modal, status, demo]);
  const cash = (v: number) => (hidden ? "R$ ••••" : money(v));
  async function change(
    fn: (s: Finance) => Finance,
    message = "Alteração salva",
    backupBefore = false,
    expectedRevision = f?.revision,
  ) {
    try {
      setLocalError("");
      const saved = await save(fn, backupBefore, expectedRevision);
      const previousEntries = new Map(f?.entries.map(e => [e.id, e]));
      const changed = saved.entries.filter(
        e => {
          const old = previousEntries.get(e.id);
          return !e.deleted && (!old || old.cents !== e.cents || old.status !== e.status);
        },
      );
      const movement = changed[changed.length - 1];
      if (movement) {
        const after = balances(saved);
        const market = movement.source.startsWith("marketplace:") ||
          (movement.kind === "income" && movement.destination === MARKETPLACE_ID);
        const bucket = market
          ? MARKETPLACE_ID
          : movement.kind === "transfer"
            ? movement.destination
            : movement.kind === "expense"
              ? movement.pot
              : movement.kind === "income" && movement.incomeMode === "direct"
                ? movement.destination
                : "";
        const label = market
          ? "Mercado Livre"
          : bucket
            ? saved.pots.find((p) => p.id === bucket)?.name ||
              "Sem distribuição"
            : "Livre para gastar";
        const previousEvolution = f ? familyEvolution(f, asOf) : null;
        const nextEvolution = familyEvolution(saved, asOf);
        const beforeMedals = previousEvolution
          ? previousEvolution
              .medals.filter((m) => m.unlocked)
              .map((m) => m.id)
          : [];
        const medals = nextEvolution
          .medals.filter((m) => m.unlocked && !beforeMedals.includes(m.id))
          .map((m) => m.name);
        setConfirmation({
          value: movement.cents,
          balance: bucket ? after.buckets[bucket] || 0 : after.free,
          label,
          market,
          scheduled: movement.date > today() || movement.status === "pending",
          medals,
          xpGained: Math.max(0, nextEvolution.xp - (previousEvolution?.xp ?? 0)),
        });
        setToast(
          movement.date > today() || movement.status === "pending"
            ? "Movimentação agendada"
            : movement.kind === "expense"
              ? message.includes("Pagamento")
                ? "Conta paga"
                : "Gasto registrado"
              : movement.kind === "income"
                ? movement.incomeMode === "direct" ? "Entrada registrada" : "Aporte distribuído"
                : "Transferência realizada",
        );
      } else {
        setConfirmation(null);
        setToast(message);
      }
      return true;
    } catch (e) {
      setLocalError((e as Error).message);
      return false;
    }
  }
  function open(m: Modal) {
    if (saving) return;
    modalRevision.current = f?.revision ?? null;
    setLocalError("");
    setModal(m);
  }
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  function toggleTheme() {
    saveAppearance(storage, actor, appearance);
    chooseAppearance(alternateAppearance(storage, actor, appearance));
  }
  const filtered = useMemo(() => {
    if (!f || view !== "ledger") return [];
    return f.entries
    .filter(
      (e) =>
        (showDeleted || !e.deleted) &&
        (actorFilter === "all" ||
          e.createdBy === actorFilter ||
          e.updatedBy === actorFilter) &&
        (allMonths || e.date.slice(0, 7) === month) &&
        (entryStatus === "all" || e.status === entryStatus) &&
        (filter === "all" ||
          (filter === "pending"
            ? e.status === "pending"
            : e.kind === filter)) &&
        (potFilter === "all" ||
          e.pot === potFilter ||
          e.destination === potFilter ||
          e.allocations[potFilter] > 0) &&
        entryMatches(e, ledgerTerm, f.pots),
    )
    .sort(
      (a, b) =>
        (ledgerSort === "recent" ? 1 : -1) * (b.date.localeCompare(a.date) ||
        b.recordedAt.localeCompare(a.recordedAt)),
    );
  }, [f, view, showDeleted, actorFilter, month, filter, potFilter, ledgerTerm, allMonths, entryStatus, ledgerSort]);
  const ledgerPagination = useMemo(()=>pageSlice(filtered,ledgerPage),[filtered,ledgerPage]);
  const ledgerTotals = useMemo(()=>filteredLedgerTotals(filtered,asOf),[filtered,asOf]);
  const focusSignature = focusEntry ? filtered.findIndex(e=>e.id===focusEntry) : -1;
  useEffect(()=>{
    if(view!=="ledger" || !focusEntry || focusSignature<0) return;
    const targetPage=Math.floor(focusSignature/LEDGER_PAGE_SIZE)+1;
    if(ledgerPagination.page!==targetPage){setLedgerPage(targetPage);return}
    const row=document.getElementById("ledger-entry-"+focusEntry);
    if(row){row.scrollIntoView?.({block:"center",behavior:"auto"});row.querySelector<HTMLButtonElement>(".ledger-v52-row-main")?.focus();setFocusEntry(null)}
  },[view,focusEntry,focusSignature,ledgerPagination.page]);
  const ledgerDays = useMemo(() => {
    const groups = new Map<string, Entry[]>();
    for (const e of ledgerPagination.rows) {
      const group = groups.get(e.date);
      if (group) group.push(e); else groups.set(e.date, [e]);
    }
    return [...groups];
  }, [ledgerPagination]);
  const searchResults = useMemo(() => {
    if (!f || !globalTerm.trim()) return [];
    const q = normalizeSearch(globalTerm);
    const sections = (Object.keys(labels) as View[]).filter(v => normalizeSearch(labels[v]).includes(q)).map(v => ({id: "section-"+v, title: labels[v], detail:"Seção", view:v, entry:undefined as Entry|undefined}));
    const entries = f.entries.filter(e => !e.deleted && entryMatches(e, globalTerm, f.pots)).sort((a,b) => b.date.localeCompare(a.date)).slice(0,30).map(e => ({id:e.id,title:e.description,detail:displayDate(e.date),view:"ledger" as View,entry:e}));
    const collections = [...f.pots.filter(p=>p.active).map(p=>({id:p.id,title:p.name,detail:"Pote",view:"pots" as View,entry:undefined})),...f.goals.map(g=>({id:g.id,title:g.name,detail:"Meta",view:"goals" as View,entry:undefined})),...f.recurrences.filter(r=>r.active).map(r=>({id:r.id,title:r.name,detail:"Conta recorrente",view:"bills" as View,entry:undefined}))].filter(r=>normalizeSearch(r.title+" "+r.id).includes(q));
    const captures=(f.production?.activities??[]).filter(a=>normalizeSearch([a.id,a.title,a.platform,a.date].join(" ")).includes(q)).map(a=>({id:a.id,title:a.title,detail:"Captura · "+displayDate(a.date),view:"production" as View,entry:undefined}));
    return [...sections,...entries,...collections,...captures].slice(0,40);
  },[f,globalTerm]);
  if (!f || !b || !plan)
    return <FinanceOpening actor={actor} error={error} retry={retry} onBack={onLogout}/>;
  const unallocated = Math.max(0, b.buckets.free || 0);
  const pots = f.pots.filter((p) => p.active);
  const displayedHomePots=arrangePots(pots,visibleLayout.pots);
  const homePotIds=displayedHomePots.map(p=>p.id);
  function moveHomePot(id:string,target:string){setHomeDraft(d=>d?{...d,pots:moveItem(homePotIds,id,target)}:null);}
  const currentSpent = new Map<string,number>();
  const cutoff=today();
  for (const e of f.entries) {
    if (!e.deleted && e.kind==="expense" && e.status==="paid" && e.pot &&
        e.date.slice(0,7)===cutoff.slice(0,7) && e.date<=cutoff) {
      currentSpent.set(e.pot,(currentSpent.get(e.pot)??0)+e.cents);
    }
  }
  const spentOnPot = (p:Pot) => p.rollover ? b.spent[p.id]||0 : currentSpent.get(p.id)||0;
  const potName = (id: string) =>
    id === "free"
      ? "Sem distribuição"
      : id === MARKETPLACE_ID
        ? "Mercado Livre"
        : f.pots.find((p) => p.id === id)?.name || "Categoria anterior";
  const pending = plan.pending;
  // Alerts are drawn from the same ordered bills. Highlight the relevant row in place.
  const reminderId = notice && notice === alertKey && !modal && !billDialog &&
    !potDetail && !patrimonyDetail && !toast ? firstAlert?.id : undefined;
  // Resumo de mês usado em Ajustes e na exportação: mantido após a limpeza da Home V5.2.
  const currentEntries = view === "settings" ? f.entries.filter(
    (e) => !e.deleted && e.date.slice(0, 7) === month,
  ) : [];
  const income = currentEntries
    .filter((e) => e.kind === "income" && e.status === "paid" &&
      e.date <= today() && !e.source.startsWith("marketplace:"))
    .reduce((sum, e) => sum + e.cents, 0);
  const expense = currentEntries
    .filter((e) => e.kind === "expense" && e.status === "paid" &&
      e.date <= today() && !e.source.startsWith("marketplace:"))
    .reduce((sum, e) => sum + e.cents, 0);
  async function softDelete(e: Entry) {
    if (isProductionEntry(e)) { setLocalError("Recebimento vinculado à Gestão de Capturas."); return; }
    if (f.closedMonths.some((m) => e.date.slice(0, 7) <= m)) {
      setLocalError("Reabra o mês antes de excluir este lançamento.");
      return;
    }
    if (!window.confirm(`Excluir “${e.description}”? Você poderá restaurar no extrato.`)) return;
    if (
      await change(
        (s) => ({
          ...s,
          entries: s.entries.map((x) =>
            x.id === e.id
              ? { ...x, deleted: true, updatedAt: new Date().toISOString() }
              : x,
          ),
        }),
        "Lançamento excluído. Você pode desfazer.",
      )
    )
      setUndo(e);
  }
  async function restore(e: Entry) {
    if (isProductionEntry(e)) { setLocalError("Movimentação excluída na Gestão de Capturas. Registre uma nova transferência por lá."); return; }
    if (f.closedMonths.some((m) => e.date.slice(0, 7) <= m)) {
      setLocalError(
        "Reabra os meses fechados antes de restaurar este lançamento.",
      );
      return;
    }

    await change(
      (s) => ({
        ...s,
        entries: s.entries.map((x) =>
          x.id === e.id
            ? { ...x, deleted: false, updatedAt: new Date().toISOString() }
            : x,
        ),
      }),
      "Lançamento restaurado",
    );
    setUndo(null);
  }
  async function distributeUnallocatedAcrossPots() {
    if (unallocated <= 0) {
      setLocalError("Não há saldo não alocado disponível para distribuir.");
      return;
    }
    const targets = f.pots
      .filter(
        (p) =>
          p.active &&
          !p.reserve &&
          p.mode === "percent" &&
          potAllocationBase(p) === "remainder" &&
          p.value > 0,
      )
      .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    const weight = targets.reduce((sum, p) => sum + p.value, 0);
    if (!targets.length || weight <= 0) {
      setLocalError(
        "Defina percentuais nos potes de uso antes de distribuir o saldo livre.",
      );
      return;
    }
    if (
      !window.confirm(
        `Distribuir ${cash(unallocated)} entre os potes de uso conforme as proporções atuais? As contas pendentes continuam visíveis e não bloqueiam o saldo.`,
      )
    )
      return;

    let assigned = 0;
    const transfers: Entry[] = targets.flatMap((p, index) => {
      const amount =
        index === targets.length - 1
          ? unallocated - assigned
          : Math.floor((unallocated * p.value) / weight);
      assigned += amount;
      if (amount <= 0) return [];
      return [
        entry(
          {
            id: uid(),
            kind: "transfer",
            description: `Distribuição de saldo livre · ${p.name}`,
            cents: amount,
            date: today(),
            pot: "free",
            destination: p.id,
          },
          f.pots,
        ),
      ];
    });
    await change(
      (state) => ({ ...state, entries: [...state.entries, ...transfers] }),
      "Saldo livre distribuído entre os potes",
    );
  }
  // O extrato apresenta o registro existente, sem criar uma segunda transação:
  // aportes entre potes têm sinal neutro porque não representam nova renda.
  const selectedEntries = filtered.filter(e => selectedIds.includes(e.id));
  const activeFilters = [
    ...(filter !== "all" ? [{label:filter==="pending"?"Pendentes":kindNames[filter as Entry["kind"]],clear:()=>setFilter("all")}] : []),
    ...(potFilter !== "all" ? [{label:potName(potFilter),clear:()=>setPotFilter("all")}] : []),
    ...(actorFilter !== "all" ? [{label:actorFilter==="sistema"?"Sistema":actorName(actorFilter as Actor),clear:()=>setActorFilter("all")}] : []),
    ...(entryStatus !== "all" ? [{label:entryStatus==="paid"?"Confirmadas":"Pendentes",clear:()=>setEntryStatus("all")}] : []),
    ...(showDeleted?[{label:"Inclui excluídos",clear:()=>setShowDeleted(false)}]:[]),
    ...(allMonths?[{label:"Todos os meses",clear:()=>setAllMonths(false)}]:[])
  ];
  const activeFilterCount=activeFilters.length;
  const thisMonth = asOf.slice(0,7);
  const monthMovements = view === "home" ? f.entries.filter(e => !e.deleted && e.status === "paid" && e.date <= asOf && e.date.slice(0,7) === thisMonth && !e.source.startsWith("marketplace:")) : [];
  const homeIncome = monthMovements.filter(e=>e.kind==="income").reduce((sum,e)=>sum+e.cents,0);
  const homeExpense = monthMovements.filter(e=>e.kind==="expense").reduce((sum,e)=>sum+e.cents,0);
  function resetLedgerFilters() {
    setSearch(""); setLedgerTerm(""); setFilter("all"); setPotFilter("all");
    setActorFilter("all"); setEntryStatus("all"); setShowDeleted(false); setAllMonths(false); setLedgerSort("recent");setLedgerPage(1);
  }
  async function archiveSelection() {
    const rows = selectedEntries;
    if (!rows.length || saving || rows.some(e => !canArchive(e, f.closedMonths))) return;
    const ids = new Set(rows.map(e=>e.id));
    if (!window.confirm(`Excluir ${rows.length} movimentações? Você poderá restaurá-las pelo extrato.`)) return;
    if (await change(cur=>{
      const current = cur.entries.filter(e=>ids.has(e.id));
      rows.forEach(e=>assertUnchanged(e,current.find(x=>x.id===e.id)));
      if(current.length!==ids.size || current.some(e=>!canArchive(e,cur.closedMonths))) throw new Error("A seleção mudou. Revise os lançamentos.");
      return {...cur,entries:cur.entries.map(e=>ids.has(e.id)?{...e,deleted:true,updatedAt:new Date().toISOString()}:e)};
    }, "Movimentações arquivadas no extrato")) {setSelectedIds([]);setSelectionMode(false);}
  }
  function ledgerRow(e: Entry) {
    const isMarketplace = e.source.startsWith("marketplace:") ||
      e.pot === MARKETPLACE_ID || e.destination === MARKETPLACE_ID;
    const isRecurring = !!f.recurrences.find((rec) => rec.id === e.source);
    const context = e.kind === "transfer"
      ? `Transferência interna · ${potName(e.pot)} → ${potName(e.destination)}`
      : e.kind === "income"
        ? e.incomeMode === "direct"
          ? `Entrada · ${potName(e.destination || Object.keys(e.allocations).find((id) => e.allocations[id] > 0) || "free")}`
          : isMarketplace ? "Entrada · Mercado Livre" : "Aporte · divisão automática"
        : `${isRecurring ? (e.status === "pending" ? "Pagamento pendente" : "Pagamento confirmado") : "Saída"} · ${potName(e.pot)}`;
    const entrySymbol = isMarketplace ? "market"
      : e.kind === "transfer" ? "investment"
      : e.kind === "income"
        ? e.incomeMode === "direct"
          ? potSymbol(f.pots.find((p) => p.id === e.destination) || {id: e.destination, name: potName(e.destination)} as Pot)
          : "investment"
        : isRecurring ? "debts" : potSymbol(f.pots.find((p) => p.id === e.pot) || {id: e.pot, name: potName(e.pot)} as Pot);
    const expanded = expandedEntryId === e.id;
    return (
      <article className={`ledger-v52-item${e.deleted ? " is-deleted" : ""}`} key={e.id} id={"ledger-entry-"+e.id}>
        {selectionMode && view === "ledger" && <label className="imp-select-row"><input type="checkbox" aria-label={`Selecionar ${e.description}`} checked={selectedIds.includes(e.id)} onChange={ev=>setSelectedIds(ids=>ev.target.checked?[...new Set([...ids,e.id])]:ids.filter(id=>id!==e.id))}/></label>}
        <button
          type="button"
          className="ledger-v52-row-main"
          aria-expanded={expanded}
          aria-label={`${e.description}, ${context}, ${cash(e.cents)}. ${expanded ? "Recolher detalhes" : "Ver detalhes"}`}
          onClick={() => setExpandedEntryId(expanded ? null : e.id)}
        >
          <span className={`ledger-v52-icon ${e.kind}${isMarketplace ? " market" : ""}`}>
            <PotSymbol symbol={entrySymbol} />
          </span>
          <span className="ledger-v52-entry-copy">
            <strong>{e.description}</strong>
            <small>{context}</small>
            {(e.deleted || e.status === "pending" || e.date > today()) && (
              <span className={`ledger-v52-state${e.deleted ? " deleted" : ""}`}>
                {e.deleted ? "Excluído" : e.date > today() ? "Agendado" : "Pendente"}
              </span>
            )}
          </span>
          <span className={`ledger-v52-amount ${e.kind}${e.status === "pending" ? " pending" : ""}`}>
            {e.kind === "income" ? "+ " : e.kind === "expense" ? "− " : ""}
            {cash(e.cents)}
          </span>
          <ChevronRight size={15} className={`ledger-v52-chevron${expanded ? " expanded" : ""}`} />
        </button>
        {expanded && (
          <div className="ledger-v52-details">
            <div className="ledger-v52-details-grid">
              <span>Data <strong>{displayDate(e.date)}</strong></span>
              {e.dueDate && <span>Vencimento original <strong>{displayDate(e.dueDate)}</strong></span>}
              <span>Tipo <strong>{e.kind === "income" ? e.incomeMode === "direct" ? "Entrada" : "Aporte distribuído" : e.kind === "expense" ? "Saída" : "Transferência"}</strong></span>
              <span>Status <strong>{e.deleted ? "Excluído" : e.status === "pending" ? "Pendente" : "Confirmado"}</strong></span>
              <span>Registrado por <strong>{actorName(e.createdBy)}</strong></span>
            </div>
            {e.updatedBy && e.updatedBy !== e.createdBy && (
              <p>Última alteração: {actorName(e.updatedBy)}</p>
            )}
            {e.kind === "transfer" && <p>Transferência entre saldos. Não soma como renda.</p>}
            <div className="ledger-v52-actions">
              {e.deleted ? (
                isProductionEntry(e) ? <small>Excluída pela Gestão de Capturas</small> : <button className="secondary" onClick={() => restore(e)}><RotateCcw size={15} /> Restaurar</button>
              ) : (
                <>
                  {e.status === "pending" && (
                    <button className="secondary" disabled={saving} onClick={() => pay(e)}>
                      <Check size={15} /> Marcar como pago
                    </button>
                  )}
                  {isProductionEntry(e) ? <small>Vinculado à Gestão de Capturas · lançamento protegido</small> : <>
                  <button className="secondary" onClick={() => open({ type: "entry", kind: e.kind, existing: e })}>
                    <Pencil size={15} /> Editar
                  </button>
                  <button className="secondary" onClick={() => open({
                    type: "entry", kind: e.kind,
                    existing: { ...e, id: "", date: today(), policy: [], source: "" },
                  })}>
                    <Copy size={15} /> Repetir
                  </button>
                  <button className="secondary danger-action" onClick={() => softDelete(e)}>
                    <Trash2 size={15} /> Excluir
                  </button></>}
                </>
              )}
            </div>
          </div>
        )}
      </article>
    );
  }
  return (
    <div className={`finance-app ${dark ? "dark" : ""}`} data-appearance={appearance} data-saving={saving}>
      <aside className="sidebar">
        <FinanceBrand />
        <p className="sidebar-caption">Planejamento familiar</p>
        <nav>
          {navViews.map((v) => {
            const Icon = icons[v];
            return (
              <button
                key={v}
                aria-current={view === v ? "page" : undefined}
                className={view === v ? "active" : ""}
                onClick={() => {
                  setView(v);
                  setLocalError("");
                }}
              >
                <Icon size={18} />
                <span>{labels[v]}</span>
                {view === v && <ChevronRight size={14} />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <span>
            <i
              className={
                status.includes("Falha") || status.includes("Sem conexão")
                  ? "offline"
                  : ""
              }
            />
            {saving ? "Sincronizando" : status}{!demo && lastSync && <small> · {new Date(lastSync).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</small>}
          </span>
          <button onClick={onLogout}>
            <LogOut size={16} /> Sair da conta
          </button>
        </div>
      </aside>
      <div className="im-slot"><div className="im-fixed"><div className="im-nav">
   <div className="im-logo"><ImpMark className="imp-mark"/><span className="sr-only">IMP </span>Finance</div>
   <nav className="im-links" aria-label="Seções principais"><button type="button" onClick={()=>{setMenuOpen(false);setView("home")}} aria-current={view==="home"?"page":undefined}>Início</button><button type="button" onClick={()=>{setMenuOpen(false);setView("ledger")}} aria-current={view==="ledger"?"page":undefined}>Extrato</button><button type="button" onClick={()=>{setMenuOpen(false);setView("pots")}} aria-current={view==="pots"?"page":undefined}>Potes</button><button type="button" onClick={()=>{setMenuOpen(false);setView("bills")}} aria-current={view==="bills"?"page":undefined}>Contas</button><button type="button" onClick={()=>{setMenuOpen(false);setView("goals")}} aria-current={view==="goals"?"page":undefined}>Metas</button></nav>
   <div className="im-tools"><button type="button" onClick={()=>{setGlobalOpen(true)}} aria-label="Buscar" title="Buscar"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 10.4a7.4 7.4 0 1 1-14.8 0 7.4 7.4 0 1 1 14.8 0M16 16l5 5"/></svg></button><button type="button" onClick={()=>{setNotice("");setBillDialog("alerts")}} aria-label="Avisos" title="Avisos" data-notice={plan.alerts.length>0}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 16l1-8a6 6 0 0 1 12 0l1 8 2 2H3l2-2M10 20a2.1 2 0 0 0 4 0"/></svg></button><button type="button" onClick={()=>{setHidden(!hidden)}} aria-label={hidden?"Mostrar valores":"Ocultar valores"} aria-pressed={hidden}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 12Q12-3 22 12 12 27 2 12ZM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0"/></svg></button><button type="button" onClick={()=>{toggleTheme()}} aria-label="Alternar tema" title="Alternar tema"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg></button>
    <details className="im-menu" onKeyDown={e=>{if(e.key==="Escape"){e.currentTarget.open=false;e.currentTarget.querySelector("summary")?.focus()}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}><summary aria-label="Menu"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M1 9h22M1 15h22"/></svg></summary>
      <div onClick={e=>{if((e.target as HTMLElement).closest("button"))e.currentTarget.closest("details")?.removeAttribute("open")}}><button type="button" onClick={()=>{setMenuOpen(false);setView("home")}} aria-current={view==="home"?"page":undefined}>Início</button><button type="button" onClick={()=>{setMenuOpen(false);setView("ledger")}} aria-current={view==="ledger"?"page":undefined}>Extrato</button><button type="button" onClick={()=>{setMenuOpen(false);setView("pots")}} aria-current={view==="pots"?"page":undefined}>Potes</button><button type="button" onClick={()=>{setMenuOpen(false);setView("bills")}} aria-current={view==="bills"?"page":undefined}>Contas</button><button type="button" onClick={()=>{setMenuOpen(false);setView("goals")}} aria-current={view==="goals"?"page":undefined}>Metas</button><button type="button" onClick={()=>{setMenuOpen(false);setView("profile")}} aria-current={view==="profile"?"page":undefined}>Meu perfil</button><button type="button" onClick={()=>{setMenuOpen(false);setView("production")}} aria-current={view==="production"?"page":undefined}>Capturas</button><button type="button" onClick={()=>{setMenuOpen(false);setView("settings")}} aria-current={view==="settings"?"page":undefined}>Configurações</button><button type="button" onClick={()=>{void onLogout()}}>Sair</button></div>
    </details>
   </div>
  </div></div></div>
      <div className="main-shell">
        <header className="topbar">
          <div className="mobile-brand"><FinanceBrand /></div>
          <span className="breadcrumb">
            IMP-Finance <span>/</span> {labels[view]}
          </span>
          <div className="top-actions">
            <button type="button" className="icon-button imp-search-trigger" onClick={()=>{setMenuOpen(false);setGlobalOpen(true)}} aria-label="Busca global" title="Buscar no IMP-Finance (Ctrl/⌘ K)"><Search size={18}/><span>Buscar</span><kbd>{/Mac|iPhone|iPad/.test(window.navigator.platform) ? "⌘" : "Ctrl"} K</kbd></button>
            <button className="icon-button planning-bell" aria-label={`Avisos de contas (${plan.alerts.length})`}
              onClick={() => { setNotice(""); setLocalError(""); setMenuOpen(false); setBillDialog("alerts"); }}>
              <Bell size={18}/>{!!plan.alerts.length && <i aria-hidden="true"/>}
            </button>
            {demo && (
              <span className="badge warning">
                Demonstração · dados fictícios
              </span>
            )}
            <button
              className="icon-button"
              aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
              onClick={() => setHidden(!hidden)}
            >
              {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              className="icon-button"
              aria-label="Alternar tema"
              onClick={toggleTheme}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className={`account-chip ${view === "profile" ? "active" : ""}`}
              onClick={() => setView("profile")}
              aria-label="Abrir meu perfil financeiro"
            >
              <span className="avatar">
                <Crown size={16} strokeWidth={1.4} />
              </span>
              <span>{actorName(actor)}</span>
            </button>
          </div>
        </header>
        <span role="status" className="imp-sync-mobile" data-ok={!saving && (status==="Salvo" || status==="Demonstração local")}>{saving ? "Sincronizando…" : status === "Demonstração local" ? "Demonstração local" : status === "Salvo" ? "Sincronizado" : status}{!demo && lastSync && <span> · {new Date(lastSync).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</span>}</span>
        <main className="content view-transition" key={view} data-view={view}>
          <div className={`page-heading${view === "home" ? " home-v52-heading imp-home-heading" : view === "ledger" ? " ledger-v52-heading imp-ledger-heading" : ""}`}>
            <div>
              <div className="finance-v53-page-title">
                {(view === "bills" || view === "goals" || view === "profile") && (
                  <span className="finance-v53-page-icon" aria-hidden="true">
                    <PotSymbol symbol={view === "bills" ? "debts" : view === "goals" ? "goal" : "pig"} />
                  </span>
                )}
                <h1>{labels[view]}</h1>
              </div>
              <p className={view === "home" ? "imp-home-subtitle" : view === "ledger" ? "imp-ledger-subtitle" : undefined}>
                {view === "home"
                  ? new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(asOf))
                  : view === "pots"
                    ? "Distribuição de aportes e saldos por categoria."
                    : view === "bills"
                      ? "Vencimentos, pagamentos e recorrências."
                      : view === "goals"
                        ? "Progresso e contribuições por objetivo."
                        : view === "ledger"
                          ? "Acompanhe suas movimentações."
                          : view === "profile"
                            ? "Evolução do patrimônio e saúde financeira."
                            : view === "production"
                              ? "Atividades, tempo e ganhos."
                              : "Perfil, aparência e regras de distribuição."}
              </p>
            </div>
            {view !== "profile" && view !== "production" && (
              <div className="heading-actions">
                <button
                  className="secondary"
                  disabled={saving || !f.configured}
                  onClick={() => open({ type: "entry", kind: "expense" })}
                >
                  <Plus size={17} /> Registrar gasto
                </button>
                <button
                  className="primary"
                  disabled={saving || !f.configured}
                  onClick={() => open({ type: "entry", kind: "income", incomeMode: "distributed" })}
                >
                  <Plus size={17} /> Registrar aporte
                </button>
              </div>
            )}
          </div>
          {!f.configured && (
            <div className="setup-banner">
              <div>
                <h2>Comece pelas suas prioridades.</h2>
                <p>
                  Configure os potes e registre o primeiro aporte uma única vez.
                </p>
              </div>
              <button
                className="primary"
                onClick={() => open({ type: "setup" })}
              >
                Configurar planejamento <ChevronRight size={17} />
              </button>
            </div>
          )}
          {(error || localError) && (
            <div className="notice danger" role="alert">
              {localError || error}
              {error && !demo && <button className="text-button" type="button" disabled={saving} onClick={retry}>Tentar sincronizar</button>}
            </div>
          )}
          {!demo && !saving && status !== "Salvo" && !error && <div className="notice" role="status"><span>{status}. Os dados exibidos podem estar desatualizados.</span> <button className="text-button" type="button" onClick={retry}>Tentar sincronizar</button></div>}
          {f.migrationNotes.length > 0 && (
            <details className="notice">
              <summary>
                Dados anteriores preservados · conferir migração
              </summary>
              {f.migrationNotes.map((n, i) => (
                <p key={i}>{n}</p>
              ))}
              <button
                className="text-button"
                onClick={() =>
                  change(
                    (s) => ({ ...s, migrationNotes: [] }),
                    "Conferência registrada",
                  )
                }
              >
                Conferi estas informações
              </button>
            </details>
          )}
          {view === "home" && (
            <div className="home-v52">
              <section className="im-stage im-finance" aria-label="Visão geral">
              <div className="im-scene">
                <BalanceWallet hidden={hidden} balance={b.free} income={homeIncome} expense={homeExpense} cash={cash} month={ledgerMonthTitle(thisMonth)}/>
                <div className="im-lead">
                  <div className="im-date">Saldo em conta</div>
                  <h1 className="im-cash" style={{"--money-chars":Math.max(11,cash(b.free).length)} as React.CSSProperties}><AnimatedMoney cents={b.free} hidden={hidden} tag="strong"/></h1>
                  <p>Disponível para gastar</p>
                  <div className="im-cta">
                    <button disabled={saving||!f.configured} onClick={()=>open({type:"entry",kind:"expense"})}>Registrar gasto<i/></button>
                    <button disabled={saving||!f.configured} onClick={()=>open({type:"entry",kind:"income",incomeMode:"distributed"})}>Registrar aporte</button>
                  </div>
                </div>
                <button className="im-aside" onClick={()=>setView("bills")}>
                  <span>Contas a pagar</span>
                  <AnimatedMoney cents={pending.reduce((sum,e)=>sum+e.cents,0)} hidden={hidden} tag="strong" />
                  <small>{pending.length} {pending.length===1?"pendente":"pendentes"}{firstAlert?" · "+dueLabel(firstAlert.date,asOf):""}</small>
                </button>
              </div>
              <HomeLayoutEditor draft={homeDraft} onBegin={startHomeLayout} onChange={setHomeDraft} onRestore={()=>setHomeDraft(defaultHomeLayout())} onDone={finishHomeLayout} onCancel={()=>{setHomeDraft(null);setLayoutNotice("")}} notice={layoutNotice}/>
              <section className="home-pots" aria-labelledby="pots-heading" data-editing={!!homeDraft}>
                <div className="pots-heading">
                  <h2 id="pots-heading">Meus potes</h2>
                  <div style={{display:"flex",gap:12}}>
                  <button type="button" onClick={()=>{setView("settings");requestAnimationFrame(()=>document.getElementById("appearance-title")?.scrollIntoView({block:"center"}))}}>Temas</button>
                  <button type="button" onClick={() => setView("pots")}>Ver todos <ArrowUpRight size={16}/></button></div>
                </div>
                <div className="pot-shortcuts">
                  {displayedHomePots.map(p => {
                    const amount=b.buckets[p.id]||0;
                    const target=p.reserve ? f.goals.find(g=>g.pot===p.id)?.target : amount+spentOnPot(p);
                    const pct=target && target>0 ? Math.round(Math.min(100,Math.max(0,amount/target*100))) : null;
                    const tone=potTone(!!p.reserve,pct);
                    const label=pct===null ? (p.reserve?"Reserva":"Sem saldo") : pct+"%";
                    return <div key={p.id} className="home-pot-tile" data-reorder-group="pots" data-reorder-id={p.id}><button type="button" className="pot-shortcut"
                      disabled={!!homeDraft} onClick={() => setPotDetail(p.id)}
                      aria-label={[p.name,label,p.reserve?"reserva protegida":"disponível",cash(amount)].join(", ")}
                      style={{"--pot-ink":tone} as CSSProperties}>
                      <span className="pot-stamp" aria-hidden="true">
                        <svg className="shortcut-ring" viewBox="0 0 120 120" fill="none" strokeWidth="5">
                          <circle cx="60" cy="60" r="56" stroke="var(--rule)"/>
                          <circle cx="60" cy="60" r="56" stroke={tone} pathLength="100"
                            strokeDasharray={String(pct??0)+" 100"} strokeLinecap="round" transform="rotate(-90 60 60)"/>
                        </svg>
                        <PotSymbol symbol={potSymbol(p)}/>
                        <strong>{label}</strong>
                      </span>
                      <span className="pot-caption"><span>{p.name}</span>
                        <AnimatedMoney cents={amount} hidden={hidden} tag="b"/>
                        <small>{target && target>0 ? "de "+cash(target) : p.reserve ? "Protegido" : "Sem movimentação"}</small>
                      </span>
                    </button>{homeDraft&&<ReorderControls group="pots" id={p.id} label={p.name} items={homePotIds} onMove={moveHomePot}/>}</div>;
                  })}
                  <button type="button" className="pot-shortcut pot-create" disabled={saving||!!homeDraft}
                    onClick={() => open({type:"pot"})}>
                    <span className="pot-stamp"><Plus size={19}/></span>
                    Novo pote
                  </button>
                </div>
              </section>
            </section>
            {plan.margin < 0 && pending.length > 0 && (
                <div className="notice danger">
                  Atenção: o saldo fora das reservas pode não cobrir todas as contas.
                  Revise os compromissos antes de gastar.
                </div>
              )}

              {b.buckets.free < 0 && (
                <div className="notice danger">
                  O saldo sem distribuição está em {cash(b.buckets.free)}.
                  Revise transferências e pagamentos anteriores.
                </div>
              )}
              <section className="home-v52-payments" aria-label="Próximos pagamentos">
                <div className="home-v52-section-heading">
                  <div>
                    <h2>Próximos pagamentos</h2>
                    <span className="home-v52-bill-count">{pending.length} {pending.length === 1 ? "conta pendente" : "contas pendentes"}</span>
                  </div>
                  <button type="button" className="text-button" onClick={() => setView("bills")}>Ver contas <ChevronRight size={16} /></button>
                </div>
                <div className="home-v52-payment-list">
                  {pending.slice(0, 3).map((e) => (
                    <div className="home-v52-payment" key={e.id} data-reminder={reminderId === e.id}>
                      <span className="home-v52-payment-date"><b>{e.date.slice(8)}</b><small>{e.date.slice(5, 7)}</small></span>
                      <span className="home-v52-payment-copy">
                        <strong>{e.description}</strong>
                        <small className={e.date < today() ? "overdue" : ""}>
                          {reminderId === e.id ? dueLabel(e.date, asOf) : e.date < today() ? "Vencida" : e.date === today() ? "Vence hoje" : displayDate(e.date)}
                        </small>
                      </span>
                      <span className="home-v52-payment-value">{cash(e.cents)}</span>
                      {reminderId === e.id ? (
                        <aside className="bill-reminder" aria-label="Lembrete de vencimento">
                          <span className="sr-only" role="status">{e.description} · {dueLabel(e.date, asOf)} · {cash(e.cents)}</span>
                          <button type="button" className="text-button" disabled={saving} onClick={() => pay(e)}>Ver conta</button>
                          <button type="button" className="icon-button" aria-label="Dispensar lembrete" onClick={() => setNotice("")}><X size={16}/></button>
                        </aside>
                      ) : <button type="button" className="home-v52-pay-action" disabled={saving}
                        aria-label={`Marcar ${e.description} como pago`} title="Marcar como pago"
                        onClick={() => pay(e)}><Check size={17}/></button>}
                    </div>
                  ))}
                  {!pending.length && (
                    <div className="home-v52-payment-empty">
                      <Check size={18} /> Nenhuma conta pendente no momento.
                    </div>
                  )}
                </div>
              </section>
              {visibleLayout.order.filter(id=>!visibleLayout.hidden.includes(id)).map(id=><Fragment key={id}>
                {id==="calendar"&&<div className="home-calendar-module" data-home-module="calendar"><BillCalendar f={f} asOf={asOf} cash={cash} onChoose={pay}
                  disabled={saving||!f.configured}
                  projectionAvailable={demo||status==="Salvo"}
                  onView={e=>{resetLedgerFilters();setMonth(e.date.slice(0,7));setSearch(e.description);setLedgerTerm(e.description);setExpandedEntryId(e.id);setFocusEntry(e.id);setView("ledger");}}
                  onAdd={(date,kind)=>open({type:"entry",kind,presetDate:date,incomeMode:kind==="income"?"distributed":undefined})}/></div>}
                {id==="summary"&&(
              <section className="home-month-summary" aria-label="Resumo do mês e patrimônio" data-home-module="summary"><h2>Resumo do mês</h2><div className="im-stats">
                <button onClick={()=>setView("ledger")}><AnimatedMoney cents={homeIncome} hidden={hidden} tag="b"/><span>Entradas do mês</span></button>
                <button onClick={()=>setView("ledger")}><AnimatedMoney cents={homeExpense} hidden={hidden} tag="b"/><span>Saídas do mês</span></button>
                {(["nosso_patrimonio","patrimonio_manuela"] as const).map(id=>
                 <button key={id} data-patrimony={id} onClick={()=>setPatrimonyDetail(id)}><AnimatedMoney cents={Math.max(0,b.buckets[id]||0)} hidden={hidden} tag="b"/><span className="im-patrimony"><span aria-hidden="true"><PotSymbol symbol={id === "patrimonio_manuela" ? "baby" : "pig"} /></span>{id==="nosso_patrimonio"?"Patrimônio familiar":"Patrimônio Manuela"}</span></button>)}
              </div></section>
                )}
              {id==="surplus" && unallocated > 0 && !surplusDismissed && (
                <details className="surplus-card imp-surplus" data-home-module="surplus">
                  <summary><span>Saldo sem distribuição</span><strong>{cash(unallocated)}</strong><ChevronRight size={16}/></summary>
                  <div className="surplus-copy">
                    <span className="surplus-icon">
                      <Sparkles size={18} />
                    </span>
                    <div>
                      <small>SALDO NÃO ALOCADO</small>
                      <AnimatedMoney
                        cents={unallocated}
                        hidden={hidden}
                        tag="strong"
                      />
                      <p>
                        Esse valor ainda não tem destino. Você decide se quer
                        guardar, usar em uma meta ou manter livre.
                      </p>
                    </div>
                  </div>
                  <div className="surplus-actions">
                    <button
                      className="secondary"
                      onClick={() =>
                        open({
                          type: "entry",
                          kind: "transfer",
                          presetPot: "free",
                          presetDest: "nosso_patrimonio",
                        })
                      }
                    >
                      Nosso patrimônio
                    </button>
                    <button
                      className="secondary"
                      onClick={() =>
                        open({
                          type: "entry",
                          kind: "transfer",
                          presetPot: "free",
                          presetDest: "patrimonio_manuela",
                        })
                      }
                    >
                      Patrimônio Manuela
                    </button>
                    {f.goals[0] && (
                      <button
                        className="secondary"
                        onClick={() =>
                          open({
                            type: "entry",
                            kind: "transfer",
                            presetPot: "free",
                            presetDest: f.goals[0].pot,
                          })
                        }
                      >
                        Aportar em meta
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={distributeUnallocatedAcrossPots}
                    >
                      Distribuir nos potes
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setSurplusDismissed(true)}
                    >
                      Manter como saldo livre
                    </button>
                  </div>
                </details>
              )}
                {id==="evolution"&&(
              <button type="button" className="home-v52-profile-link" data-home-module="evolution" onClick={() => setView("profile")}>
                <span className="home-v52-profile-icon"><Crown size={19} strokeWidth={1.7} /></span>
                <span><strong>Evolução da família</strong><small>Acompanhar conquistas e progresso no Perfil</small></span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
                )}
              </Fragment>)}
            </div>
          )}
          {view === "ledger" && (
            <div className="ledger-v52">
              <div className="ledger-v52-toolbar imp-ledger-tools">
                <div className="imp-ledger-search-row">
                <label className="search">
                  <Search size={17} />
                  <input
                    aria-label="Buscar movimentação" placeholder="Buscar movimentação"
                    onKeyDown={e=>{if(e.key==="Enter")setLedgerTerm(search)}}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <button type="button" className="imp-filter-toggle secondary" aria-expanded={ledgerFiltersOpen} aria-controls="imp-ledger-filter-fields" onClick={()=>setLedgerFiltersOpen(v=>!v)}><SlidersHorizontal size={17}/> Filtros{activeFilterCount>0 && <b>{activeFilterCount}</b>}</button>
                </div>
                <div id="imp-ledger-filter-fields" className="imp-ledger-filter-fields" hidden={!ledgerFiltersOpen}>
                <label className="imp-filter-field"><span>Período</span><input
                  aria-label="Mês do extrato"
                  type="month"
                  value={month}
                  disabled={allMonths}
                  onChange={(e) => {if(e.target.value)setMonth(e.target.value)}}
                /></label>
                <label className="imp-filter-field"><span>Tipo</span><select
                  aria-label="Tipo de movimentação"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Todos os tipos</option>
                  <option value="income">Aportes</option>
                  <option value="expense">Gastos</option>
                  <option value="transfer">Transferências</option>
                  <option value="pending">Pendentes</option>
                </select></label>
                <label className="imp-filter-field"><span>Pote</span><select
                  aria-label="Pote do extrato"
                  value={potFilter}
                  onChange={(e) => setPotFilter(e.target.value)}
                >
                  <option value="all">Todos os potes</option>
                  <option value="free">Sem distribuição</option>
                  <option value={MARKETPLACE_ID}>Reserva empresarial (histórico)</option>
                  {f.pots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select></label>
                <label className="imp-filter-field"><span>Perfil</span><select
                  aria-label="Quem fez a movimentação"
                  value={actorFilter}
                  onChange={(e) => setActorFilter(e.target.value)}
                >
                  <option value="all">Todos os perfis</option>
                  <option value="voce">Rhuan</option>
                  <option value="esposa">Anne</option>
                  <option value="sistema">Sistema</option>
                </select></label>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={showDeleted}
                    onChange={(e) => setShowDeleted(e.target.checked)}
                  />{" "}
                  Excluídos
                </label>
                <label className="imp-filter-field"><span>Status</span><select aria-label="Status da movimentação" value={entryStatus} onChange={e=>setEntryStatus(e.target.value)}><option value="all">Todos os status</option><option value="paid">Confirmadas</option><option value="pending">Pendentes</option></select></label>
                <label className="checkbox"><input type="checkbox" checked={allMonths} onChange={e=>setAllMonths(e.target.checked)}/>Todos os meses</label>
                <label className="imp-filter-field"><span>Ordenar</span><select aria-label="Ordenar movimentações" value={ledgerSort} onChange={e=>setLedgerSort(e.target.value as "recent"|"old")}><option value="recent">Mais recentes</option><option value="old">Mais antigas</option></select></label>
                <div className="imp-filter-footer"><button type="button" className="text-button" onClick={resetLedgerFilters}>Limpar filtros</button><button type="button" className="primary" onClick={()=>setLedgerFiltersOpen(false)}>Ver resultados</button></div>
                </div>
                {activeFilters.length>0 && <div className="imp-active-filters" aria-label="Filtros ativos">{activeFilters.map((item,i)=><button type="button" key={i} className="secondary" onClick={item.clear} aria-label={"Remover filtro "+item.label}>{item.label}<X size={12}/></button>)}</div>}
              </div>
              <section className="panel ledger-v52-panel">
                {selectionMode && <div className="imp-selection-controls"><label className="checkbox"><input type="checkbox" checked={filtered.length>0 && selectedEntries.length===filtered.length} onChange={e=>setSelectedIds(e.target.checked?filtered.map(r=>r.id):[])}/> Marcar todos os resultados</label><span role="status">{selectedEntries.length} selecionados de {filtered.length} filtrados</span><button disabled={!selectedEntries.length} className="secondary" onClick={()=>exportFile("extrato-selecao.csv",csvForEntries(selectedEntries,potName),"text/csv;charset=utf-8")}>Exportar seleção</button><button disabled={saving||!selectedEntries.length||selectedEntries.some(e=>!canArchive(e,f.closedMonths))} className="secondary danger-action" onClick={archiveSelection}>Excluir seleção</button></div>}
                <header className="section-heading ledger-v52-panel-header imp-ledger-header">
                  <div>
                    <h2>{allMonths ? "Todo o histórico" : ledgerMonthTitle(month)}</h2>
                    <p>{filtered.length} {filtered.length === 1 ? "movimentação" : "movimentações"} · {allMonths ? "Todos os períodos" : f.closedMonths.includes(month) ? "Mês fechado" : "Mês aberto"}</p>
                    <p className="imp-ledger-totals">Entradas confirmadas: {cash(ledgerTotals.income)} · Saídas confirmadas: {cash(ledgerTotals.expense)}</p>
                  </div>
                  <div className="imp-ledger-actions"><button className="text-button" type="button" title="Selecionar movimentações" onClick={()=>{setSelectionMode(m=>!m);setSelectedIds([])}}><ListChecks size={16}/>{selectionMode?"Cancelar seleção":"Selecionar itens"}</button>
                  <button
                    className="text-button"
                    title="Exportar CSV"
                    onClick={() =>
                      exportFile(
                        `extrato-${month}.csv`,
                        "Data;Tipo;Descrição;Valor;Status;Pote;Criado por;Última alteração por\n" +
                          filtered
                            .map((e) =>
                              [
                                e.date,
                                kindNames[e.kind],
                                e.description,
                                money(e.cents),
                                e.status === "paid" ? "Pago" : "Pendente",
                                potName(e.pot),
                                actorName(e.createdBy),
                                actorName(e.updatedBy),
                              ]
                                .map(
                                  (v) =>
                                    '"' +
                                    String(v)
                                      .replace(/"/g, '""')
                                      .replace(/^[=+@-]/, "'") +
                                    '"',
                                )
                                .join(";"),
                            )
                            .join("\n"),
                        "text/csv;charset=utf-8",
                      )
                    }
                  >
                    <Download size={15}/> Exportar CSV
                  </button></div>
                </header>
                {ledgerDays.map(
                  ([date, entries]) => (
                    <section className="ledger-v52-day" key={date} aria-label={`Movimentações de ${ledgerDayTitle(date)}`}>
                      <div className="ledger-v52-day-heading"><span className="ledger-v52-day-dot"/><h3>{ledgerDayTitle(date)}</h3><span className="ledger-v52-day-rule"/></div>
                      {entries.map(ledgerRow)}
                    </section>
                  ),
                )}
                {ledgerPagination.pages>1 && <nav className="imp-pagination" aria-label="Paginação do extrato"><button type="button" className="secondary" disabled={ledgerPagination.page===1} onClick={()=>setLedgerPage(ledgerPagination.page-1)}>Anterior</button><span>Página {ledgerPagination.page} de {ledgerPagination.pages}</span><button type="button" className="secondary" disabled={ledgerPagination.page===ledgerPagination.pages} onClick={()=>setLedgerPage(ledgerPagination.page+1)}>Próxima</button></nav>}
                {!filtered.length && (
                  <div className="empty-state">
                    <List size={25}/><strong>{f.entries.some(e=>!e.deleted)?"Nenhuma movimentação para estes filtros.":"Nenhuma movimentação registrada ainda."}</strong><p>{f.entries.some(e=>!e.deleted)?"Escolha outro período ou limpe os filtros.":"Registre a primeira movimentação para começar."}</p>{f.entries.some(e=>!e.deleted)?<button className="secondary" onClick={resetLedgerFilters}>Limpar filtros</button>:<button className="secondary" onClick={()=>open({type:"entry",kind:"expense"})}>Nova movimentação</button>}
                  </div>
                )}
              </section>
              <details className="imp-ledger-help"><summary>Como o extrato funciona</summary><p>Transferências entre potes não são novas entradas de dinheiro. Ao editar um aporte, a distribuição original é preservada; novos percentuais valem apenas para novos aportes.</p></details>
            </div>
          )}
          {view === "pots" && (
            <>
              <div className="toolbar">
                <button
                  className="primary"
                  onClick={() => open({ type: "pot" })}
                >
                  <Plus size={17} /> Novo pote
                </button>
                <button
                  className="secondary"
                  onClick={() => open({ type: "entry", kind: "transfer" })}
                >
                  <ArrowRightLeft size={17} /> Aportar do saldo livre
                </button>
                <span className="muted">
                  {pots
                    .filter(
                      (p) =>
                        p.mode === "percent" &&
                        potAllocationBase(p) === "gross",
                    )
                    .reduce((s, p) => s + p.value, 0)}
                  % patrimônios ·{" "}
                  {pots
                    .filter(
                      (p) =>
                        p.mode === "percent" &&
                        potAllocationBase(p) === "remainder",
                    )
                    .reduce((s, p) => s + p.value, 0)}
                  % demais potes
                </span>
              </div>
              <section className="pot-grid">
                {pots.map((p) => (
                  <PotCard
                    key={p.id}
                    pot={p}
                    balance={b.buckets[p.id] || 0}
                    funded={b.funded[p.id] || 0}
                    spent={spentOnPot(p)}
                    cash={cash}
                    hidden={hidden}
                    goalTarget={f.goals.find((g) => g.pot === p.id)?.target}
                    onOpen={() => setPotDetail(p.id)}
                    onEdit={() => open({ type: "pot", existing: p })}
                  />
                ))}
              </section>
              <div className="notice">
                Valores fixos são atendidos primeiro, na ordem de prioridade. As
                porcentagens dividem o restante de cada aporte. Transferências
                internas mantêm o saldo em conta.
              </div>
              {f.pots.some((p) => !p.active) && (
                <section className="panel">
                  <h2>Potes arquivados</h2>
                  {f.pots
                    .filter((p) => !p.active)
                    .map((p) => (
                      <div className="simple-row" key={p.id}>
                        <span>
                          {p.name} · {cash(b.buckets[p.id] || 0)}
                        </span>
                        <button
                          className="text-button"
                          onClick={() => open({ type: "pot", existing: p })}
                        >
                          Editar e reativar
                        </button>
                      </div>
                    ))}
                </section>
              )}
            </>
          )}
          {view === "production" && <ProductionPanel initialCapture={captureTarget} state={f.production ?? initialProduction()} pots={productionPots(f)} canManage={actor === "esposa" && f.configured} hidden={hidden} commit={async (action)=>{await save(current=>applyProduction(current,action,actor),false,f.revision);}} />}
          {view === "bills" && (
            <>
              <div className="toolbar">
                <button
                  className="primary"
                  onClick={() => open({ type: "bill" })}
                >
                  <Plus size={17} /> Conta recorrente ou parcelada
                </button>
              </div>
              <section className="panel">
                <div className="simple-row"><div><strong>Saldo previsto após pagamentos</strong><small>Informativo · inclui reservas no saldo em conta; não bloqueia dinheiro.</small></div><AnimatedMoney cents={b.account-pending.reduce((sum,e)=>sum+e.cents,0)} hidden={hidden} tag="strong" /></div>
                <header className="section-heading">
                  <h2>Pagamentos pendentes</h2>
                  <span className="muted">
                    O saldo só diminui ao confirmar o pagamento
                  </span>
                </header>
                {pending.map(ledgerRow)}
                {!pending.length && (
                  <div className="empty-state">Tudo em dia por aqui.</div>
                )}
              </section>
              <section className="panel">
                <h2>Automatizações cadastradas</h2>
                {f.recurrences.map((r) => (
                  <div className="simple-row" key={r.id}>
                    <div>
                      <strong>{r.name}</strong>
                      <small>
                        {cash(r.cents)} ·{" "}
                        {r.count ? `${r.count} parcelas` : "Mensal"} · Desde{" "}
                        {displayDate(r.start)} ·{" "}
                        {r.active ? "Ativa" : "Pausada"}
                      </small>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="Editar conta"
                      onClick={() => open({ type: "bill", existing: r })}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                ))}
                {!f.recurrences.length && (
                  <div className="empty-state">
                    Cadastre uma conta. Os vencimentos serão gerados
                    automaticamente ao abrir o app.
                  </div>
                )}
              </section>
            </>
          )}
          {view === "goals" && (
            <>
              <div className="toolbar">
                <button
                  className="primary"
                  onClick={() => open({ type: "goal" })}
                >
                  <Plus size={17} /> Nova meta
                </button>
                <button
                  className="secondary"
                  onClick={() => open({ type: "entry", kind: "transfer" })}
                >
                  Contribuição extra
                </button>
              </div>
              <section className="goal-grid">
                {f.goals.map((g) => {
                  const accumulated = (b.buckets[g.pot] || 0) + g.opening;
                  const remaining = Math.max(0, g.target - accumulated);
                  const since = monthDate(today(), -3);
                  const contributions = f.entries
                    .filter(
                      (e) =>
                        !e.deleted &&
                        e.status === "paid" &&
                        e.date >= since &&
                        e.date <= today(),
                    )
                    .reduce(
                      (s, e) =>
                        s +
                        (e.kind === "income"
                          ? e.allocations[g.pot] || 0
                          : e.kind === "transfer" && e.destination === g.pot
                            ? e.cents
                            : 0),
                      0,
                    );
                  const average = contributions / 3;
                  const pct = Math.max(
                    0,
                    Math.min(100, (accumulated / g.target) * 100),
                  );
                  return (
                    <article className="goal-card" key={g.id}>
                      <header>
                        <span className="entry-icon transfer finance-v53-goal-icon">
                          <PotSymbol symbol="goal" />
                        </span>
                        <button
                          className="icon-button"
                          aria-label="Editar meta"
                          onClick={() => open({ type: "goal", existing: g })}
                        >
                          <Pencil size={16} />
                        </button>
                      </header>
                      <h2>{g.name}</h2>
                      <strong>{cash(accumulated)}</strong>
                      <p>
                        de {cash(g.target)} · {pct.toFixed(0)}%
                      </p>
                      <ol className="goal-journey" aria-label="Etapas da meta">
                        {[0, 25, 50, 75, 100].map((step) => (
                          <li
                            key={step}
                            className={pct >= step ? "reached" : ""}
                          >
                            <span>
                              {pct >= step ? <Check size={12} /> : ""}
                            </span>
                            <small>{step === 0 ? "Início" : `${step}%`}</small>
                          </li>
                        ))}
                      </ol>
                      <div className="goal-detail">
                        <span>Falta</span>
                        <b>{cash(remaining)}</b>
                      </div>
                      <div className="goal-detail">
                        <span>Prazo desejado</span>
                        <b>{displayDate(g.deadline)}</b>
                      </div>
                      <small>
                        {remaining === 0
                          ? "Meta alcançada. Edite seu pote para redistribuir os próximos aportes."
                          : average > 0
                            ? `Estimativa: ${Math.ceil(remaining / average)} meses, pela média de contribuições dos últimos 3 meses.`
                            : "Faça contribuições para obter uma previsão."}
                      </small>
                      {g.opening > 0 && (
                        <small>
                          Inclui {cash(g.opening)} de saldo anterior externo ao
                          saldo em conta.
                        </small>
                      )}
                      <button
                        className="secondary"
                        onClick={() =>
                          open({
                            type: "entry",
                            kind: "transfer",
                            existing: {
                              ...entry(
                                {
                                  kind: "transfer",
                                  cents: 1,
                                  date: today(),
                                  description: `Contribuição · ${g.name}`,
                                  pot: "free",
                                  destination: g.pot,
                                },
                                f.pots,
                              ),
                              id: "",
                            },
                          })
                        }
                      >
                        Contribuir
                      </button>
                    </article>
                  );
                })}
              </section>
              {!f.goals.length && (
                <div className="panel empty-state">
                  Qual é sua próxima conquista? Crie uma meta para começar.
                </div>
              )}
              <section className="panel">
                <header className="section-heading">
                  <div>
                    <h2>Patrimônio externo</h2>
                    <p>
                      Bens e investimentos informativos. Não alteram o saldo em
                      conta.
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => open({ type: "asset" })}
                  >
                    Adicionar bem
                  </button>
                </header>
                {f.assets.map((a) => (
                  <div className="simple-row" key={a.id}>
                    <span>{a.name}</span>
                    <b>{cash(a.cents)}</b>
                    <button
                      className="icon-button"
                      aria-label="Remover bem"
                      onClick={() => { if(window.confirm(`Remover “${a.name}” do patrimônio externo?`)) change((s) => ({ ...s, assets: s.assets.filter((x) => x.id !== a.id) })); }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                <div className="month-stat total">
                  <span>Total informado</span>
                  <b>{cash(f.assets.reduce((s, a) => s + a.cents, 0))}</b>
                </div>
              </section>
            </>
          )}
          {view === "profile" && (
            <FamilyProfile f={f} asOf={asOf} plan={plan} cash={cash} hidden={hidden} onChoose={pay} />
          )}
          {view === "settings" && (
            <>
              <section className="panel account-panel">
                <div>
                  <p className="eyebrow">PERFIL DESTA SESSÃO</p>
                  <h2>{actorName(actor)}</h2>
                  <p className="muted">
                    As movimentações desta sessão registram seu perfil.
                  </p>
                </div>
                <button className="secondary" onClick={onLogout}>
                  <LogOut size={17} /> Trocar perfil ou sair
                </button>
              </section>
              <section className="panel appearance-panel" aria-labelledby="appearance-title">
                <div className="appearance-heading"><div><p className="eyebrow">PERSONALIZAÇÃO</p><h2 id="appearance-title">Aparência</h2><p className="muted">Escolha seu tema. A preferência é salva para {actorName(actor)} neste dispositivo.</p></div>{dark ? <Moon size={22}/> : <Sun size={22}/>}</div>
                <div className="appearance-options" role="group" aria-label="Temas do aplicativo">
                  {appearances.map(t => <button key={t.id} type="button" className="appearance-option" aria-pressed={appearance === t.id} onClick={() => chooseAppearance(t.id)}>
                    <span className="appearance-preview" aria-hidden="true" style={{background:t.bg,color:t.accent,borderColor:t.accent}}><span className="appearance-preview-top"><Crown size={12}/><i/></span><span className="appearance-preview-card" style={{background:t.surface}}><i style={{background:t.accent}}/><i style={{background:t.accent,opacity:.45}}/></span><span className="appearance-preview-bottom" style={{background:t.surface}}><i/><i style={{background:t.accent}}/><i/></span></span>
                    <span className="appearance-description"><b>{t.name}</b><small>{t.description}</small></span><span className="appearance-check" aria-hidden="true">{appearance===t.id && <Check size={15}/>}</span>
                  </button>)}
                </div>
              </section>
              <section className="panel">
                <h2>Fechamento mensal</h2>
                <p className="muted">
                  Confira o mês antes de fechar. Potes que não acumulam devolvem
                  as sobras para o saldo sem distribuição. Meses fechados
                  bloqueiam alterações retroativas.
                </p>
                <div className="toolbar">
                  <input
                    type="month"
                    aria-label="Mês para fechamento"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                  {f.closedMonths.includes(month) ? (
                    <button
                      className="secondary"
                      onClick={() =>
                        change((s) => {
                          if (s.closedMonths.some((m) => m > month))
                            throw new Error(
                              "Reabra primeiro os meses posteriores a este.",
                            );
                          return {
                            ...s,
                            closedMonths: s.closedMonths.filter(
                              (m) => m !== month,
                            ),
                            entries: s.entries.filter(
                              (e) => e.source !== `close:${month}`,
                            ),
                          };
                        }, "Mês reaberto")
                      }
                    >
                      Reabrir mês
                    </button>
                  ) : (
                    <button
                      className="primary"
                      onClick={() =>
                        change(
                          (s) => closeMonth(s, month),
                          "Mês fechado e sobras redistribuídas",
                        )
                      }
                    >
                      Fechar mês
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => {
                      const rows = currentEntries.filter(
                        (e) => e.status === "paid",
                      );
                      exportFile(
                        `resumo-${month}.json`,
                        JSON.stringify(
                          {
                            month,
                            aportes:
                              rows
                                .filter((e) => e.kind === "income")
                                .reduce((s, e) => s + e.cents, 0) / 100,
                            gastos:
                              rows
                                .filter((e) => e.kind === "expense")
                                .reduce((s, e) => s + e.cents, 0) / 100,
                            saldo:
                              balances(
                                f,
                                new Date(
                                  Date.parse(
                                    monthDate(`${month}-01`, 1) + "T12:00:00Z",
                                  ) - 86400000,
                                )
                                  .toISOString()
                                  .slice(0, 10),
                              ).account / 100,
                            movimentacoes: rows,
                          },
                          null,
                          2,
                        ),
                      );
                    }}
                  >
                    Exportar resumo
                  </button>
                </div>
                <div className="month-stat">
                  <span>Aportes do mês</span>
                  <b>{cash(income)}</b>
                  <span>Gastos do mês</span>
                  <b>{cash(expense)}</b>
                </div>
              </section>
              <section className="panel">
                <header className="section-heading">
                  <div>
                    <h2>Regras de categoria</h2>
                    <p>
                      Sugestões aplicadas ao digitar a descrição de um gasto
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => open({ type: "rule" })}
                  >
                    Nova regra
                  </button>
                </header>
                {f.rules.map((r) => (
                  <div className="simple-row" key={r.id}>
                    <span>
                      Contém “{r.text}” → {potName(r.pot)}
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Excluir regra"
                      onClick={() => { if(window.confirm(`Excluir a regra “${r.text}”?`)) change((s) => ({ ...s, rules: s.rules.filter((x) => x.id !== r.id) })); }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {!f.rules.length && (
                  <p className="muted">
                    O histórico também sugere categorias de descrições iguais.
                  </p>
                )}
              </section>
              {b.marketplace !== 0 && (
                <section className="panel">
                  <h2>Reserva empresarial anterior</h2>
                  <p className="muted">Preservada para conferência. Não participa de novos aportes pessoais.</p>
                  <button className="secondary" onClick={() => open({ type: "marketplace" })}>
                    Consultar saldo e histórico · {cash(b.marketplace)}
                  </button>
                </section>
              )}
              <section className="panel">
                <h2>Backup e recuperação</h2>
                <p className="muted">
                  Exporte antes de importar. A recuperação substitui o
                  financeiro atual e preserva uma cópia local anterior.
                </p>
                <div className="toolbar">
                  <button
                    className="secondary"
                    onClick={() =>
                      exportFile(
                        `imperio-backup-${today()}.json`,
                        JSON.stringify(
                          {
                            exportedAt: new Date().toISOString(),
                            financeV2: f,
                          },
                          null,
                          2,
                        ),
                      )
                    }
                  >
                    <Download size={17} /> Exportar backup
                  </button>
                  <label className="secondary file-button">
                    Importar backup
                    <input
                      type="file"
                      accept=".json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          if (file.size > 900000)
                            throw new Error(
                              "O arquivo excede o limite seguro de importação.",
                            );
                          const raw = JSON.parse(await file.text());
                          if (!raw.financeV2 && !Array.isArray(raw.potesAtivos))
                            throw new Error(
                              "Este arquivo não é um backup financeiro do Império.",
                            );
                          const restored = migrate(raw);
                          validateFinance(restored);
                          if (
                            !window.confirm(
                              "Substituir os dados atuais por este backup? Uma cópia anterior será baixada antes da recuperação.",
                            )
                          )
                            return;
                          exportFile(
                            `imperio-antes-importacao-${today()}.json`,
                            JSON.stringify({ financeV2: f }, null, 2),
                          );
                          storage.setItem(
                            "imperio_before_restore",
                            JSON.stringify(f),
                          );
                          await change(
                            (s) => ({ ...restored, revision: s.revision }),
                            "Backup recuperado",
                          );
                        } catch (e) {
                          setLocalError((e as Error).message);
                        }
                      }}
                    />
                  </label>
                </div>
              </section>
              <section className="panel reset-panel">
                <div>
                  <h2>Recomeçar o planejamento</h2>
                  <p className="muted">
                    Volte à configuração inicial de potes e aporte. Uma cópia
                    anterior será guardada antes do reset.
                  </p>
                </div>
                <div className="toolbar">
                  <button
                    className="reset-button"
                    onClick={() => open({ type: "reset" })}
                  >
                    <RotateCcw size={17} /> Resetar e configurar do zero
                  </button>
                  <button
                    className="secondary"
                    onClick={async () => {
                      try {
                        const previous = await lastReset();
                        if (
                          !window.confirm(
                            "Recuperar o planejamento anterior ao último reset?",
                          )
                        )
                          return;
                        exportFile(
                          `imperio-antes-recuperacao-${today()}.json`,
                          JSON.stringify({ financeV2: f }, null, 2),
                        );
                        await change(
                          (s) => ({ ...previous, revision: s.revision }),
                          "Planejamento anterior recuperado",
                        );
                      } catch (e) {
                        setLocalError((e as Error).message);
                      }
                    }}
                  >
                    Recuperar último reset
                  </button>
                </div>
              </section>
              <section className="panel">
                <h2>Como seus valores são calculados</h2>
                <p className="muted">
                  Aporte aumenta o saldo em conta. Gasto pago diminui o saldo.
                  Reserva e transferência entre potes não retiram dinheiro da
                  conta. Reservas empresariais antigas continuam protegidas. Contas pendentes são informativas e não bloqueiam
                  o saldo. Aportes futuros aparecem no extrato, mas só
                  entram nos saldos na data informada.
                </p>
                <p className="muted">
                  Os percentuais ficam registrados em cada aporte. Valores fixos
                  são distribuídos por aporte, antes das porcentagens. As contas
                  recorrentes são geradas enquanto o app está aberto; não há
                  notificações externas nem débito automático.
                </p>
              </section>
            </>
          )}
        </main>
        <nav className="mobile-nav" aria-label="Navegação principal">
          {(["home", "ledger"] as View[]).map((v) => {
            const Icon = icons[v];
            return <button key={v} className={view === v ? "active" : ""} onClick={() => { setView(v); setMenuOpen(false); }} aria-current={view === v ? "page" : undefined}><Icon size={19}/><span>{v === "home" ? "Início" : labels[v]}</span></button>;
          })}
          <button type="button" className="nav-new-movement" aria-label="Nova movimentação" disabled={saving || !f.configured} onClick={() => open({type:"entry",kind:"expense"})}><span className="nav-new-circle"><Plus size={23}/></span><span>Adicionar</span></button>
          <button className={view === "bills" ? "active" : ""} onClick={() => {setView("bills");setMenuOpen(false);}} aria-current={view === "bills" ? "page" : undefined}><CalendarDays size={19}/><span>Contas</span></button>
          <button className={menuOpen || (["pots","goals","settings","profile","production"] as View[]).includes(view) ? "active" : ""} onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen} aria-controls="finance-more-menu" aria-label="Abrir menu"><MenuIcon size={19}/><span>Mais</span></button>
        </nav>
        {menuOpen && <div id="finance-more-menu" className="finance-v5-menu" role="menu" aria-label="Outras seções">{(["pots","profile","production","goals","settings"] as View[]).map(v=>{const Icon=icons[v];return <button role="menuitem" key={v} onClick={()=>{setView(v);setMenuOpen(false);}}><Icon size={19}/>{v === "settings" ? "Ajustes" : v === "profile" ? "Meu Perfil" : labels[v]}</button>})}</div>}
      </div>
      {globalOpen && <ModalShell title="Buscar no IMP-Finance" onClose={()=>setGlobalOpen(false)}>
        <div className="imp-global-search">
          <label className="search"><Search size={18}/><input data-initial-focus autoFocus aria-label="Pesquisar em todo o financeiro" placeholder="Movimentação, pote, meta ou seção…" value={globalQuery} onKeyDown={e=>{if(e.key==="Enter")setGlobalTerm(globalQuery)}} onChange={e=>setGlobalQuery(e.target.value)}/></label>
          {globalTerm.trim() ? searchResults.length ? <div className="imp-search-results">{searchResults.map(r=><button key={r.id} type="button" onClick={()=>{resetLedgerFilters();if(r.entry){setAllMonths(false);setMonth(r.entry.date.slice(0,7));setSearch(r.entry.description);setLedgerTerm(r.entry.description);setExpandedEntryId(r.entry.id);setFocusEntry(r.entry.id);}else if(r.detail==="Pote"){setPotDetail(r.id);}else if(r.detail==="Meta"){const goal=f.goals.find(g=>g.id===r.id);if(goal)open({type:"goal",existing:goal});}else if(r.detail==="Conta recorrente"){const bill=f.recurrences.find(b=>b.id===r.id);if(bill)open({type:"bill",existing:bill});}else if(r.detail.startsWith("Captura"))setCaptureTarget(r.id);setView(r.view);setGlobalOpen(false);setGlobalQuery("");setGlobalTerm("");}}><span><strong>{r.title}</strong><small>{r.detail}</small></span><ChevronRight size={16}/></button>)}</div>:<div className="empty-state">Nenhum resultado. Tente outro termo.</div>:<p className="muted">Pesquise em todo o histórico, mesmo em meses anteriores. Ctrl/⌘ + K no computador.</p>}
        </div></ModalShell>}
      {billDialog === "alerts" && (
        <ModalShell title="Avisos de contas" onClose={() => setBillDialog(null)}>
          <div className="planning-dialog planning-list">
            {plan.alerts.length ? plan.alerts.map(e => <button type="button" key={e.id} onClick={() => pay(e)}>
              <span><strong>{e.description}</strong><small>{dueLabel(e.date, asOf)}</small></span>
              <b>{cash(e.cents)}</b><ChevronRight size={16}/>
            </button>) : <p>Nenhuma conta vencida ou com vencimento nos próximos 7 dias.</p>}
          </div>
        </ModalShell>
      )}
      {billDialog && billDialog !== "alerts" && (
        <ModalShell title="Confirmar pagamento" onClose={() => setBillDialog(null)}>
          <div className="planning-dialog">
            <h3>{billDialog.description}</h3><strong className="bill-amount">{cash(billDialog.cents)}</strong>
            <p>Vencimento em {displayDate(billDialog.date)} · {dueLabel(billDialog.date, asOf)}</p>
            <p>O pagamento será registrado no extrato de {displayDate(asOf)}.</p>
            {(localError || error) && <p role="alert" className="notice danger">{localError || error}</p>}
            <button className="primary" disabled={saving} onClick={async () => {
              if (await change(s => recordBillPayment(s, billDialog, today()), "Pagamento registrado hoje")) setBillDialog(null);
            }}><Check size={17}/>Confirmar pagamento</button>
          </div>
        </ModalShell>
      )}
      {patrimonyDetail && (
        <ModalShell
          title={potName(patrimonyDetail)}
          onClose={() => setPatrimonyDetail(null)}
        >
          <div className="patrimony-details">
            <ShieldCheck size={30} />
            <small>Saldo protegido</small>
            <AnimatedMoney
              cents={Math.max(0, b.buckets[patrimonyDetail] || 0)}
              hidden={hidden}
              tag="strong"
            />
            <p>Esta reserva permanece separada dos potes de gastos.</p>
            <h3>Movimentações recentes</h3>
            {f.entries
              .filter(
                (e) =>
                  !e.deleted &&
                  ((e.allocations[patrimonyDetail] || 0) > 0 ||
                    e.destination === patrimonyDetail ||
                    e.pot === patrimonyDetail),
              )
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 5)
              .map((e) => (
                <div className="simple-row" key={e.id}>
                  <span>
                    {e.description}
                    <small>
                      {displayDate(e.date)} ·{" "}
                      {e.status === "pending" || e.date > today()
                        ? "Agendado"
                        : "Confirmado"}
                    </small>
                  </span>
                  <b>
                    {cash(
                      e.kind === "income"
                        ? e.allocations[patrimonyDetail]
                        : e.cents,
                    )}
                  </b>
                </div>
              ))}
            <button
              className="secondary"
              onClick={() => {
                setPotFilter(patrimonyDetail);
                setPatrimonyDetail(null);
                setView("ledger");
              }}
            >
              Consultar no extrato
            </button>
          </div>
        </ModalShell>
      )}
      {potDetail && (() => {
        const p = f.pots.find((item) => item.id === potDetail);
        if (!p) return null;
        const balance = b.buckets[p.id] || 0;
        const related = f.entries.filter(e => !e.deleted && (
          e.pot === p.id || e.destination === p.id || (e.allocations[p.id] || 0) > 0
        )).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
        return (
          <ModalShell title={p.name} onClose={() => setPotDetail(null)}>
            <section className="pot-detail-v5">
              <div className="pot-detail-v5-head">
                <PotSymbol symbol={potSymbol(p)} />
                <div>
                  <span>Saldo {p.reserve ? "protegido" : "disponível"}</span>
                  <AnimatedMoney cents={Math.max(0, balance)} hidden={hidden} tag="strong" />
                  <small>{p.mode === "percent" ? `${p.value}% da distribuição` : `${cash(Math.round(p.value * 100))} por aporte`}</small>
                </div>
              </div>
              <div className="pot-detail-v5-stats">
                <div><small>Total aportado</small><strong>{cash(b.funded[p.id] || 0)}</strong></div>
                <div><small>Gastos registrados</small><strong>{cash(b.spent[p.id] || 0)}</strong></div>
              </div>
              <div className="pot-detail-v5-actions">
                <button type="button" className="primary" onClick={() => {
                  setPotDetail(null);
                  open({type:"entry",kind:"transfer",presetPot:"free",presetDest:p.id});
                }}><Plus size={16}/> Aportar</button>
                {!p.reserve && <button type="button" className="secondary" onClick={() => {
                  setPotDetail(null);
                  open({type:"entry",kind:"expense",presetPot:p.id});
                }}><ArrowUpRight size={16}/> Registrar gasto</button>}
                <button type="button" className="secondary" onClick={() => {
                  setPotDetail(null);
                  open({type:"pot",existing:p});
                }}><Pencil size={16}/> Editar</button>
              </div>
              {p.reserve && <div className="protected-label"><ShieldCheck size={15}/> Reserva protegida contra gastos comuns.</div>}
              <h3>Últimas movimentações</h3>
              {related.length ? related.map(ledgerRow) : <p className="muted">Nenhuma movimentação neste pote.</p>}
            </section>
          </ModalShell>
        );
      })()}
      {(toast || undo) && (
        <div
          className={`toast movement-confirmation ${confirmation?.market ? "market-confirmation" : ""}`}
          key={toast + f.revision}
          role="status"
        >
          <Check size={17} />
          <div>
            <strong>{toast || "Lançamento excluído"}</strong>
            {toast === "Aporte realizado" && <small className="contribution-celebration">Seu Império está crescendo.</small>}
            {toast && confirmation && (
              <>
                <p>
                  {cash(confirmation.value)} · {confirmation.label}
                </p>
                <small>
                  {confirmation.scheduled ? "Saldo atual" : "Saldo atualizado"}:{" "}
                  {cash(confirmation.balance)}
                </small>
                {confirmation.xpGained > 0 && (
                  <p className="xp-earned"><Crown size={14} /> +{confirmation.xpGained} XP de evolução</p>
                )}
                {confirmation.medals.map((name) => (
                  <p className="medal-unlock" key={name}>
                    <Crown size={14} /> Conquista: {name}
                  </p>
                ))}
              </>
            )}
          </div>
          {undo && <button onClick={() => restore(undo)}>Desfazer</button>}
          <button
            aria-label="Fechar aviso"
            onClick={() => {
              setToast("");
              setUndo(null);
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {modal?.type === "reset" ? (
        <ResetDialog
          saving={saving}
          count={f.entries.filter((e) => !e.deleted).length}
          close={() => {if(!saving)setModal(null)}}
          error={localError}
          confirm={async () => {
            if (modalRevision.current !== f.revision) {setLocalError("Os dados mudaram. Feche e reabra a confirmação de reset antes de continuar.");return;}
            exportFile(
              `imperio-antes-reset-${today()}.json`,
              JSON.stringify(
                { financeV2: f, exportedAt: new Date().toISOString() },
                null,
                2,
              ),
            );
            const ok = await change(
              resetFinance,
              "Planejamento reiniciado. A cópia anterior está disponível em Ajustes.",
              true,
            );
            if (ok) {
              setModal(null);
              setView("home");
              setUndo(null);
            }
          }}
        />
      ) : modal?.type === "marketplace" ? (
        <MarketplaceDialog
          f={f}
          saving={saving}
          cash={cash}
          close={() => setModal(null)}
          commit={async (fn, keepOpen = false) => {
            const ok = await change(fn);
            if (ok && !keepOpen) setModal(null);
            return ok;
          }}
        />
      ) : (
        modal && (
          <FinanceModal
            modal={modal}
            draftKey={modal.type==="entry" && modal.existing?.id ? movementDraftKey+":"+modal.existing.id : movementDraftKey}
            onChangeEntryKind={(kind, incomeMode) => setModal({type:"entry",kind, ...(incomeMode ? {incomeMode} : {}), ...(kind === "transfer" ? {presetPot:"free"} : {})})}
            f={f}
            saving={saving}
            commitError={localError}
            retrySync={!demo && status!=="Salvo" ? retry : undefined}
            cash={cash}
            close={() => {if(!saving)setModal(null)}}
            commit={async (fn, keepOpen = false) => {
              if(modal.type==="setup" && modalRevision.current!==f.revision) throw new Error("O planejamento mudou. Confira a versão atual antes de continuar a configuração.");
              const checkCurrent=(s:Finance)=>{
                if(modal.type==="entry"&&modal.existing)assertUnchanged(modal.existing,s.entries.find(e=>e.id===modal.existing?.id));
                if(modal.type==="pot"&&modal.existing)assertUnchanged(modal.existing,s.pots.find(e=>e.id===modal.existing?.id));
                if(modal.type==="bill"&&modal.existing)assertUnchanged(modal.existing,s.recurrences.find(e=>e.id===modal.existing?.id));
                if(modal.type==="goal"&&modal.existing)assertUnchanged(modal.existing,s.goals.find(e=>e.id===modal.existing?.id));
              };
              // Check conflicts before committing and inside the guarded transaction.
              checkCurrent(f);
              const ok = await change(s=>{checkCurrent(s);return fn(s);});
              if (ok && !keepOpen) {
                if (modal.type === "entry") {
                  try { sessionStorage.removeItem(modal.existing?.id ? movementDraftKey+":"+modal.existing.id : movementDraftKey); } catch {}
                }
                setModal(null);
              }
              return ok;
            }}
          />
        )
      )}
    </div>
  );
}
function potTone(reserve:boolean, percent:number|null){
  if(reserve)return "var(--green)";
  if(percent===null)return "var(--muted)";
  return percent>50?"var(--ring-ok)":percent>=20?"var(--ring-warn)":"var(--ring-low)";
}
function PotCard({
  pot: p,
  balance,
  funded: _funded,
  spent,
  cash: _cash,
  hidden,
  goalTarget,
  onOpen,
  onEdit,
}: {
  pot: Pot;
  balance: number;
  funded: number;
  spent: number;
  cash: (v: number) => string;
  hidden: boolean;
  goalTarget?: number;
  onOpen: () => void;
  onEdit: () => void;
}) {
  // A porcentagem reflete somente valores reais. Reservas sem meta não
  // recebem um progresso fictício; despesas usam a proporção disponível.
  const budget = balance + spent;
  const used = budget > 0 ? Math.min(100, Math.max(0, (spent / budget) * 100)) : 0;
  const remaining = budget > 0 ? Math.max(0, Math.min(1, balance / budget)) : 0;
  const goalProgress =
    goalTarget && goalTarget > 0
      ? Math.max(0, Math.min(1, balance / goalTarget))
      : null;
  const ringProgress = p.reserve ? (goalProgress ?? 0) : remaining;
  const circumference = 2 * Math.PI * 56;
  const noBalance = !p.reserve && balance <= 0;
  const badgeText = p.reserve
    ? "Protegido"
    : noBalance && spent > 0
      ? "Limite atingido"
      : noBalance
        ? "Sem saldo"
        : `${Math.round(remaining * 100)}% livre`;
  const footerText = p.reserve
    ? goalProgress !== null
      ? `${Math.round(goalProgress * 100)}% da meta`
      : "Reserva protegida"
    : budget > 0
      ? `${Math.round(used)}% utilizado`
      : "Sem movimentações";
  const status = p.reserve ? "protected" : noBalance ? "empty" : "available";

  return (
    <article
      className={`pot-card pot-card-refined pot-card-${status}`}
      style={{ "--pot-accent": p.color } as CSSProperties}
    >
      <button
        type="button"
        className="icon-button pot-edit-button"
        aria-label={`Editar ${p.name}`}
        title={`Editar ${p.name}`}
        onClick={onEdit}
      >
        <Pencil size={14} />
      </button>
      <button
        type="button"
        className="pot-art"
        onClick={onOpen}
        aria-label={`Abrir detalhes do pote ${p.name}. ${badgeText}.`}
      >
        <svg className="pot-ring pot-ring-continuous" viewBox="0 0 120 120" aria-hidden="true">
          <circle className="pot-ring-track" cx="60" cy="60" r="56" />
          <circle
            className="pot-ring-fill"
            cx="60"
            cy="60"
            r="56"
            style={{ stroke: potTone(!!p.reserve,budget>0?Math.round(remaining*100):null) }}
            strokeDasharray={`${ringProgress * circumference} ${circumference}`}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <PotSymbol symbol={potSymbol(p)} />
      </button>
      <span className={`pot-percentage pot-status-${status}`}>
        {badgeText}
      </span>
      <h3 title={p.name}>{p.name}</h3>
      <AnimatedMoney cents={balance} hidden={hidden} tag="strong" />
      <small>{p.reserve ? "Valor reservado" : "Disponível no pote"}</small>
      <footer aria-label={footerText}>
        <span className="pot-footer-label">{footerText}</span>
      </footer>
    </article>
  );
}
function MarketplaceDialog({
  f,
  saving,
  cash,
  close,
  commit,
}: {
  f: Finance;
  saving: boolean;
  cash: (v: number) => string;
  close: () => void;
  commit: (fn: (s: Finance) => Finance, keepOpen?: boolean) => Promise<boolean>;
}) {
  type Action = "income" | "expense" | "planning";
  const [action, setAction] = useState<Action>("income");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today());
  const [distribution, setDistribution] = useState<"automatic" | "single">(
    "automatic",
  );
  const [destination, setDestination] = useState("nosso_patrimonio");
  const [percent, setPercent] = useState(f.marketplace.percent);
  const [active, setActive] = useState(f.marketplace.active);
  const [formError, setFormError] = useState("");
  const current = balances(f);
  const maxPercent = 100;
  const marketEntries = f.entries
    .filter(
      (e) =>
        !e.deleted &&
        ((e.allocations?.[MARKETPLACE_ID] || 0) > 0 ||
          e.pot === MARKETPLACE_ID ||
          e.destination === MARKETPLACE_ID),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.recordedAt.localeCompare(a.recordedAt),
    )
    .slice(0, 10);

  const marketEffect = (e: Entry) => {
    if (e.kind === "income") return e.allocations?.[MARKETPLACE_ID] || 0;
    if (e.kind === "expense" && e.pot === MARKETPLACE_ID) return -e.cents;
    if (e.kind === "transfer") {
      if (e.pot === MARKETPLACE_ID) return -e.cents;
      if (e.destination === MARKETPLACE_ID) return e.cents;
    }
    return 0;
  };

  async function savePercentage() {
    setFormError("");
    try {
      const nextMarketplace = {
        ...f.marketplace,
        percent,
        active,
      };
      validateMarketplace(nextMarketplace, f.pots);
      await commit(
        (s) => ({ ...s, marketplace: { ...s.marketplace, percent, active } }),
        true,
      );
    } catch (e) {
      setFormError((e as Error).message);
    }
  }

  async function submitMovement(ev: FormEvent) {
    ev.preventDefault();
    setFormError("");
    try {
      const amount = parseMoney(value);
      if (!description.trim()) throw new Error("Informe uma descrição.");
      if (f.closedMonths.some((m) => date.slice(0, 7) <= m))
        throw new Error("Reabra o mês antes de registrar esta movimentação.");
      const atDate = balances(f, date).marketplace;
      if (action !== "income" && atDate < amount)
        throw new Error(
          `O Mercado Livre tem apenas ${cash(Math.max(0, atDate))} disponível nesta data.`,
        );

      let additions: Entry[] = [];
      if (action === "income") {
        const policy = [
          {
            ...marketplacePolicyPot(f.marketplace),
            value: 100,
            active: true,
          },
        ];
        const movement = entry(
          {
            id: uid(),
            kind: "income",
            description: description.trim(),
            cents: amount,
            date,
            policy,
            source: "marketplace:income",
          },
          policy,
        );
        movement.allocations = { [MARKETPLACE_ID]: amount };
        additions = [movement];
      }

      if (action === "expense") {
        additions = [
          entry(
            {
              id: uid(),
              kind: "expense",
              description: description.trim(),
              cents: amount,
              date,
              pot: MARKETPLACE_ID,
              source: "marketplace:expense",
            },
            f.pots,
          ),
        ];
      }

      if (action === "planning") {
        const groupId = uid();
        if (distribution === "automatic") {
          const parts = allocateContribution(
            amount,
            f.pots,
            0,
          );
          additions = Object.entries(parts).flatMap(([dest, cents]) => {
            if (cents <= 0) return [];
            const targetName =
              dest === "free"
                ? "Saldo livre"
                : f.pots.find((p) => p.id === dest)?.name || "Planejamento";
            return [
              entry(
                {
                  id: uid(),
                  kind: "transfer",
                  description: `${description.trim()} · ${targetName}`,
                  cents,
                  date,
                  pot: MARKETPLACE_ID,
                  destination: dest,
                  source: `marketplace:planning:${groupId}`,
                },
                f.pots,
              ),
            ];
          });
        } else {
          if (
            destination !== "free" &&
            !f.pots.some((p) => p.id === destination)
          )
            throw new Error("Escolha um destino válido.");
          additions = [
            entry(
              {
                id: uid(),
                kind: "transfer",
                description: description.trim(),
                cents: amount,
                date,
                pot: MARKETPLACE_ID,
                destination,
                source: `marketplace:planning:${groupId}`,
              },
              f.pots,
            ),
          ];
        }
      }

      const ok = await commit(
        (s) => ({ ...s, entries: [...s.entries, ...additions] }),
        true,
      );
      if (ok) {
        setDescription("");
        setValue("");
      }
    } catch (e) {
      setFormError((e as Error).message);
    }
  }

  return (
    <ModalShell title="Mercado Livre" onClose={close}>
      <div className="marketplace-dialog">
        {formError && (
          <div className="notice danger" role="alert">
            {formError}
          </div>
        )}
        <section className="marketplace-hero">
          <span className="marketplace-icon marketplace-icon-large">
            <PotSymbol symbol="market" />
          </span>
          <div>
            <small>RESERVA EMPRESARIAL</small>
            <strong>{cash(current.marketplace)}</strong>
            <p>
              Entradas e gastos do Mercado Livre ficam separados do dinheiro da
              família.
            </p>
          </div>
        </section>

        <section className="marketplace-config">
          <div className="section-heading">
            <div>
              <h3>Percentual automático</h3>
              <p>
                É calculado sobre o saldo que restou depois dos patrimônios. Não entra no limite de 100% dos potes.
              </p>
            </div>
          </div>
          <PercentageControl
            label="Mercado Livre percentual"
            value={percent}
            maxAllowed={maxPercent}
            step={1}
            color={f.marketplace.color}
            onChange={setPercent}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />{" "}
            Separar Mercado Livre nos próximos aportes
          </label>
          <button
            type="button"
            className="secondary"
            disabled={saving}
            onClick={savePercentage}
          >
            Salvar percentual
          </button>
        </section>

        <section className="marketplace-actions">
          <div
            className="marketplace-action-tabs"
            role="tablist"
            aria-label="Movimentação Mercado Livre"
          >
            <button
              type="button"
              className={action === "income" ? "active" : ""}
              onClick={() => setAction("income")}
            >
              Entrada
            </button>
            <button
              type="button"
              className={action === "expense" ? "active" : ""}
              onClick={() => setAction("expense")}
            >
              Gasto
            </button>
            <button
              type="button"
              className={action === "planning" ? "active" : ""}
              onClick={() => setAction("planning")}
            >
              Levar ao planejamento
            </button>
          </div>
          <form className="marketplace-movement-form" onSubmit={submitMovement}>
            <Field label="Descrição">
              <input
                required
                maxLength={120}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  action === "income"
                    ? "Ex.: Vendas da semana"
                    : action === "expense"
                      ? "Ex.: Reposição de estoque"
                      : "Ex.: Retirada para planejamento familiar"
                }
              />
            </Field>
            <div className="marketplace-form-grid">
              <Field label="Valor (R$)">
                <input
                  required
                  inputMode="decimal"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="0,00"
                />
              </Field>
              <Field label="Data">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
            </div>
            {action === "planning" && (
              <>
                <Field label="Como distribuir">
                  <select
                    value={distribution}
                    onChange={(e) =>
                      setDistribution(e.target.value as "automatic" | "single")
                    }
                  >
                    <option value="automatic">
                      Distribuir conforme meu planejamento
                    </option>
                    <option value="single">Escolher um destino</option>
                  </select>
                </Field>
                {distribution === "automatic" ? (
                  <div className="notice marketplace-plan-note">
                    Patrimônios, contas e potes recebem o valor pelas regras
                    atuais. O percentual do Mercado Livre não é aplicado
                    novamente nesta transferência.
                  </div>
                ) : (
                  <Field label="Destino">
                    <select
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                    >
                      <option value="free">Saldo livre / contas</option>
                      {f.pots
                        .filter((p) => p.active)
                        .map((p) => (
                          <option value={p.id} key={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                )}
              </>
            )}
            <button className="primary" type="submit" disabled={saving}>
              {saving
                ? "Salvando…"
                : action === "income"
                  ? "Registrar entrada"
                  : action === "expense"
                    ? "Registrar gasto"
                    : "Transferir para o planejamento"}
            </button>
          </form>
        </section>

        <section className="marketplace-history">
          <header className="section-heading">
            <div>
              <h3>Movimentações do Mercado Livre</h3>
              <p>Últimos lançamentos que alteraram esta reserva</p>
            </div>
          </header>
          {marketEntries.map((e) => {
            const effect = marketEffect(e);
            return (
              <div className="marketplace-history-row" key={e.id}>
                <span>
                  <strong>{e.description}</strong>
                  <small>
                    {displayDate(e.date)} · {actorName(e.createdBy)}
                  </small>
                </span>
                <b className={effect >= 0 ? "positive" : ""}>
                  {effect >= 0 ? "+" : "−"}
                  {cash(Math.abs(effect)).replace(/^R\$\s*/, "R$ ")}
                </b>
              </div>
            );
          })}
          {!marketEntries.length && (
            <div className="empty-state">
              Nenhuma movimentação do Mercado Livre ainda.
            </div>
          )}
        </section>
        <footer className="modal-footer marketplace-footer">
          <button type="button" className="secondary" onClick={close}>
            Fechar
          </button>
        </footer>
      </div>
    </ModalShell>
  );
}

function FinanceModal({
  modal,
  draftKey,
  commitError,
  retrySync,
  onChangeEntryKind,
  f,
  saving,
  cash,
  close,
  commit,
}: {
  modal: Exclude<Modal, null | { type: "reset" } | { type: "marketplace" }>;
  draftKey: string;
  commitError: string;
  retrySync?: ()=>void;
  onChangeEntryKind: (kind: Entry["kind"], incomeMode?: "direct" | "distributed") => void;
  f: Finance;
  saving: boolean;
  cash: (v: number) => string;
  close: () => void;
  commit: (fn: (s: Finance) => Finance, keepOpen?: boolean) => Promise<boolean>;
}) {
  const old = modal.type === "entry" ? modal.existing : null;
  const p = modal.type === "pot" ? modal.existing : null;
  const r = modal.type === "bill" ? modal.existing : null;
  const g = modal.type === "goal" ? modal.existing : null;
  const defaultExpensePot =
    f.pots.find(
      (x) => x.active && !x.reserve && potAllocationBase(x) === "remainder",
    )?.id || "free";
  // A navegação entre abas não desmonta o formulário: descrição, valor e data permanecem.
  const [movementMode, setMovementMode] = useState<
    "direct" | "expense" | "distributed" | "transfer"
  >(
    modal.type === "entry"
      ? modal.kind === "income"
        ? (modal.incomeMode || old?.incomeMode ||
            (old?.source.startsWith("marketplace:") ? "direct" : "distributed"))
        : modal.kind
      : "expense",
  );
  const [description, setDescription] = useState(
    old?.description || p?.name || r?.name || g?.name || "",
  );
  const [value, setValue] = useState(
    old
      ? decimal(old.cents)
      : r
        ? decimal(r.cents)
        : g
          ? decimal(g.target)
          : p
            ? String(p.value)
            : "",
  );
  const [date, setDate] = useState(
    old?.date || r?.start || g?.deadline || (modal.type==="entry"?modal.presetDate:undefined) || today(),
  );
  const [pot, setPot] = useState(
      old?.pot ||
        r?.pot ||
        g?.pot ||
        (modal.type === "entry" ? modal.presetPot : undefined) ||
        (modal.type === "entry" && modal.kind === "expense"
          ? defaultExpensePot
          : "free"),
    ),
    [dest, setDest] = useState(
      old?.destination ||
        (modal.type === "entry" ? modal.presetDest : undefined) ||
        "",
    );
  // A última entrada direta salva o destino em destination; dados históricos continuam compatíveis.
  const [directDest, setDirectDest] = useState<string>(
    old?.incomeMode === "direct" || old?.source.startsWith("marketplace:")
      ? old.destination || Object.keys(old.allocations).find((key) => old.allocations[key] > 0) || "free"
      : "free",
  );
  const [mode, setMode] = useState<"percent" | "fixed">(p?.mode || "percent"),
    [reserve, setReserve] = useState(p?.reserve || false),
    [rollover, setRollover] = useState(p?.rollover ?? true),
    [priority, setPriority] = useState(p?.priority ?? f.pots.length),
    [active, setActive] = useState(p?.active ?? r?.active ?? true);
  const [count, setCount] = useState(r?.count || 0),
    [goalPct, setGoalPct] = useState(
      g ? f.pots.find((p) => p.id === g.pot)?.value || 0 : 0,
    ),
    [opening, setOpening] = useState(g ? decimal(g.opening) : "0");
  const [symbol, setSymbol] = useState(p ? potSymbol(p) : "wallet");
  const [ruleText, setRuleText] = useState(""),
    [formError, setFormError] = useState(""),
    [suggestion, setSuggestion] = useState("");
  const draftEligible = modal.type === "entry";
  const [draftOffer, setDraftOffer] = useState<null | {description:string;value:string;date:string;movementMode:"direct"|"expense"|"distributed"|"transfer";pot:string;directDest:string;dest?:string;operationId?:string}>(() => {
    if(!draftEligible) return null;
    try {
      const raw = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      if(raw && ["direct","expense","distributed","transfer"].includes(raw.movementMode) && [raw.description,raw.value,raw.date,raw.pot,raw.directDest].every(v=>typeof v==="string")) return raw;
    } catch {}
    return null;
  });
  const operationId=useRef<string>(uid());
  const hasDraftChanges = useRef(false);
  const [draftError,setDraftError]=useState(false);
  useEffect(() => {
    if(!draftEligible || !hasDraftChanges.current || (!description.trim() && !value.trim())) return;
    try { sessionStorage.setItem(draftKey,JSON.stringify({description,value,date,movementMode,pot,directDest,dest,operationId:operationId.current}));setDraftError(false); } catch {setDraftError(true);}
  },[draftKey,draftEligible,description,value,date,movementMode,pot,directDest,dest]);
  const [valueIssue,setValueIssue] = useState("");
  const [setupPots, setSetupPots] = useState<Pot[]>(
    structuredClone(f.pots).map((p) => ({
      ...p,
      mode: "percent" as const,
      value: Math.max(0, Math.min(100, Math.round(p.value))),
      allocationBase: potAllocationBase(p),
    })),
  );
  const [setupStep, setSetupStep] = useState(0);
  const [setupSelected, setSetupSelected] = useState(0);
  const [setupBills, setSetupBills] = useState<Recurrence[]>([]);
  const [setupBillName, setSetupBillName] = useState("");
  const [setupBillValue, setSetupBillValue] = useState("");
  const [setupBillMonths, setSetupBillMonths] = useState(0);
  const [setupBillStart, setSetupBillStart] = useState(today());
  useEffect(() => {
    if (modal.type !== "setup" || setupStep !== 3) return;
    const timer = window.setTimeout(close, 2200);
    return () => window.clearTimeout(timer);
  }, [modal.type, setupStep, close]);
  const existingPolicy =
    old?.id && old.policy.length ? old.policy : contributionPolicy(f, false);
  const setupMarketplaceConfig = {
    ...f.marketplace,
    percent: 0,
    active: false,
  };
  const setupTargets = setupPots;
  let preview: Record<string, number> = {};
  try {
    if (modal.type === "entry" && modal.kind === "income" && movementMode === "distributed") {
      preview = allocateContribution(
        parseMoney(value),
        existingPolicy,
        0,
      );
    }
    if (modal.type === "setup" && value.trim()) {
      const amount = parseMoney(value);
      preview = allocateContribution(amount, setupPots, 0);
    }
  } catch {}
  const title =
    modal.type === "entry"
      ? `${old?.id ? "Editar" : "Registrar"} ${modal.kind === "income" && movementMode === "distributed" ? "aporte" : modal.kind === "expense" ? "saída" : kindNames[modal.kind].toLowerCase()}`
      : modal.type === "pot"
        ? p
          ? "Editar pote"
          : "Novo pote"
        : modal.type === "bill"
          ? r
            ? "Editar automatização"
            : "Conta recorrente ou parcelada"
          : modal.type === "goal"
            ? g
              ? "Editar meta"
              : "Nova meta"
            : modal.type === "setup"
              ? setupStep === 0
                ? "Contas fixas e dívidas"
                : setupStep === 1
                  ? "Aporte inicial"
                  : setupStep === 2
                    ? "Monte seu plano financeiro"
                    : "Planejamento pronto"
              : modal.type === "asset"
                ? "Adicionar patrimônio externo"
                : "Nova regra de categoria";
  function suggest(text: string) {
    setDescription(text);
    if (modal.type !== "entry" || modal.kind !== "expense") return;
    const rule = f.rules.find((r) =>
      text.toLowerCase().includes(r.text.toLowerCase()),
    );
    const last = [...f.entries]
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .find(
        (e) =>
          !e.deleted &&
          e.kind === "expense" &&
          e.description.toLowerCase() === text.toLowerCase(),
      );
    const candidate = rule?.pot || last?.pot;
    if (candidate) {
      setPot(candidate);
      setSuggestion(
        "Categoria sugerida pelo seu histórico ou pelas suas regras. Você pode alterar.",
      );
    } else setSuggestion("");
  }
  function addSetupBill() {
    setFormError("");
    try {
      if (!setupBillName.trim()) throw new Error("Informe o nome da conta.");
      const cents = parseMoney(setupBillValue);
      if (
        !Number.isInteger(setupBillMonths) ||
        setupBillMonths < 0 ||
        setupBillMonths > 1200
      )
        throw new Error("Informe de 0 a 1.200 meses.");
      const bill: Recurrence = {
        id: uid(),
        name: setupBillName.trim(),
        cents,
        pot: "free",
        start: setupBillStart,
        count: setupBillMonths,
        active: true,
      };
      setSetupBills((items) => [...items, bill]);
      setSetupBillName("");
      setSetupBillValue("");
      setSetupBillMonths(0);
    } catch (e) {
      setFormError((e as Error).message);
    }
  }
  const formSubmitting = useRef(false);
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (saving || formSubmitting.current) return;
    formSubmitting.current = true;
    setFormError("");
    try {
      if (modal.type === "setup") {
        if (setupStep === 0) {
          setSetupStep(1);
          return;
        }
        if (setupStep === 1) {
          parseMoney(value);
          setSetupStep(2);
          return;
        }
        if (setupStep === 2) {
          validatePots(setupPots);
          validateMarketplace(setupMarketplaceConfig, setupPots);
          const amount = parseMoney(value);
          let next: Finance = {
            ...f,
            configured: false,
            pots: setupPots,
            marketplace: setupMarketplaceConfig,
            recurrences: [...f.recurrences, ...setupBills],
          };
          next = generateRecurring(next);
          const commitments = 0;
          const firstPolicy: Pot[] = structuredClone(setupPots);
          const first = entry(
            {
              id: uid(),
              kind: "income",
              description: "Aporte inicial",
              cents: amount,
              date,
            },
            firstPolicy,
          );
          first.policy = structuredClone(firstPolicy);
          first.allocations = allocateContribution(
            amount,
            firstPolicy,
            commitments,
          );
          next = {
            ...next,
            configured: true,
            entries: [...next.entries, first],
          };
          const ok = await commit(() => next, true);
          if (ok) setSetupStep(3);
          return;
        }
        return;
      }
      let amount=0;
      if (["entry","bill","goal","asset"].includes(modal.type)) {
        try { amount=parseMoney(value); }
        catch(e){setValueIssue((e as Error).message);document.querySelector<HTMLInputElement>(".modal-form .imp-amount-input")?.focus();throw e;}
      }
      if (modal.type === "entry") {
        if (old?.id && isProductionEntry(old)) throw new Error("Lançamento vinculado à Gestão de Capturas.");
        if (
          f.closedMonths.some((m) => date.slice(0, 7) <= m) ||
          (old?.id && f.closedMonths.some((m) => old.date.slice(0, 7) <= m))
        )
          throw new Error(
            "Reabra os meses fechados antes de alterar um lançamento deste período.",
          );
        if (modal.kind === "transfer" && (!dest || pot === dest))
          throw new Error("Escolha origem e destino diferentes.");
        if (modal.kind === "transfer" && !old?.id && pot !== "free")
          throw new Error("Aportes novos só podem sair do saldo livre. Não é permitido cruzar potes.");
        const candidate = entry(
          {
            ...(old?.id ? old : {}),
            id: old?.id || operationId.current,
            kind: modal.kind,
            cents: amount,
            date,
            description,
            pot,
            destination: modal.kind === "income" && movementMode === "direct" ? directDest : dest,
            ...(modal.kind === "income"
              ? {
                  incomeMode:
                    movementMode === "direct" ? "direct" : "distributed",
                }
              : {}),
            status: modal.kind === "expense" ? old?.status || "paid" : "paid",
            policy: modal.kind === "income" ? existingPolicy : [],
            source: old?.id ? old.source : "",
          },
          f.pots,
        );
        if (modal.kind === "income") {
          candidate.allocations = old?.id && old.cents === amount && (old.incomeMode || "distributed") === movementMode && (movementMode !== "direct" || old.destination === directDest) ? old.allocations : movementMode === "direct"
            ? directIncomeAllocations(amount, directDest, f)
            : allocateContribution(
                amount,
                existingPolicy,
                0,
              );
        }
        if(!old?.id && f.entries.some(e=>e.id===candidate.id))throw new Error("Esta movimentação já consta no extrato. Confira o lançamento antes de tentar novamente.");
        const duplicates = f.entries.some(
          (e) =>
            !e.deleted &&
            e.id !== candidate.id &&
            e.kind === candidate.kind &&
            e.cents === amount &&
            e.date === date &&
            e.description.toLowerCase() === description.trim().toLowerCase(),
        );
        if (
          duplicates &&
          !window.confirm(
            "Já existe uma movimentação com a mesma descrição, valor e data. Registrar mesmo assim?",
          )
        )
          return;

        if (modal.kind === "expense" && candidate.status === "paid") {
          const selectedPot = f.pots.find((x) => x.id === pot);
          if (!selectedPot || selectedPot.reserve || pot === "free")
            throw new Error("Escolha o pote correto para este gasto.");
          const available =
            balances(
              { ...f, entries: f.entries.filter((e) => e.id !== candidate.id) },
              date,
            ).buckets[pot] || 0;
          if (available < amount)
            throw new Error(
              `Este pote tem apenas ${cash(Math.max(0, available))} disponível. O gasto não pode usar saldo de outro pote.`,
            );
        }
        if (modal.kind === "transfer") {
          const transferBalances = balances(
            { ...f, entries: f.entries.filter((e) => e.id !== candidate.id) },
            date,
          );
          const available =
            pot === "free"
              ? Math.max(0, transferBalances.buckets.free || 0)
              : transferBalances.buckets[pot] || 0;
          if (available < amount)
            throw new Error(
              pot === "free"
                ? `Há apenas ${cash(available)} de saldo realmente livre. Confira o saldo sem distribuição.`
                : "O saldo do pote de origem na data escolhida não cobre a transferência.",
            );
        }
        await commit((s) => ({
          ...s,
          entries: [
            ...s.entries.filter((e) => e.id !== candidate.id),
            candidate,
          ],
        }));
      }
      if (modal.type === "pot") {
        const number = Number(value.replace(",", "."));
        if (!Number.isFinite(number) || number < 0)
          throw new Error("Informe um valor válido.");
        const updated: Pot = {
          id: p?.id || operationId.current,
          name: description.trim(),
          value: number,
          mode: p && potAllocationBase(p) === "gross" ? "percent" : mode,
          reserve,
          rollover,
          priority,
          active,
          color: p?.color || "#8296bb",
          icon: symbol,
          allocationBase: p ? potAllocationBase(p) : "remainder",
        };
        if(!p?.id && f.pots.some(e=>e.id===updated.id))throw new Error("Este pote já foi cadastrado. Confira a lista antes de tentar novamente.");
        const next = [...f.pots.filter((x) => x.id !== updated.id), updated];
        validatePots(next);
        validateMarketplace(f.marketplace, next);
        await commit((s) => ({
          ...s,
          pots: [...s.pots.filter((x) => x.id !== updated.id), updated],
        }));
      }
      if (modal.type === "bill") {
        if (!description.trim()) throw new Error("Informe o nome da conta.");
        if (!Number.isInteger(count) || count < 0 || count > 1200)
          throw new Error("Informe de 0 a 1.200 parcelas.");
        if (f.closedMonths.some((m) => date.slice(0, 7) <= m))
          throw new Error(
            "A primeira parcela não pode estar em um mês fechado.",
          );
        const bill: Recurrence = {
          id: r?.id || operationId.current,
          name: description.trim(),
          cents: amount,
          pot: "free",
          start: date,
          count,
          active,
        };
        if(!r?.id && f.recurrences.some(e=>e.id===bill.id))throw new Error("Esta conta já foi cadastrada. Confira a lista antes de tentar novamente.");
        await commit((s) =>
          generateRecurring({
            ...s,
            recurrences: [
              ...s.recurrences.filter((x) => x.id !== bill.id),
              bill,
            ],
          }),
        );
      }
      if (modal.type === "goal") {
        if (!description.trim()) throw new Error("Informe o nome da meta.");
        const potId = g?.pot || `goal-${operationId.current}`;
        const updatedPot: Pot = {
          ...(f.pots.find((p) => p.id === potId) || {
            id: potId,
            mode: "percent" as const,
            rollover: true,
            priority: f.pots.length,
            color: "#8472a0",
            allocationBase: "remainder" as const,
          }),
          name: description.trim(),
          mode: "percent",
          value: goalPct,
          reserve: true,
          active: true,
        };
        const nextPots = [...f.pots.filter((p) => p.id !== potId), updatedPot];
        validatePots(nextPots);
        const openingCents =
          opening === "0" || opening === "0.00" || opening === "0,00"
            ? 0
            : parseMoney(opening);
        const goal: Goal = {
          id: g?.id || operationId.current,
          name: description.trim(),
          target: amount,
          pot: potId,
          deadline: date,
          opening: openingCents,
        };
        if(!g?.id && f.goals.some(e=>e.id===goal.id))throw new Error("Esta meta já foi cadastrada. Confira a lista antes de tentar novamente.");
        await commit((s) => ({
          ...s,
          pots: [...s.pots.filter((p) => p.id !== potId), updatedPot],
          goals: [...s.goals.filter((x) => x.id !== goal.id), goal],
        }));
      }
      if (modal.type === "rule") {
        if (!ruleText.trim() || pot === "free")
          throw new Error("Informe uma palavra e escolha um pote.");
        const rule = { id: operationId.current, text: ruleText.trim(), pot };
        if(f.rules.some(e=>e.id===rule.id))throw new Error("Esta regra já foi cadastrada.");
        await commit((s) => ({ ...s, rules: [...s.rules, rule] }));
      }
      if (modal.type === "asset") {
        if (!description.trim()) throw new Error("Informe o nome do bem.");
        const asset = { id: operationId.current, name: description.trim(), cents: amount };
        if(f.assets.some(e=>e.id===asset.id))throw new Error("Este patrimônio já foi cadastrado.");
        await commit((s) => ({ ...s, assets: [...s.assets, asset] }));
      }
    } catch (e) {
      setFormError((e as Error).message);
    } finally { formSubmitting.current = false; }
  }
  const destinationOptions = (
    <>
      <option value="free">Sem distribuição</option>
      {f.pots
        .filter((p) => p.active || p.id === dest)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
    </>
  );
  const transferSourceOptions = (
    <>
      <option value="free">Saldo sem distribuição</option>
      {f.pots
        .filter((p) => (p.active || p.id === pot) && !p.reserve)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
    </>
  );
  const ruleOptions = f.pots
    .filter(
      (p) => p.active && !p.reserve && potAllocationBase(p) === "remainder",
    )
    .map((p) => (
      <option key={p.id} value={p.id}>
        {p.name}
      </option>
    ));
  const dateBalances = balances(f,date).buckets;
  const expenseOptions = f.pots
    .filter(
      (p) => p.active && !p.reserve && potAllocationBase(p) === "remainder",
    )
    .map((p) => (
      <option key={p.id} value={p.id}>
        {p.name} · {cash(Math.max(0, dateBalances[p.id] || 0))}
      </option>
    ));
  const selectedSetupPot = setupTargets[setupSelected] || setupTargets[0];
  const setupMonthlyCommitment = setupBills
    .filter((r) => r.start.slice(0, 7) <= date.slice(0, 7))
    .reduce((sum, r) => sum + r.cents, 0);
  const setupGrossPct = setupTargets
    .filter(
      (p) =>
        p.active && p.mode === "percent" && potAllocationBase(p) === "gross",
    )
    .reduce((sum, p) => sum + p.value, 0);
  const setupRemainderPct = setupPots
    .filter(
      (p) =>
        p.active &&
        p.mode === "percent" &&
        potAllocationBase(p) === "remainder",
    )
    .reduce((sum, p) => sum + p.value, 0);
  return (
    <ModalShell title={modal.type === "entry" && !old ? "Nova movimentação" : title} onClose={close} entrySheet={modal.type === "entry"}>
      {modal.type === "entry" && !old && modal.kind !== "transfer" && (
        <div className="finance-v5-entry-tabs" role="group" aria-label="Tipo de movimentação">
          {([
            { key: "direct", kind: "income", label: "Entrada", symbol: "wallet" },
            { key: "expense", kind: "expense", label: "Saída", symbol: "basket" },
            { key: "distributed", kind: "income", label: "Aporte", symbol: "investment" },
          ] as const).map(({ key, kind, label, symbol }) => (
            <button key={key} type="button" className={movementMode === key ? "selected" : ""}
              aria-pressed={movementMode === key}
              onClick={() => {
                setMovementMode(key);
                if (key === "expense") setPot(defaultExpensePot);
                else setPot("free");
                setFormError("");
                onChangeEntryKind(kind, key === "expense" ? undefined : key);
              }}>
              <PotSymbol symbol={symbol} /><span>{label}</span>
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="modal-form" onChange={()=>{if(draftEligible){hasDraftChanges.current=true;setDraftOffer(null)}}}>
        {draftError && <p className="notice" role="status">O rascunho não pôde ser guardado nesta sessão. Mantenha o formulário aberto para preservar a edição.</p>}
        {draftEligible && draftOffer && <div className="imp-draft-banner"><span>Há um rascunho não lançado nesta sessão.</span><button type="button" className="secondary" onClick={()=>{const d=draftOffer;hasDraftChanges.current=true;if(typeof d.operationId==="string"&&d.operationId)operationId.current=d.operationId;setDescription(d.description);setValue(d.value);setDate(d.date);setPot(d.pot==="free"||f.pots.some(p=>p.id===d.pot&&p.active)?d.pot:defaultExpensePot);setDirectDest(f.pots.some(p=>p.id===d.directDest&&p.active)?d.directDest:"free");setMovementMode(d.movementMode);setDest(d.dest||"");if(!old)onChangeEntryKind(d.movementMode==="expense"?"expense":d.movementMode==="transfer"?"transfer":"income",d.movementMode==="direct"||d.movementMode==="distributed"?d.movementMode:undefined);setDraftOffer(null)}}>Recuperar</button><button type="button" className="text-button" onClick={()=>{try{sessionStorage.removeItem(draftKey)}catch{};setDraftOffer(null)}}>Descartar</button></div>}
        {(formError || commitError) && (
          <div className="notice danger" role="alert">
            {formError || commitError}
            {retrySync && <button className="text-button" type="button" onClick={retrySync} disabled={saving}>Tentar sincronizar</button>}
          </div>
        )}
        {modal.type === "setup" && (
          <div className="setup-wizard">
            <div className="setup-progress" aria-label="Etapas da configuração">
              {["Contas", "Aporte", "Potes", "Pronto"].map((label, i) => (
                <div key={label} className={i <= setupStep ? "active" : ""}>
                  <span>{i + 1}</span>
                  <small>{label}</small>
                </div>
              ))}
            </div>

            {setupStep === 0 && (
              <section className="setup-step">
                <div className="setup-intro">
                  <span className="setup-icon">
                    <CalendarDays size={21} />
                  </span>
                  <div>
                    <h3>Primeiro, o que já sai todo mês?</h3>
                    <p>
                      Cadastre contas fixas e dívidas. Elas serão separadas
                      antes da distribuição dos potes.
                    </p>
                  </div>
                </div>
                <div className="setup-bill-editor">
                  <Field label="Conta ou dívida">
                    <input
                      value={setupBillName}
                      onChange={(e) => setSetupBillName(e.target.value)}
                      placeholder="Ex.: Aluguel, luz, parcela do carro"
                    />
                  </Field>
                  <Field label="Valor mensal (R$)">
                    <input
                      inputMode="decimal"
                      value={setupBillValue}
                      onChange={(e) => setSetupBillValue(e.target.value)}
                      placeholder="0,00"
                    />
                  </Field>
                  <Field label="Por quantos meses?">
                    <input
                      type="number"
                      min="0"
                      max="1200"
                      value={setupBillMonths}
                      onChange={(e) =>
                        setSetupBillMonths(Number(e.target.value))
                      }
                    />
                  </Field>
                  <Field label="Primeiro vencimento">
                    <input
                      type="date"
                      value={setupBillStart}
                      onChange={(e) => setSetupBillStart(e.target.value)}
                    />
                  </Field>
                  <button
                    type="button"
                    className="secondary setup-add-bill"
                    onClick={addSetupBill}
                  >
                    <Plus size={16} /> Adicionar conta
                  </button>
                  <small className="muted">
                    Use 0 meses para uma conta recorrente sem prazo, como
                    aluguel, água ou internet.
                  </small>
                </div>
                <div className="setup-bill-list">
                  {setupBills.map((bill) => (
                    <div key={bill.id} className="setup-bill-row">
                      <span>
                        <strong>{bill.name}</strong>
                        <small>
                          {bill.count ? `${bill.count} meses` : "Recorrente"} ·
                          vence a partir de {displayDate(bill.start)}
                        </small>
                      </span>
                      <b>{cash(bill.cents)}</b>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remover ${bill.name}`}
                        onClick={() =>
                          setSetupBills((items) =>
                            items.filter((x) => x.id !== bill.id),
                          )
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {!setupBills.length && (
                    <p className="muted">
                      Nenhuma conta adicionada ainda. Você pode continuar se não
                      tiver compromissos fixos.
                    </p>
                  )}
                </div>
                <div className="setup-total-line">
                  <span>Total mensal cadastrado</span>
                  <strong>
                    {cash(setupBills.reduce((sum, x) => sum + x.cents, 0))}
                  </strong>
                </div>
              </section>
            )}

            {setupStep === 1 && (
              <section className="setup-step setup-contribution-step">
                <div className="setup-intro">
                  <span className="setup-icon">
                    <Wallet size={21} />
                  </span>
                  <div>
                    <h3>Agora informe o aporte inicial</h3>
                    <p>
                      É o valor bruto disponível hoje. O app separa patrimônios; as contas não bloqueiam o saldo.
                    </p>
                  </div>
                </div>
                <Field label="Aporte inicial (R$)">
                  <input
                    inputMode="decimal"
                    required
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="0,00"
                  />
                </Field>
                <Field label="Data do aporte">
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </Field>
                <div className="setup-math-card">
                  <span>
                    <small>Contas do período</small>
                    <b>{cash(setupMonthlyCommitment)}</b>
                  </span>
                  <span>
                    <small>Patrimônios</small>
                    <b>calculados sobre o bruto</b>
                  </span>
                  <p>
                    Na próxima etapa você distribui o saldo restante entre seus potes.
                  </p>
                </div>
              </section>
            )}

            {setupStep === 2 && selectedSetupPot && (
              <section className="setup-step setup-pots-stage">
                <div className="setup-intro">
                  <span className="setup-icon">
                    <Target size={21} />
                  </span>
                  <div>
                    <h3>Monte o seu plano financeiro</h3>
                    <p>
                      Use as setas para trocar de pote e arraste o marcador ao
                      redor do círculo. As porcentagens avançam de 1 em 1.
                    </p>
                  </div>
                </div>

                <div className="setup-plan-summary">
                  <div>
                    <small>Patrimônios · aporte bruto</small>
                    <strong>{setupGrossPct}%</strong>
                  </div>
                  <div>
                    <small>
                      Outros potes · depois dos patrimônios
                    </small>
                    <strong>{setupRemainderPct}%</strong>
                  </div>
                </div>

                <div
                  className="setup-orbit"
                  aria-label="Visão circular dos potes"
                >
                  <div className="setup-orbit-center">
                    <strong>100%</strong>
                    <small>limite por base</small>
                  </div>
                  {setupTargets.map((item, i) => {
                    const angle =
                      (-90 + (i * 360) / Math.max(1, setupTargets.length)) *
                      (Math.PI / 180);
                    const left = 50 + Math.cos(angle) * 39;
                    const top = 50 + Math.sin(angle) * 39;
                    return (
                      <button
                        type="button"
                        key={`orbit-${item.id}`}
                        className={`setup-orbit-pot ${i === setupSelected ? "selected" : ""}`}
                        style={
                          {
                            left: `${left}%`,
                            top: `${top}%`,
                            "--pot-color": item.color,
                          } as any
                        }
                        onClick={() => setSetupSelected(i)}
                        aria-label={`${item.name}: ${item.value}%`}
                      >
                        <PotSymbol symbol={potSymbol(item)} />
                        <span>
                          {item.id === "patrimonio_manuela"
                            ? "Manuela"
                            : item.name.replace("Desfrute ", "")}
                        </span>
                        <b>{item.value}%</b>
                      </button>
                    );
                  })}
                </div>

                <div className="setup-selected-pot">
                  <div className="setup-pot-identity">
                    <PotSymbol symbol={potSymbol(selectedSetupPot)} />
                    <span>
                      <small>
                        {potAllocationBase(selectedSetupPot) === "gross"
                          ? "Calculado sobre o aporte bruto"
                          : "Calculado depois dos patrimônios"}
                      </small>
                      <strong>
                        {selectedSetupPot.id === "patrimonio_manuela"
                          ? "Patrimônio Manuela"
                          : selectedSetupPot.name}
                      </strong>
                    </span>
                  </div>
                  <PercentageControl
                    label={`${selectedSetupPot.name} percentual`}
                    value={selectedSetupPot.value}
                    color={selectedSetupPot.color}
                    step={1}
                    amountLabel={
                      preview[selectedSetupPot.id] != null
                        ? cash(preview[selectedSetupPot.id])
                        : undefined
                    }
                    maxAllowed={
                      100 -
                      setupTargets
                        .filter(
                          (x, i) =>
                            i !== setupSelected &&
                            x.active &&
                            x.mode === "percent" &&
                            potAllocationBase(x) ===
                              potAllocationBase(selectedSetupPot),
                        )
                        .reduce((sum, x) => sum + x.value, 0)
                    }
                    onChange={(nextValue) => {
                      setSetupPots((items) =>
                        items.map((x) =>
                          x.id === selectedSetupPot.id
                            ? { ...x, value: nextValue }
                            : x,
                        ),
                      );
                    }}
                  />
                </div>

                <div className="setup-carousel-row">
                  <button
                    type="button"
                    className="icon-button carousel-arrow"
                    aria-label="Pote anterior"
                    onClick={() =>
                      setSetupSelected(
                        (setupSelected - 1 + setupTargets.length) %
                          setupTargets.length,
                      )
                    }
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div
                    className="setup-pot-carousel"
                    role="listbox"
                    aria-label="Escolher pote"
                  >
                    {setupTargets.map((item, i) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={i === setupSelected}
                        key={item.id}
                        className={i === setupSelected ? "selected" : ""}
                        onClick={() => setSetupSelected(i)}
                        onPointerDown={(e) => {
                          e.currentTarget.dataset.startY = String(e.clientY);
                        }}
                        onPointerUp={(e) => {
                          const startY = Number(
                            e.currentTarget.dataset.startY || e.clientY,
                          );
                          if (startY - e.clientY > 28) setSetupSelected(i);
                        }}
                      >
                        <PotSymbol symbol={potSymbol(item)} />
                        <span>
                          {item.id === "patrimonio_manuela"
                            ? "Manuela"
                            : item.name}
                        </span>
                        <b>{item.value}%</b>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="icon-button carousel-arrow"
                    aria-label="Próximo pote"
                    onClick={() =>
                      setSetupSelected(
                        (setupSelected + 1) % setupTargets.length,
                      )
                    }
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
                <small className="muted setup-swipe-hint">
                  Passe pelas opções e arraste um pote para cima para focar
                  nele.
                </small>

                {Object.keys(preview).length > 0 && (
                  <div className="allocation-preview setup-preview">
                    <strong>Como esse aporte será separado</strong>
                    {Object.entries(preview)
                      .filter(([, amount]) => amount > 0)
                      .map(([id, amount]) => (
                        <div key={id}>
                          <span>
                            {id === MARKETPLACE_ID
                              ? "Mercado Livre"
                              : setupTargets.find((x) => x.id === id)?.name ||
                                (id === "free"
                                  ? "Saldo não alocado"
                                  : "Sem distribuição")}
                          </span>
                          <b>{cash(amount)}</b>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {setupStep === 3 && (
              <section className="setup-ready" aria-live="polite">
                <div className="ready-check">
                  <Check size={34} />
                </div>
                <span className="eyebrow">PLANO CONFIGURADO</span>
                <h2>Seu planejamento está pronto.</h2>
                <p>
                  Patrimônios, contas e potes já foram
                  calculados. Você será levado ao dashboard.
                </p>
                <button type="button" className="primary" onClick={close}>
                  Ir para o Dashboard
                </button>
              </section>
            )}
          </div>
        )}
        {modal.type === "entry" && (
          <div className="v5-amount-group">
            <Field label="Valor (R$)">
              <input
                className="v5-amount-input imp-amount-input"
                inputMode="decimal"
                autoComplete="off"
                required
                value={value}
                onChange={(e) => {setValue(e.target.value);setValueIssue("")}}
                onBlur={()=>{if(value.trim()){try{parseMoney(value);setValueIssue("")}catch(e){setValueIssue((e as Error).message)}}}}
                aria-invalid={!!valueIssue} aria-describedby={valueIssue?"imp-value-error":undefined}
                placeholder="0,00"
              />
            </Field>
            {valueIssue && <small id="imp-value-error" role="alert" className="imp-field-error">{valueIssue}</small>}
            <small>{movementMode === "direct"
              ? "Dinheiro novo: você escolhe um destino. Não será dividido automaticamente."
              : movementMode === "distributed"
                ? "Dinheiro novo, como salário ou vendas: divisão automática entre patrimônios, contas e potes, conforme suas regras."
                : movementMode === "expense"
                  ? "O valor sai somente do pote selecionado, respeitando o saldo disponível."
                  : "Transferência interna entre saldos: não adiciona dinheiro à conta."}</small>
          </div>
        )}
        {modal.type === "entry" && modal.kind === "income" && movementMode === "direct" && (
          <div className="v53-destination">
            <Field label="Para qual pote vai esta entrada?">
              <select required value={directDest} onChange={(e) => setDirectDest(e.target.value)}>
                <option value="free">Saldo livre (sem distribuição)</option>
                {f.pots.filter((item) => item.active || item.id === directDest).map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
                {old?.id && (old.destination === MARKETPLACE_ID || (old.allocations[MARKETPLACE_ID] || 0) > 0) && (
                    <option value={MARKETPLACE_ID}>Reserva empresarial anterior</option>
                  )}
              </select>
            </Field>
            <p>100% do valor irá para o destino escolhido, sem aplicar os percentuais do aporte.</p>
          </div>
        )}
        {modal.type !== "setup" && modal.type !== "rule" && (
          <Field label={modal.type === "entry" ? "Descrição" : "Nome"}>
            <input
              required
              value={description}
              onChange={(e) => suggest(e.target.value)}
              maxLength={120}
              placeholder={
                modal.type === "entry"
                  ? movementMode === "direct" ? "Ex.: reembolso, venda avulsa" : movementMode === "distributed" ? "Ex.: salário, vendas da semana" : "Ex.: supermercado, combustível"
                  : "Um nome fácil de identificar"
              }
            />
          </Field>
        )}
        {modal.type === "rule" && (
          <Field label="Descrição contém">
            <input
              required
              value={ruleText}
              onChange={(e) => setRuleText(e.target.value)}
              placeholder="Ex.: Uber"
              maxLength={80}
            />
          </Field>
        )}
        {modal.type === "pot" && mode === "percent" ? (
          <PercentageControl
            label="Porcentagem do pote"
            value={Number(value.replace(",", ".")) || 0}
            maxAllowed={
              100 -
              f.pots
                .filter(
                  (x) =>
                    x.active &&
                    x.mode === "percent" &&
                    x.id !== p?.id &&
                    potAllocationBase(x) ===
                      (p ? potAllocationBase(p) : "remainder"),
                )
                .reduce((sum, x) => sum + x.value, 0)
            }
            step={1}
            onChange={(n) => setValue(String(n))}
          />
        ) : (
          modal.type !== "rule" &&
          modal.type !== "setup" &&
          modal.type !== "entry" && (
            <Field
              label={
                modal.type === "pot"
                  ? mode === "percent"
                    ? "Porcentagem do restante (%)"
                    : "Valor fixo por aporte (R$)"
                  : modal.type === "goal"
                    ? "Valor da meta (R$)"
                    : modal.type === "bill"
                      ? "Valor de cada parcela (R$)"
                      : "Valor (R$)"
              }
            >
              <input
                className="imp-amount-input" inputMode="decimal"
                required value={value}
                aria-invalid={!!valueIssue} aria-describedby={valueIssue?"imp-other-value-error":undefined}
                onChange={(e) => {setValue(e.target.value);setValueIssue("");}}
                placeholder="0,00"
              />
              {valueIssue && <small id="imp-other-value-error" role="alert" className="imp-field-error">{valueIssue}</small>}
            </Field>
          )
        )}
        {(modal.type === "entry" ||
          modal.type === "bill" ||
          modal.type === "goal") && (
          <Field
            label={
              modal.type === "bill"
                ? "Primeiro vencimento"
                : modal.type === "goal"
                  ? "Prazo desejado"
                  : "Data da movimentação"
            }
          >
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        )}
        {(modal.type === "rule" ||
          (modal.type === "entry" && modal.kind !== "income")) && (
          <Field
            label={
              modal.type === "entry" && modal.kind === "transfer"
                ? "Pote de origem"
                : modal.type === "entry" && modal.kind === "expense"
                  ? "De qual pote saiu?"
                  : "Pote"
            }
          >
            <select
              value={pot}
              onChange={(e) => {
                setPot(e.target.value);
                setSuggestion("");
              }}
            >
              {modal.type === "entry" && modal.kind === "expense"
                ? expenseOptions
                : modal.type === "entry" && modal.kind === "transfer"
                  ? (old?.id ? transferSourceOptions : <option value="free">Saldo livre</option>)
                  : ruleOptions}
            </select>
          </Field>
        )}
        {suggestion && <small className="muted">{suggestion}</small>}
        {modal.type === "entry" && modal.kind === "transfer" && (
          <>
            <Field label="Pote de destino">
              <select
                required
                value={dest}
                onChange={(e) => setDest(e.target.value)}
              >
                <option value="">Escolha o destino</option>
                {destinationOptions}
              </select>
            </Field>
            <p className="muted">
              Transferência interna: não altera o saldo em conta.
            </p>
          </>
        )}
        {modal.type === "entry" && old?.id && (
          <div className="notice">
            Registrado em{" "}
            {new Date(old.recordedAt).toLocaleString("pt-BR", {
              timeZone: "America/Sao_Paulo",
            })}
            .{" "}
            {modal.kind === "income"
              ? movementMode === "distributed" ? "Este aporte mantém a política original de distribuição." : "Entrada destinada a um único pote."
              : ""}
          </div>
        )}
        {modal.type === "pot" && (
          <>
            <Field label="Forma de distribuição">
              <select
                value={p && potAllocationBase(p) === "gross" ? "percent" : mode}
                disabled={!!p && potAllocationBase(p) === "gross"}
                onChange={(e) => setMode(e.target.value as "percent" | "fixed")}
              >
                <option value="percent">
                  {p && potAllocationBase(p) === "gross"
                    ? "Porcentagem do aporte bruto"
                    : "Porcentagem do restante"}
                </option>
                {(!p || potAllocationBase(p) === "remainder") && (
                  <option value="fixed">Valor fixo por aporte</option>
                )}
              </select>
            </Field>
            <div
              className="symbol-picker"
              role="group"
              aria-label="Símbolo do pote"
            >
              {symbols.map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  className={symbol === key ? "selected" : ""}
                  aria-label={`Símbolo ${label}`}
                  aria-pressed={symbol === key}
                  onClick={() => setSymbol(key)}
                >
                  <PotSymbol symbol={key} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <Field label="Prioridade dos valores fixos (menor vem primeiro)">
              <input
                type="number"
                min="0"
                max="999"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
              />
            </Field>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={reserve}
                onChange={(e) => setReserve(e.target.checked)}
              />{" "}
              Reserva protegida do valor livre para gastar
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={rollover}
                onChange={(e) => setRollover(e.target.checked)}
              />{" "}
              Acumular sobras entre meses
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />{" "}
              Participar dos novos aportes
            </label>
            <div className="notice">
              Novas configurações valem apenas para novos aportes. Desativar
              preserva o saldo e o histórico deste pote.
            </div>
            <div className="allocation-preview">
              <strong>Simulação de um aporte de R$ 1.000</strong>
              {(() => {
                try {
                  const next = [
                    ...f.pots.filter((x) => x.id !== p?.id),
                    {
                      id: p?.id || "preview",
                      name: description || "Novo pote",
                      value: Number(value.replace(",", ".")) || 0,
                      mode,
                      reserve,
                      rollover,
                      priority,
                      active,
                      color: "#13765e",
                      allocationBase: p ? potAllocationBase(p) : "remainder",
                    },
                  ];
                  const parts = allocateContribution(
                    100000,
                    next,
                    0,
                  );
                  return Object.entries(parts)
                    .filter(([, v]) => v > 0)
                    .map(([id, v]) => (
                      <div key={id}>
                        <span>
                          {id === MARKETPLACE_ID
                            ? "Mercado Livre"
                            : next.find((p) => p.id === id)?.name ||
                              "Sem distribuição"}
                        </span>
                        <b>{cash(v)}</b>
                      </div>
                    ));
                } catch (e) {
                  return <p className="overdue">{(e as Error).message}</p>;
                }
              })()}
            </div>
          </>
        )}
        {modal.type === "bill" && (
          <>
            <Field label="Por quantos meses? (0 = recorrente)">
              <input
                type="number"
                min="0"
                max="1200"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </Field>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />{" "}
              Gerar vencimentos automaticamente
            </label>
            <div className="notice">
              Os próximos vencimentos são gerados ao abrir o app, até o mês
              atual. Pausar não exclui pendências existentes. Alterações no
              cadastro valem para parcelas ainda não geradas; edite pendências
              existentes no extrato.
            </div>
          </>
        )}
        {modal.type === "goal" && (
          <>
            <PercentageControl
              label="Percentual automático da meta"
              value={goalPct}
              maxAllowed={
                100 -
                f.pots
                  .filter(
                    (p) =>
                      p.active &&
                      p.mode === "percent" &&
                      p.id !== g?.pot &&
                      potAllocationBase(p) === "remainder",
                  )
                  .reduce((sum, p) => sum + p.value, 0)
              }
              step={1}
              onChange={setGoalPct}
            />
            <Field label="Saldo anterior externo à conta (R$)">
              <input
                inputMode="decimal"
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
              />
            </Field>
            <div className="notice">
              A meta terá um pote próprio. Seu percentual participa do limite
              total de 100%; reduza outros potes se necessário. O saldo anterior
              é informativo e não altera a conta atual.
            </div>
          </>
        )}
        {modal.type !== "setup" && Object.keys(preview).length > 0 && (
          <div className="allocation-preview">
            <strong>Distribuição deste aporte</strong>
            {Object.entries(preview).map(([id, v]) => (
              <div key={id}>
                <span>
                  {existingPolicy.find((p) => p.id === id)?.name ||
                    "Sem distribuição"}
                </span>
                <b>{cash(v)}</b>
              </div>
            ))}
          </div>
        )}
        {modal.type === "setup" ? (
          setupStep < 3 && (
            <footer className="modal-footer setup-footer">
              {setupStep === 0 ? (
                <button type="button" className="secondary" onClick={close}>
                  Cancelar
                </button>
              ) : (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setSetupStep((s) => Math.max(0, s - 1))}
                >
                  <ChevronLeft size={16} /> Voltar
                </button>
              )}
              <button className="primary" type="submit" disabled={saving}>
                {saving
                  ? "Salvando…"
                  : setupStep === 2
                    ? "Finalizar planejamento"
                    : "Continuar"}
                {!saving && <ChevronRight size={16} />}
              </button>
            </footer>
          )
        ) : (
          <footer className="modal-footer">
            <button type="button" className="secondary" onClick={close}>
              Cancelar
            </button>
            <button className="primary" type="submit" disabled={saving}>
              {saving ? "Salvando…" : "Salvar"}
            </button>
          </footer>
        )}
      </form>
    </ModalShell>
  );
}

function ResetDialog({
  error,
  saving,
  count,
  close,
  confirm,
}: {
  error: string;
  saving: boolean;
  count: number;
  close: () => void;
  confirm: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  return (
    <ModalShell title="Recomeçar do zero" onClose={close}>
      <form
        className="modal-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (text === "REINICIAR") await confirm();
        }}
      >
        {error && <div className="notice danger" role="alert">{error}</div>}
        <p className="muted">
          O planejamento atual, com {count} movimentações, será substituído pela
          configuração inicial. Uma cópia ficará guardada para recuperação e um
          backup será oferecido para download.
        </p>
        <div className="notice">
          Você voltará a escolher as porcentagens dos potes e registrar um único
          aporte inicial.
        </div>
        <Field label="Digite REINICIAR para confirmar">
          <input
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="REINICIAR"
          />
        </Field>
        <footer className="modal-footer">
          <button className="secondary" type="button" onClick={close}>
            Cancelar
          </button>
          <button
            className="reset-button"
            type="submit"
            disabled={saving || text !== "REINICIAR"}
          >
            {saving ? "Guardando cópia…" : "Confirmar reset"}
          </button>
        </footer>
      </form>
    </ModalShell>
  );
}

function BalanceWallet({balance,income,expense,cash,month,hidden}:{
  balance:number; income:number; expense:number; cash:(amount:number)=>string; month:string; hidden:boolean;
}){
  const [opened,setOpened] = useState(false);
  const prior = useRef(balance);
  const wallet = useRef<HTMLButtonElement>(null);
  const previousRect = useRef<DOMRect | null>(null);
  function toggleWallet() {
    if (window.matchMedia?.("(max-width: 720px) and (prefers-reduced-motion: no-preference)").matches)
      previousRect.current = wallet.current?.getBoundingClientRect() ?? null;
    setOpened(value => !value);
  }
  useLayoutEffect(() => {
    const el = wallet.current, before = previousRect.current;
    previousRect.current = null;
    if (!el?.animate || !before) return;
    const after = el.getBoundingClientRect();
    if (!after.width) return;
    const x = before.left - after.left + (before.width - after.width) / 2;
    const y = before.top - after.top + (before.height - after.height) / 2;
    const anim = el.animate([
      { transform: `translate(${x}px, ${y}px) scale(${before.width / after.width})` },
      { transform: "none" }
    ], { duration: 360, easing: "cubic-bezier(.2,.83,.23,1)" });
    return () => anim.cancel();
  }, [opened]);
  const [direction,setDirection] = useState<"in"|"out"|"">("");
  useEffect(()=>{
    const before = prior.current;
    prior.current = balance;
    if(hidden||balance===before){setDirection("");return}
    setDirection(balance>before?"in":"out");
    const end=window.setTimeout(()=>setDirection(""),830);
    return ()=>window.clearTimeout(end);
  },[balance,hidden]);
  const notes = hidden?2:balance<=0?0:1+Number(balance>=Math.max(1,expense))+Number(balance>=Math.max(1,income/2));
  return (
    <button ref={wallet} type="button" className="im-art im-wallet" aria-expanded={opened} data-cashflow={direction}
        aria-label={opened?"Fechar resumo da carteira":"Abrir carteira e ver resultado do mês"} onClick={toggleWallet}>
      <span className="im-leather">
        <span className="im-wallet-base" aria-hidden="true"/>
        <span className="im-bills" aria-hidden="true">
          {Array.from({length:notes},(_,i)=><span className="im-note" key={i}>
            <span className="im-watermark">R$</span><span className="im-paper-mark">IMP</span>
          </span>)}
        </span>
        <span className="im-slip" aria-hidden={!opened}>
          <span>Resultado de {month}</span>
          <b>{cash(income-expense)}</b>
          <span className="im-detail">Entradas <em>{cash(income)}</em></span>
          <span className="im-detail">Saídas <em>{cash(expense)}</em></span>
        </span>
        <span className="im-fold" aria-hidden="true">
          <span className="im-stitch"/>
          <span className="im-wallet-sign">
            <ImpMark style={{width:"14cqi",height:"auto"}}/> Finance
          </span>
          <span className="im-buckle"><span/></span>
        </span>
      </span>
      <span className="im-gesture">{opened?"Fechar carteira":"Abrir carteira"}<ChevronRight size={15}/></span>
    </button>
  );
}
