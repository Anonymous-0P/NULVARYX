"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { create } from "zustand";
import * as Menu from "@radix-ui/react-dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  Activity,
  Bell,
  Network,
  PanelLeft,
  ChevronDown,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Waypoints,
  X,
  MonitorPlay,
  Map,
  Users,
  SquareTerminal,
  Command,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { Button } from "@shared/ui/primitives";
import { api, useData, useMe, type Summary, RequestError } from "@/lib/api";
import { Brand } from "./brand";
import { NotificationBell } from "@/app/notifications/bell";

const platform = [
  { name: "Platform overview", url: "/platform", icon: Boxes },
  { name: "Interactive lessons", url: "/demo", icon: MonitorPlay },
  { name: "Career explorer", url: "/careers", icon: Compass },
  { name: "Cyber range", url: "/range", icon: Waypoints },
  { name: "Universities", url: "/campus", icon: Users },
  { name: "Community", url: "/community", icon: Users },
  { name: "Pricing", url: "/pricing", icon: Boxes },
  { name: "Documentation", url: "/docs", icon: BookOpen },
];
const learning = [
  { name: "Study planner", url: "/planner", icon: CalendarDays },
  { name: "Learning report", url: "/report", icon: ChartNoAxesCombined },
  { name: "Skill tree", url: "/skills", icon: Network },
  { name: "Activity", url: "/activity", icon: Activity },
  { name: "Notifications", url: "/notifications", icon: Bell },
];
const workspace = [
  { name: "Overview", url: "/dashboard", icon: LayoutDashboard },
  ...learning,
];
const main = [
  { name: "Learning paths", url: "/paths", icon: Map },
  { name: "Academy", url: "/academy", icon: GraduationCap },
  { name: "Labs", url: "/labs", icon: SquareTerminal },
];
const useControls = create<{ open: boolean; setOpen: (open: boolean) => void }>(
  (set) => ({ open: false, setOpen: (open) => set({ open }) }),
);

export function Shell({
  children,
  light,
}: {
  children: ReactNode;
  light: boolean;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30000,
            retry: (n, e) =>
              n < 1 && (!(e instanceof RequestError) || e.status >= 500),
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header light={light} />
        <main id="main">
          <WorkspaceNav />
          {children}
        </main>
        <Footer />
        <Palette />
      </MotionConfig>
    </QueryClientProvider>
  );
}

