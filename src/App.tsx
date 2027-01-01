import { useEffect, useState } from "react";
import {
  Clapperboard,
  Download,
  FileText,
  Film,
  FolderCode,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Menu,
  Mic,
  Moon,
  Scale,
  ShieldAlert,
  Smartphone,
  Sun,
  Video,
  X,
} from "lucide-react";
import type { BotFile, NavSection, ServiceKey } from "./types";
import { STUDIO_ASSETS, STUDIO_TOOLS } from "./utils/studioAssets";
import { downloadProjectZip } from "./utils/zipDownload";
import { OverviewView } from "./components/OverviewView";
import { FilesView } from "./components/FilesView";
import { SimulatorView } from "./components/SimulatorView";
import { SetupGuideView } from "./components/SetupGuideView";
import { ServicesScaleView } from "./components/ServicesScaleView";
import { AdminPreviewView } from "./components/AdminPreviewView";

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid }> = [
  { id: "overview", label: "Studio Hub", icon: LayoutGrid },
  { id: "simulator", label: "Production Suite", icon: Clapperboard },
  { id: "files", label: "Project Files", icon: FolderCode },
  { id: "setup", label: "Android Setup", icon: Smartphone },
  { id: "services", label: "Services & Scale", icon: Scale },
  { id: "admin", label: "Admin Preview", icon: ShieldAlert },
];

const TOOL_ICONS: Record<ServiceKey, typeof FileText> = {
  script_writer: FileText,
  image_gen: ImageIcon,
  text_to_video: Video,
  image_to_video: Layers,
  voice_gen: Mic,
  movie_maker: Film,
};

const THEME_KEY = "global_ai_studio_theme_v2";

export default function App() {
  const [section, setSection] = useState<NavSection>("overview");
  const [activeTool, setActiveTool] = useState<ServiceKey>("script_writer");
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
    return true;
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
    fetch(`/api/bot-files?t=${Date.now()}`, { cache: "no-store" })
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

  const handleLaunchTool = (tool: ServiceKey) => {
    setActiveTool(tool);
    setSection("simulator");
    setMobileMenuOpen(false);
  };

  const handleDownloadZip = async () => {
    if (zipping) return;
    setZipping(true);
    try {
      const ts = Date.now();
      const resp = await fetch(`/api/bot-files.zip?t=${ts}`, { cache: "no-store" });
      if (resp.ok) {
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "global_ai_studio_bot-railway-fix.zip";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }
      const freshResp = await fetch(`/api/bot-files?t=${ts}`, { cache: "no-store" });
      if (freshResp.ok) {
        const data = await freshResp.json();
        const freshList = (data.files ?? []) as BotFile[];
        setFiles(freshList);
        if (freshList.length > 0) {
          await downloadProjectZip(freshList, "global_ai_studio_bot");
        }
      }
    } catch {
      if (files.length > 0) {
        await downloadProjectZip(files, "global_ai_studio_bot");
      }
    } finally {
      setZipping(false);
    }
  };

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === section)?.label ?? "Studio Hub";

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-[#1B243B] shrink-0">
        <button
          type="button"
          onClick={() => handleNavigate("overview")}
          className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
        >
          <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#070A12] border border-blue-500/25 shrink-0">
            <img
              src={STUDIO_ASSETS.logoMark}
              alt="GLOBAL AI STUDIO logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
            GLOBAL AI STUDIO
          </span>
        </button>

        {isMobile && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#161F36] rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Primary Workspace Nav */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <nav aria-label={isMobile ? "Mobile navigation" : "Primary navigation"} className="space-y-1">
          <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Workspace
          </p>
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
                    ? "bg-gradient-to-r from-blue-600/20 to-violet-600/15 text-blue-700 dark:text-white border border-blue-500/30"
                    : "text-slate-600 dark:text-slate-300 border border-transparent hover:bg-slate-100 dark:hover:bg-[#141C30] hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Direct Tool Launchers */}
        <nav aria-label="AI Studio tools" className="space-y-1 pt-4 border-t border-slate-200 dark:border-[#1B243B]">
          <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Creation Tools
          </p>
          {STUDIO_TOOLS.map((tool) => {
            const Icon = TOOL_ICONS[tool.key];
            const isSelected = section === "simulator" && activeTool === tool.key;
            return (
              <button
                key={tool.key}
                type="button"
                onClick={() => handleLaunchTool(tool.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? "bg-violet-500/15 text-violet-700 dark:text-violet-200"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#141C30] hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? "text-violet-500 dark:text-violet-300" : "text-slate-400"
                    }`}
                  />
                  <span className="truncate">{tool.shortLabel}</span>
                </span>
                {tool.isLiveInWebApp && (
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 font-normal shrink-0">
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-[#1B243B] space-y-2 text-xs text-slate-500 dark:text-slate-400 shrink-0">
        <p className="font-medium text-slate-700 dark:text-slate-300">
          @GlobalAIStudio2027Bot
        </p>
        <p>ትግርኛ · English · አማርኛ</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070A12] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200 dark:border-[#1B243B] bg-white dark:bg-[#0B0F1B]">
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0B0F1B] border-r border-slate-200 dark:border-[#1B243B] h-full">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 1-row Top Bar */}
        <header className="h-16 sticky top-0 z-30 bg-white/90 dark:bg-[#070A12]/88 backdrop-blur-md border-b border-slate-200 dark:border-[#1B243B] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#141C30] rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="lg:hidden w-7 h-7 rounded-md overflow-hidden bg-[#070A12] border border-blue-500/25 shrink-0">
              <img
                src={STUDIO_ASSETS.logoMark}
                alt="GLOBAL AI STUDIO"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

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
              className="p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#141C30] border border-slate-200 dark:border-[#1E2942] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={files.length === 0 || zipping}
              aria-label="Download project ZIP"
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{zipping ? "..." : <><span className="sm:hidden">ZIP</span><span className="hidden sm:inline">Download ZIP</span></>}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 w-full max-w-[1600px] mx-auto">
          {loadError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/70 text-sm text-rose-800 dark:text-rose-200"
            >
              {loadError}
            </div>
          )}

          {section === "overview" && (
            <OverviewView
              files={files}
              loading={loading}
              onNavigate={handleNavigate}
              onSelectFile={handleSelectFile}
              onLaunchTool={handleLaunchTool}
            />
          )}
          {section === "simulator" && (
            <SimulatorView
              initialService={activeTool}
              onServiceChange={setActiveTool}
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
          {section === "setup" && <SetupGuideView />}
          {section === "services" && <ServicesScaleView />}
          {section === "admin" && <AdminPreviewView />}
        </main>
      </div>
    </div>
  );
}
