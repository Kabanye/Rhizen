import {
  useState,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  NavLink,
  Link,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  LayoutDashboard,
  ScanLine,
  Microscope,
  History as HistoryIcon,
  LogOut,
  Menu,
  X,
  Home,
  Bell,
  ChevronDown,
  ChevronRight,
  User as UserIcon,
  Settings,
  Search,
  Bookmark,
} from "lucide-react";
import { ThemeToggle } from "../theme/ThemeProvider";
import api from "../lib/api";

const NAV_MAIN = [
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/identify", label: "Identify Crop", Icon: ScanLine },
  { to: "/detect", label: "Detect Disease", Icon: Microscope },
  { to: "/history", label: "History", Icon: HistoryIcon },
];

type Page = (typeof NAV_MAIN)[number];
type PanelId = "navigator" | "favorites";

const PANEL_TITLES: Record<PanelId, string> = {
  navigator: "Navigator",
  favorites: "Favorites",
};

const LABELS: Record<string, string> = {
  ...Object.fromEntries(NAV_MAIN.map((r) => [r.to, r.label])),
  "/profile": "Profile",
  "/settings": "Settings",
};

const FAVORITES_KEY = "rhizen_favorites";
const PANEL_STATE_KEY = "rhizen_panel_state";

type Me = { id: number; email: string; username: string; full_name: string };

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

const isDesktop = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(min-width: 768px)").matches;