function WorkspaceNav() {
  const path = usePathname();
  const { data: user } = useMe();
  if (!user || !workspace.some((item) => item.url === path)) return null;
  return (
    <nav className="wrap workspace-nav" aria-label="Learning workspace">
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open workspace sidebar"
            title="Workspace sidebar"
          >
            <PanelLeft />
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content
            className="modal mobile-nav workspace-drawer"
            aria-describedby={undefined}
          >
            <Dialog.Title className="h3">Learning workspace</Dialog.Title>
            <Dialog.Close className="close" aria-label="Close">
              <X />
            </Dialog.Close>
            {[
              ...workspace,
              ...main,
              { url: "/settings", icon: Settings, name: "Account settings" },
            ].map(({ name, url, icon: Icon }) => (
              <Dialog.Close key={url} asChild>
                <Link
                  href={url}
                  aria-current={url === path ? "page" : undefined}
                >
                  <Icon size={17} />
                  {name}
                </Link>
              </Dialog.Close>
            ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {workspace.map(({ name, url, icon: Icon }) => (
        <Link
          href={url}
          key={url}
          aria-current={path === url ? "page" : undefined}
        >
          <Icon size={16} />
          {name}
        </Link>
      ))}
    </nav>
  );
}

function Header({ light }: { light: boolean }) {
  const [day, setDay] = useState(light);
  const [mobile, setMobile] = useState(false);
  const { data: user } = useMe();
  const pathname = usePathname();
  const query = useQueryClient();
  const router = useRouter();
  const { setOpen } = useControls();
  const [error, setError] = useState(false);
  function switchMode() {
    document.documentElement.dataset.theme = day ? "dark" : "light";
    document.cookie =
      "nx_theme=" +
      (day ? "dark" : "light") +
      "; Path=/; Max-Age=31536000; SameSite=Lax";
    setDay(!day);
  }
  async function logout() {
    try {
      await api("auth/logout", "POST");
      query.removeQueries({ predicate: (q) => q.queryKey[0] !== "users/me" });
      query.setQueryData(["users/me", ""], null);
      router.replace("/");
    } catch {
      setError(true);
    }
  }
  const dest = user?.path_id ? "/dashboard" : "/onboarding";
  return (
    <header className="topbar">
      <div className="wrap nav-row">
        <Brand />
        <nav className="navlinks" aria-label="Primary">
          <Menu.Root modal={false}>
            <Menu.Trigger className="navlink">
              Platform <ChevronDown size={14} />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content className="dropdown" sideOffset={16} align="start">
                {platform.map((l) => (
                  <Menu.Item key={l.url} asChild>
                    <Link href={l.url}>
                      <l.icon size={17} />
                      {l.name}
                    </Link>
                  </Menu.Item>
                ))}
                <Menu.Separator />
                <Menu.Item onSelect={() => setOpen(true)}>
                  <Search size={17} />
                  Search <kbd>Ctrl K</kbd>
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
          {main.map((l) => (
            <Link
              className="navlink"
              aria-current={
                pathname === l.url || pathname.startsWith(l.url + "/")
                  ? "page"
                  : undefined
              }
              key={l.url}
              href={l.url}
            >
              {l.name}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <Button
            variant="ghost"
            size="icon"
            className="quick-search"
            aria-label="Search pages and lessons"
            title="Search (Ctrl or ⌘ + K)"
            onClick={() => setOpen(true)}
          >
            <Search />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={"Switch to " + (day ? "dark" : "light") + " mode"}
            onClick={switchMode}
          >
            {day ? <Moon /> : <Sun />}
          </Button>
          <span className="divider" />
          {user ? (
            <>
              <NotificationBell user={user} />
              <Link href={dest} className="navlink account-entry">
                {user.path_id ? "Dashboard" : "Set up profile"}
              </Link>
              <Menu.Root modal={false}>
                <Menu.Trigger className="avatar" aria-label="Account menu">
                  {user.name[0].toUpperCase()}
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Content
                    className="dropdown"
                    sideOffset={14}
                    align="end"
                  >
                    <Menu.Label>{user.name}</Menu.Label>
                    <Menu.Separator />
                    <Menu.Item asChild>
                      <Link href={dest}>
                        <LayoutDashboard size={17} />
                        Learning workspace
                      </Link>
                    </Menu.Item>
                    {learning.map((l) => (
                      <Menu.Item key={l.url} asChild>
                        <Link href={l.url}>
                          <l.icon size={17} />
                          {l.name}
                        </Link>
                      </Menu.Item>
                    ))}
                    <Menu.Item asChild>
                      <Link href="/settings">
                        <Settings size={17} />
                        Account settings
                      </Link>
                    </Menu.Item>
                    {user.admin && (
                      <Menu.Item asChild>
                        <Link href="/admin">
                          <ShieldCheck size={17} />
                          Administration
                        </Link>
                      </Menu.Item>
                    )}
                    <Menu.Item onSelect={() => setOpen(true)}>
                      <Search size={17} />
                      Search<kbd>Ctrl K</kbd>
                    </Menu.Item>
                    <Menu.Separator />
                    <Menu.Item onSelect={logout}>
                      <LogOut size={17} />
                      Sign out
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Portal>
              </Menu.Root>
            </>
          ) : (
            <>
              <Link className="navlink login" href="/login">
                Log in
              </Link>
              <Button asChild size="small">
                <Link href="/register">
                  Get started <ArrowUpRight size={16} />
                </Link>
              </Button>
            </>
          )}
          <Dialog.Root open={mobile} onOpenChange={setMobile}>
            <Dialog.Trigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className="hamburger"
                aria-label="Open navigation"
              >
                <MenuIcon />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content
                className="modal mobile-nav"
                aria-describedby={undefined}
              >
                <Dialog.Title className="h3">Menu</Dialog.Title>
                <Dialog.Close className="close" aria-label="Close">
                  <X />
                </Dialog.Close>
                {[
                  ...main,
                  ...(user ? learning : []),
                  ...platform,
                  {
                    url: user ? dest : "/login",
                    name: user ? "Workspace" : "Log in",
                    icon: LayoutDashboard,
                  },
                ].map((l) => (
                  <Dialog.Close key={l.url} asChild>
                    <Link href={l.url}>
                      <l.icon size={18} />
                      {l.name}
                    </Link>
                  </Dialog.Close>
                ))}
                <button
                  onClick={() => {
                    setMobile(false);
                    setOpen(true);
                  }}
                >
                  <Search size={18} />
                  Search
                </button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        {error && (
          <button className="problem" onClick={() => setError(false)}>
            Sign out failed. Dismiss
          </button>
        )}
      </div>
    </header>
  );
}

function Palette() {
  const { open, setOpen } = useControls();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(0);
  const router = useRouter();
  const { data: user } = useMe();
  const { data: lessons } = useData<Summary[]>("lessons", open);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, setOpen]);
  const results = [
    ...main,
    ...platform,
    ...(user
      ? [
          { name: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
          ...learning,
          { name: "My account", url: "/settings", icon: Settings },
        ]
      : [{ name: "Log in", url: "/login", icon: LayoutDashboard }]),
    ...(lessons ?? []).map((l) => ({
      name: l.title,
      url: "/learn/" + l.id,
      icon: BookOpen,
    })),
  ].filter((l) => l.name.toLowerCase().includes(filter.trim().toLowerCase()));
  function go(url: string) {
    setOpen(false);
    router.push(url);
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Search NULVARYX</Dialog.Title>
          <div className="palette-input">
            <Search />
            <input
              aria-label="Search pages and lessons"
              placeholder="Search pages and lessons…"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setSelected(0);
              }}
              onKeyDown={(e) => {
                if (!results.length) return;
                if (e.key === "Enter")
                  go(results[selected]?.url ?? results[0].url);
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const next =
                    (selected +
                      results.length +
                      (e.key === "ArrowDown" ? 1 : -1)) %
                    results.length;
                  setSelected(next);
                  document
                    .getElementById("command-" + next)
                    ?.scrollIntoView({ block: "nearest" });
                }
              }}
            />
            <Dialog.Close aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="results">
            {results.map((l, index) => (
              <button
                id={"command-" + index}
                key={l.url}
                data-selected={index === selected}
                onClick={() => go(l.url)}
              >
                <l.icon size={17} />
                {l.name}
                <ArrowRight size={15} />
              </button>
            ))}
            {!results.length && <p>No matching pages or lessons.</p>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function Footer() {
  const pathname = usePathname();
  const { setOpen } = useControls();
  if (
    pathname.startsWith("/learn/") ||
    [
      "/login",
      "/register",
      "/forgot",
      "/reset",
      "/verify",
      "/onboarding",
    ].includes(pathname)
  )
    return null;
  return (
    <footer>
      <div className="wrap footer-inner">
        <div>
          <Brand />
          <p>From Zero. Beyond Limits.</p>
          <button className="command" onClick={() => setOpen(true)}>
            <Command size={14} /> Search <kbd>Ctrl K</kbd>
          </button>
        </div>
        {[
          [
            "Learn",
            ["Academy", "academy"],
            ["Learning paths", "paths"],
            ["Interactive demo", "demo"],
            ["Labs", "labs"],
            ["Careers", "careers"],
          ],
          [
            "Platform",
            ["Overview", "platform"],
            ["Cyber range", "range"],
            ["Universities", "campus"],
            ["Community", "community"],
            ["Pricing", "pricing"],
          ],
          [
            "Resources",
            ["Documentation", "docs"],
            ["About", "about"],
            ["Contact", "contact"],
            ["Disclosure", "disclosure"],
          ],
          [
            "Policies",
            ["Privacy", "privacy"],
            ["Terms", "terms"],
            ["Acceptable use", "acceptable-use"],
          ],
        ].map(([heading, ...links]) => (
          <div key={String(heading)}>
            <strong>{heading}</strong>
            {links.map(([name, url]) => (
              <Link href={"/" + url} key={url}>
                {name}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </footer>
  );
}
