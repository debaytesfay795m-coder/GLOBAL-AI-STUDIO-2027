import { useEffect, useState } from "react";
import {
  Bot,
  Download,
  FolderCode,
  LayoutDashboard,
  Menu,
  Moon,
  Scale,
  ShieldAlert,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import type { BotFile, NavSection } from "./types";
import { downloadProjectZip } from "./utils/zipDownload";
import { OverviewView } from "./components/OverviewView";
import { FilesView } from "./components/FilesView";
import { SimulatorView } from "./components/SimulatorView";
import { SetupGuideView } from "./components/SetupGuideView";
import { ServicesScaleView } from "./components/ServicesScaleView";
import { AdminPreviewView } from "./components/AdminPreviewView";

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "files", label: "Project Files", icon: FolderCode },
  { id: "simulator", label: "Bot Simulator", icon: Bot },
  { id: "setup", label: "Android Setup", icon: Smartphone },
  { id: "services", label: "Services & Scale", icon: Scale },
  { id: "admin", label: "Admin Preview", icon: ShieldAlert },
];

const THEME_KEY = "global_ai_studio_theme_v1";

export default function App() {
  const [section, setSection] = useState<NavSection>("overview");
  const [files, setFiles] = useState<BotFile[]>([]);
  const [selectedPath, setSelectedPath] = useState("bot.py");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved) return saved === "dark";
    } catch {
      // Ignore storage errors
    }
    return false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      window.localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [dark]);

  useEffect(() => {
    let active = true;
    fetch("/api/bot-files")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load project files");
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        const list = (data.files ?? []) as BotFile[];
        setFiles(list);
        if (list.length > 0 && !list.some((f) => f.path === "bot.py")) {
          setSelectedPath(list[0].path);
        }
      })
      .catch(() => {
        if (!active) return;
        setLoadError("Could not load project files from the server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectFile = (path: string) => {
    setSelectedPath(path);
    setSection("files");
    setMobileMenuOpen(false);
  };

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const handleDownloadZip = async () => {
    if (files.length === 0 || zipping) return;
    setZipping(true);
    try {
      await downloadProjectZip(files, "global_ai_studio_bot");
    } finally {
      setZipping(false);
    }
  };

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === section)?.label ?? "Overview";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleNavigate("overview")}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            GLOBAL AI STUDIO
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          Telegram Bot Prototype · Python 3.11
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                GLOBAL AI STUDIO
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="p-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                GLOBAL AI STUDIO
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={files.length === 0 || zipping}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{zipping ? "Preparing..." : "Download ZIP"}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loadError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-sm text-rose-800 dark:text-rose-200">
              {loadError}
            </div>
          )}

          {section === "overview" && (
            <OverviewView
              files={files}
              loading={loading}
              onNavigate={handleNavigate}
              onSelectFile={handleSelectFile}
            />
          )}
          {section === "files" && (
            <FilesView
              files={files}
              selectedPath={selectedPath}
              onSelectPath={setSelectedPath}
              loading={loading}
            />
          )}
          {section === "simulator" && <SimulatorView />}
          {section === "setup" && <SetupGuideView />}
          {section === "services" && <ServicesScaleView />}
          {section === "admin" && <AdminPreviewView />}
        </main>
      </div>
    </div>
  );
}
