import { useMemo, useState } from "react";
import { Check, Copy, Download, Search } from "lucide-react";
import type { BotFile } from "../types";
import { downloadSingleFile } from "../utils/zipDownload";

interface FilesViewProps {
  files: BotFile[];
  selectedPath: string;
  onSelectPath: (path: string) => void;
  loading: boolean;
}

export function FilesView({ files, selectedPath, onSelectPath, loading }: FilesViewProps) {
  const [stageFilter, setStageFilter] = useState<0 | 1 | 2 | 3>(0);
  const [query, setQuery] = useState("");
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      if (stageFilter !== 0 && file.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.description.toLowerCase().includes(q) ||
        file.group.toLowerCase().includes(q)
      );
    });
  }, [files, stageFilter, query]);

  const activeFile = useMemo(() => {
    return (
      filteredFiles.find((f) => f.path === selectedPath) ??
      files.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      null
    );
  }, [filteredFiles, files, selectedPath]);

  const handleCopy = async (file: BotFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 2000);
    } catch {
      setCopiedPath(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Project Files
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Every file is complete, verified, and served directly from <code className="font-mono text-xs">global_ai_studio_bot/</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
          {([
            [0, "All Files"],
            [1, "Stage 1"],
            [2, "Stage 2"],
            [3, "Stage 3"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStageFilter(value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stageFilter === value
                  ? "bg-white dark:bg-[#0D1220] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left file selector */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-[#1E2942]">
            <label htmlFor="file-search" className="sr-only">
              Search project files
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="file-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files by name or role..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#080C17] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-10 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                ))}
              </div>
            ) : filteredFiles.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No files match that filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setStageFilter(0);
                  }}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => onSelectPath(file.path)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/40"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs truncate ${
                          isSelected
                            ? "font-semibold text-blue-700 dark:text-blue-300"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {file.path}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                        S{file.stage}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {file.description}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right full code viewer */}
        <div className="lg:col-span-8 bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-hidden min-w-0">
          {activeFile ? (
            <>
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2942] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-mono text-sm font-semibold text-slate-900 dark:text-white truncate">
                    global_ai_studio_bot/{activeFile.path}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Stage {activeFile.stage} · {activeFile.group} ·{" "}
                    <span className="tabular-nums">{activeFile.lines} lines</span> ·{" "}
                    <span className="tabular-nums">{(activeFile.sizeBytes / 1024).toFixed(1)} KB</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeFile)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedPath === activeFile.path ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy File
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingleFile(activeFile)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-slate-50 dark:bg-[#080C17]/60 border-b border-slate-200 dark:border-[#1E2942] text-xs text-slate-600 dark:text-slate-300">
                {activeFile.description}
              </div>

              <div className="overflow-x-auto bg-slate-950 text-slate-100 max-h-[540px] overflow-y-auto">
                <pre className="p-5 text-xs leading-6 font-mono">
                  <code>
                    {activeFile.content.split(/\r?\n/).map((line, i) => (
                      <div key={i} className="flex gap-4 hover:bg-slate-900/70">
                        <span className="select-none text-slate-600 w-8 text-right shrink-0 tabular-nums">
                          {i + 1}
                        </span>
                        <span className="whitespace-pre">{line || " "}</span>
                      </div>
                    ))}
                  </code>
                </pre>
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a file from the left panel to inspect its contents.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
