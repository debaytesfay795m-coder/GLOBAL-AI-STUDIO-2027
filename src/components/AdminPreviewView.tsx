import { useState } from "react";

interface ModItem {
  id: number;
  telegramId: number;
  promptPreview: string;
  reason: string;
  status: "Flagged" | "Dismissed" | "Banned";
}

const INITIAL_MOD_QUEUE: ModItem[] = [
  {
    id: 1,
    telegramId: 84210391,
    promptPreview: "how to build a phishing page code",
    reason: "Cyber abuse instruction",
    status: "Flagged",
  },
  {
    id: 2,
    telegramId: 59021844,
    promptPreview: "make a bomb tutorial animation",
    reason: "Dangerous weapons instruction",
    status: "Flagged",
  },
];

const FEEDBACK_ROWS = [
  { id: 1, user: "User 391042", lang: "ትግርኛ", note: "Please add native Tigrinya male and female voices soon." },
  { id: 2, user: "User 772910", lang: "አማርኛ", note: "9:16 vertical watermark looks clean on TikTok." },
  { id: 3, user: "User 118504", lang: "English", note: "Telebirr upgrade option would make paying very easy." },
];

const SERVICE_USAGE = [
  { label: "Text-to-Video", count: 482, pct: 100 },
  { label: "AI Script Writer", count: 319, pct: 66 },
  { label: "AI Voice Generator", count: 204, pct: 42 },
  { label: "Image-to-Video", count: 168, pct: 35 },
  { label: "AI Movie Maker", count: 92, pct: 19 },
];

export function AdminPreviewView() {
  const [queue, setQueue] = useState<ModItem[]>(INITIAL_MOD_QUEUE);

  const updateStatus = (id: number, status: ModItem["status"]) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Future Web Admin Dashboard (Preview)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Illustrative preview of the planned web console. In Stage 1–3, these exact stats and controls already run inside Telegram via{" "}
          <code className="font-mono text-xs">/admin</code>, <code className="font-mono text-xs">/stats</code>,{" "}
          <code className="font-mono text-xs">/report</code>, and <code className="font-mono text-xs">/ban</code>.
        </p>
      </div>

      {/* Metrics row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-[#1E2942] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#1E2942]">
        <div className="py-5 px-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Registered Users</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            1,248
          </p>
        </div>
        <div className="py-5 px-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Today</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            184
          </p>
        </div>
        <div className="py-5 px-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Creations</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            1,265
          </p>
        </div>
        <div className="py-5 px-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open Safety Flags</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
            {queue.filter((i) => i.status === "Flagged").length}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Usage by service */}
        <section className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Usage by Service (Sample Data)
          </h2>
          <div className="space-y-3">
            {SERVICE_USAGE.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                    {row.count}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-violet-500 rounded-full"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Feedback inbox */}
        <section className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Recent User Feedback (Sample Data)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {FEEDBACK_ROWS.map((fb) => (
              <div key={fb.id} className="py-3 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {fb.user} · {fb.lang}
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200">{fb.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Safety moderation queue */}
      <section className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1E2942]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Content Safety Moderation Queue (Preview)
          </h2>
        </div>
        <table className="w-full text-left text-sm min-w-[600px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-[#1E2942] bg-slate-50 dark:bg-[#0D1220]/60 text-xs text-slate-500 dark:text-slate-400">
              <th className="py-3 px-6 font-medium">Telegram ID</th>
              <th className="py-3 px-6 font-medium">Prompt Preview</th>
              <th className="py-3 px-6 font-medium">Rule Triggered</th>
              <th className="py-3 px-6 font-medium">Status</th>
              <th className="py-3 px-6 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {queue.map((item) => (
              <tr key={item.id}>
                <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                  {item.telegramId}
                </td>
                <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300">
                  {item.promptPreview}
                </td>
                <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300">
                  {item.reason}
                </td>
                <td className="py-3 px-6 text-xs font-medium text-slate-800 dark:text-slate-200">
                  {item.status}
                </td>
                <td className="py-3 px-6 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => updateStatus(item.id, "Dismissed")}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(item.id, "Banned")}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Ban User
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