function readFavorites(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((p) => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function readPanelState(): PanelId | null {
  try {
    const raw = localStorage.getItem(PANEL_STATE_KEY);
    if (raw === null) {
      // First visit — default: open on desktop, closed on mobile
      return isDesktop() ? "navigator" : null;
    }
    if (raw === "closed") return null;
    if (raw === "navigator" || raw === "favorites") return raw as PanelId;
    return isDesktop() ? "navigator" : null;
  } catch {
    return isDesktop() ? "navigator" : null;
  }
}

function writePanelState(id: PanelId | null) {
  try {
    localStorage.setItem(PANEL_STATE_KEY, id ?? "closed");
  } catch {
    /* ignore */
  }
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function matches(label: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const l = label.toLowerCase();
  if (l.includes(q)) return true;
  const initials = l
    .split(/\s+/)
    .map((w) => w[0])
    .join("");
  return initials.startsWith(q);
}

function initialsOf(me: Me | null) {
  const source = me?.full_name || me?.username || me?.email || "R";
  const words = source.trim().split(/\s+/).slice(0, 2);
  return words.map((w) => w[0]?.toUpperCase() ?? "").join("") || "R";
}

function Avatar({
  me,
  className = "w-8 h-8 text-xs",
}: {
  me: Me | null;
  className?: string;
}) {
  return (
    <div
      className={`rounded-full bg-primary text-white grid place-items-center font-semibold shrink-0 ${className}`}
    >
      {initialsOf(me)}
    </div>
  );
}

function RailTip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-md bg-text text-bg text-xs font-medium px-2.5 py-1.5 shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  );
}

const railButton = (active: boolean) =>
  `group relative w-10 h-10 rounded-lg grid place-items-center transition-colors ${FOCUS_RING} ${
    active
      ? "bg-primary/10 text-primary"
      : "text-text-muted hover:text-text hover:bg-surface-2"
  }`;

const ActiveBar = () => (
  <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-primary" />
);

function PanelRow({
  page,
  favorite,
  onToggleFavorite,
  removeMode = false,
}: {
  page: Page;
  favorite: boolean;
  onToggleFavorite: () => void;
  removeMode?: boolean;
}) {
  const { to, label, Icon } = page;
  const actionLabel = removeMode
    ? `Remove ${label} from favorites`
    : favorite
      ? `Remove ${label} from favorites`
      : `Add ${label} to favorites`;
  const visible = removeMode || favorite;

  return (
    <div className="group flex items-center gap-1">
      <NavLink
        to={to}
        className={({ isActive }) =>
          `flex-1 min-w-0 flex items-center gap-3 px-2 py-1.5 rounded-lg text-sm transition-colors ${FOCUS_RING} ${
            isActive
              ? "bg-primary/10 text-text font-medium"
              : "text-text hover:bg-surface-2"
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 transition-colors ${
                isActive
                  ? "bg-primary text-white"
                  : "bg-surface-2 text-text-muted group-hover:text-text"
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
            </span>
            <span className="truncate">{label}</span>
          </>
        )}
      </NavLink>
      <button
        type="button"
        onClick={onToggleFavorite}
        aria-label={actionLabel}
        title={actionLabel}
        aria-pressed={removeMode ? undefined : favorite}
        className={`w-8 h-8 shrink-0 rounded-lg grid place-items-center transition hover:bg-surface-2 ${FOCUS_RING} ${
          visible
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        } ${
          favorite && !removeMode
            ? "text-primary"
            : "text-text-muted hover:text-text"
        }`}
      >
        {removeMode ? (
          <X className="w-4 h-4" />
        ) : (
          <Bookmark className={`w-4 h-4 ${favorite ? "fill-current" : ""}`} />
        )}
      </button>
    </div>
  );
}

export default function Shell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [panel, setPanel] = useState<PanelId | null>(() => readPanelState());
  const [shown, setShown] = useState<PanelId>(() => {
    const saved = readPanelState();
    return saved ?? "navigator";
  });
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [me, setMe] = useState<Me | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const tilesRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const railRefs = useRef<Partial<Record<PanelId, HTMLButtonElement | null>>>({});

  const unread = 0;

  function openPanel(id: PanelId) {
    if (!isDesktop()) return;
    setPanel(id);
    setShown(id);
    if (id === "navigator") {
      requestAnimationFrame(() => findRef.current?.focus());
    }
  }
  function togglePanel(id: PanelId) {
    if (!isDesktop()) return;
    if (panel === id) setPanel(null);
    else openPanel(id);
  }

  function toggleFavorite(to: string) {
    setFavorites((prev) => {
      const next = prev.includes(to) ? prev.filter((p) => p !== to) : [...prev, to];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  // Persist panel state on every change
  useEffect(() => {
    writePanelState(panel);
  }, [panel]);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/auth/me/")
      .then((r) => {
        if (!cancelled) setMe(r.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (panel) {
          const rail = railRefs.current[panel];
          (rail?.offsetParent ? rail : null)?.focus();
        }
        setPanel(null);
        setProfileOpen(false);
        setNotifOpen(false);
        return;
      }
      if (e.key.toLowerCase() !== "f" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if (typing) return;
      e.preventDefault();
      openPanel("navigator");
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);

  useEffect(() => {
    if (panel === null) setQuery("");
  }, [panel]);

  useEffect(() => {
    setProfileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const segs = pathname.split("/").filter(Boolean);
  const crumbs = segs.map((seg, i) => {
    const to = "/" + segs.slice(0, i + 1).join("/");
    return { to, label: LABELS[to] ?? safeDecode(seg) };
  });
  const pageTitle = crumbs.length ? crumbs[crumbs.length - 1].label : "RHIZEN";

  useEffect(() => {
    document.title = `${pageTitle} · RHIZEN`;
  }, [pageTitle]);

  const tiles = NAV_MAIN.filter((r) => matches(r.label, query));
  const favoritePages = favorites
    .map((p) => NAV_MAIN.find((r) => r.to === p))
    .filter((r): r is Page => !!r);

  function onFindKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && tiles[0]) {
      navigate(tiles[0].to);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      tilesRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    }
  }

  function logout() {
    localStorage.removeItem("rhizen_access");
    localStorage.removeItem("rhizen_refresh");
    navigate("/login", { replace: true });
  }

  const panelOpen = panel !== null;
  const iconButton = `w-9 h-9 rounded-lg grid place-items-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors ${FOCUS_RING}`;
  const menuPanel =
    "rz-pop absolute right-0 mt-2 bg-surface border border-border rounded-xl shadow-xl ring-1 ring-black/5 z-50";

  return (
    <div className="flex flex-col h-screen supports-[height:100dvh]:h-[100dvh] bg-bg text-text overflow-hidden">
      <style>{`
        @keyframes rz-pop {
          from { opacity: 0; transform: translateY(-4px) scale(0.98); }
          to { opacity: 1; transform: none; }
        }
        .rz-pop { animation: rz-pop 140ms ease-out; transform-origin: top right; }
        @media (prefers-reduced-motion: reduce) { .rz-pop { animation: none; } }

        @keyframes rz-brand-in {
          from { opacity: 0; transform: translateX(-4px); }
          to { opacity: 1; transform: none; }
        }
        .rz-brand { animation: rz-brand-in 300ms ease-out both; }
        @media (prefers-reduced-motion: reduce) { .rz-brand { animation: none; } }
      `}</style>

      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 px-3 py-2 rounded-md bg-primary text-white text-sm"
      >
        Skip to content
      </a>

      {/* ── Top bar ── */}
      <header className="relative z-40 h-14 shrink-0 border-b border-border bg-surface flex items-center justify-between gap-3 px-3 md:px-4">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <Link
            to="/dashboard"
            aria-label="RHIZEN home"
            className={`flex items-center gap-2.5 shrink-0 rounded-md px-1 py-1 ${FOCUS_RING}`}
          >
            <img
              src="/logo-light.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-auto dark:hidden"
            />
            <img
              src="/logo-dark.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-auto hidden dark:block"
            />
            <span
              className="hidden sm:inline-flex items-baseline rz-brand select-none"
              aria-hidden="true"
            >
              <span
                className="text-[19px] font-extrabold tracking-[0.18em] text-text leading-none"
                style={{
                  fontFamily:
                    "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
                }}
              >
                RHIZEN
              </span>
              <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-primary translate-y-[-1px]" />
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1 md:gap-1.5">
          <ThemeToggle />

          <div className="relative" ref={notifRef}>
            <button
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label={
                unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
              }
              aria-expanded={notifOpen}
              aria-controls="notif-panel"
              className={`${iconButton} relative`}
            >
              <Bell className="w-[18px] h-[18px]" />
              {unread > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-highlight ring-2 ring-surface" />
              )}
            </button>

            {notifOpen && (
              <div
                id="notif-panel"
                className={`${menuPanel} w-80 max-w-[calc(100vw-1.5rem)]`}
              >
                <div className="px-4 py-3 border-b border-border text-sm font-semibold">
                  Notifications
                </div>
                <div className="px-4 py-8 flex flex-col items-center gap-2 text-center">
                  <div className="w-10 h-10 rounded-full bg-surface-2 text-text-muted grid place-items-center">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-medium">You're all caught up</div>
                  <div className="text-xs text-text-muted">
                    New alerts about your scans will show up here.
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label="Account menu"
              aria-expanded={profileOpen}
              aria-controls="account-panel"
              className={`flex items-center gap-1 pl-1 pr-1.5 py-1 ml-0.5 rounded-full hover:bg-surface-2 transition-colors ${FOCUS_RING}`}
            >
              <Avatar me={me} />
              <ChevronDown className="w-3.5 h-3.5 text-text-muted hidden sm:block" />
            </button>

            {profileOpen && (
              <div id="account-panel" className={`${menuPanel} w-64 py-1.5`}>
                <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                  <Avatar me={me} className="w-10 h-10 text-sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-text truncate">
                      {me?.full_name || me?.username || "Account"}
                    </div>
                    <div className="text-xs text-text-muted truncate">
                      {me?.email || ""}
                    </div>
                  </div>
                </div>

                <div className="p-1.5">
                  <NavLink
                    to="/profile"
                    className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-text hover:bg-surface-2 transition-colors"
                  >
                    <UserIcon className="w-4 h-4 text-text-muted" />
                    Profile
                  </NavLink>
                  <NavLink
                    to="/settings"
                    className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-text hover:bg-surface-2 transition-colors"
                  >
                    <Settings className="w-4 h-4 text-text-muted" />
                    Settings
                  </NavLink>
                </div>

                <div className="border-t border-border p-1.5">
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-error hover:bg-error/10 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Middle: rail + inner panel (desktop) + page ── */}
      <div className="relative flex-1 min-h-0 flex">
        <nav
          aria-label="Sidebar"
          className="hidden md:flex relative z-30 w-14 shrink-0 flex-col items-center gap-1 py-3 bg-surface border-r border-border"
        >
          <Link
            to="/dashboard"
            aria-label="Home"
            aria-current={pathname === "/dashboard" ? "page" : undefined}
            className={railButton(pathname === "/dashboard")}
          >
            {pathname === "/dashboard" && <ActiveBar />}
            <Home className="w-5 h-5" />
            <RailTip label="Home" />
          </Link>

          <button
            ref={(el) => {
              railRefs.current.navigator = el;
            }}
            onClick={() => togglePanel("navigator")}
            aria-label="Navigator"
            aria-expanded={panel === "navigator"}
            aria-controls="side-panel"
            className={railButton(panel === "navigator")}
          >
            {panel === "navigator" && <ActiveBar />}
            <Menu className="w-5 h-5" />
            <RailTip label="Navigator" />
          </button>

          <div className="mt-auto">
            <button
              ref={(el) => {
                railRefs.current.favorites = el;
              }}
              onClick={() => togglePanel("favorites")}
              aria-label="Favorites"
              aria-expanded={panel === "favorites"}
              aria-controls="side-panel"
              className={railButton(panel === "favorites")}
            >
              {panel === "favorites" && <ActiveBar />}
              <Bookmark className="w-5 h-5" />
              <RailTip label="Favorites" />
            </button>
          </div>
        </nav>

        <aside
          id="side-panel"
          aria-label={PANEL_TITLES[shown]}
          className={`hidden md:block shrink-0 overflow-hidden bg-surface transition-[width] duration-200 ease-out motion-reduce:transition-none ${
            panelOpen ? "w-64 border-r border-border" : "w-0"
          }`}
        >
          <div className="w-64 h-full flex flex-col">
            <div className="px-5 pt-4 pb-2 text-sm font-semibold">
              {PANEL_TITLES[shown]}
            </div>

            {shown === "navigator" && (
              <>
                <div className="p-3 pb-2">
                  <label htmlFor="find-page" className="sr-only">
                    Find page
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input
                      ref={findRef}
                      id="find-page"
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={onFindKeyDown}
                      placeholder="Find page"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full pl-9 pr-9 py-2 rounded-lg bg-bg border border-border text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                    />
                    <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] leading-none px-1.5 py-1 rounded border border-border text-text-muted font-sans">
                      F
                    </kbd>
                  </div>
                </div>

                <nav
                  ref={tilesRef}
                  aria-label="Pages"
                  className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5"
                >
                  {tiles.map((p) => (
                    <PanelRow
                      key={p.to}
                      page={p}
                      favorite={favorites.includes(p.to)}
                      onToggleFavorite={() => toggleFavorite(p.to)}
                    />
                  ))}
                  {tiles.length === 0 && (
                    <p className="px-3 py-4 text-sm text-text-muted">
                      No page matches “{query}”. Try the first letters of each
                      word.
                    </p>
                  )}
                </nav>
              </>
            )}

            {shown === "favorites" && (
              <nav
                aria-label="Favorite pages"
                className="flex-1 overflow-y-auto px-2 pb-2 pt-2 space-y-0.5"
              >
                {favoritePages.map((p) => (
                  <PanelRow
                    key={p.to}
                    page={p}
                    favorite
                    removeMode
                    onToggleFavorite={() => toggleFavorite(p.to)}
                  />
                ))}
                {favoritePages.length === 0 && (
                  <p className="px-3 py-4 text-sm text-text-muted">
                    No favorites yet. In the Navigator, select the bookmark next
                    to a page to pin it here.
                  </p>
                )}
              </nav>
            )}

            <div className="border-t border-border p-3 flex items-center gap-3">
              <Avatar me={me} className="w-9 h-9 text-xs" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">
                  {me?.full_name || me?.username || "Account"}
                </div>
                <div className="text-xs text-text-muted truncate">
                  {me?.email || ""}
                </div>
              </div>
              <button
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className={`w-8 h-8 shrink-0 rounded-lg grid place-items-center text-text-muted hover:text-error hover:bg-error/10 transition-colors ${FOCUS_RING}`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <div className="hidden md:flex h-11 shrink-0 items-center px-6 border-b border-border bg-surface">
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex items-center gap-1 text-[13px] min-w-0">
                <li>
                  <Link
                    to="/dashboard"
                    aria-label="Home"
                    className={`w-7 h-7 rounded-md grid place-items-center text-text-muted hover:text-text hover:bg-surface-2 transition-colors ${FOCUS_RING}`}
                  >
                    <Home className="w-4 h-4" />
                  </Link>
                </li>
                {crumbs.map((c, i) => {
                  const last = i === crumbs.length - 1;
                  return (
                    <li key={c.to} className="flex items-center gap-1 min-w-0">
                      <ChevronRight className="w-3.5 h-3.5 text-text-muted/50 shrink-0" />
                      {last ? (
                        <span
                          aria-current="page"
                          className="px-1.5 text-text font-medium truncate"
                        >
                          {c.label}
                        </span>
                      ) : (
                        <Link
                          to={c.to}
                          className="px-1.5 py-1 rounded-md text-text-muted hover:text-text hover:bg-surface-2 transition-colors truncate"
                        >
                          {c.label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          <main
            id="main"
            ref={mainRef}
            tabIndex={-1}
            className="flex-1 min-h-0 overflow-auto p-4 md:p-6 pb-24 md:pb-6 outline-none"
          >
            <Outlet />
          </main>
        </div>
      </div>

      {/* ── Mobile bottom tabs ── */}
      <nav
        aria-label="Primary"
        className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-surface border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {NAV_MAIN.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 pt-2 pb-1.5 text-[11px] font-medium transition-colors ${
                  isActive ? "text-text" : "text-text-muted hover:text-text"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid place-items-center h-7 w-14 rounded-full transition-colors ${
                      isActive ? "bg-primary/15 text-primary" : ""
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="truncate max-w-[80px]">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}