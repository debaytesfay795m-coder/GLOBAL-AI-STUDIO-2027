import { useState } from "react";
import { estimateMonthlyCost } from "../utils/studioLogic";

const SERVICE_MATRIX = [
  {
    service: "Telegram Bot API (@BotFather)",
    freeTier: "Free unlimited bot messages",
    purpose: "Receives user messages, buttons, and sends back videos/audio.",
    keyName: "TELEGRAM_BOT_TOKEN",
  },
  {
    service: "Gemini API (Google AI Studio)",
    freeTier: "Free starter tier with rate limits",
    purpose: "Powers the AI Script Writer in Tigrinya, English, and Amharic.",
    keyName: "GEMINI_API_KEY",
  },
  {
    service: "Python Hosting (Render / Railway / Termux)",
    freeTier: "Small test tier only (Termux is free on phone)",
    purpose: "Keeps bot.py running 24/7 with FFmpeg installed.",
    keyName: "Host Secrets Panel",
  },
  {
    service: "edge-tts (Neural Voice)",
    freeTier: "Free community access (EN & AM voices)",
    purpose: "Generates Male/Female voice narration (no native Tigrinya yet).",
    keyName: "No API key needed",
  },
  {
    service: "FFmpeg (Open Source)",
    freeTier: "100% Free",
    purpose: "Crops 9:16 / 16:9 / 1:1 and burns the GLOBAL AI STUDIO watermark.",
    keyName: "Included in Dockerfile",
  },
  {
    service: "Real AI Video API (Runway / Replicate / Veo)",
    freeTier: "Paid per clip (demo mode is free)",
    purpose: "Replaces storyboard_demo with true generative 480p–1080p video.",
    keyName: "VIDEO_API_KEY",
  },
  {
    service: "Cloud Object Storage (Cloudflare R2 / S3)",
    freeTier: "R2 offers 10 GB free/mo",
    purpose: "Optional later; prototype reuses Telegram file_id to avoid bills.",
    keyName: "S3_BUCKET_NAME",
  },
];

const PLANS = [
  {
    name: "Free Prototype",
    price: "$0 / mo",
    audience: "Early testers & demo",
    dailyCredits: "3 / day",
    maxQuality: "480p demo",
    watermark: "Required (GLOBAL AI STUDIO)",
    payments: "None needed",
  },
  {
    name: "Creator (Planned)",
    price: "$9 / mo",
    audience: "Regular content creators",
    dailyCredits: "15 / day",
    maxQuality: "720p HD",
    watermark: "Required",
    payments: "Telebirr · BOA · CBE",
  },
  {
    name: "Pro (Planned)",
    price: "$24 / mo",
    audience: "Studios & power users",
    dailyCredits: "40 / day",
    maxQuality: "1080p (4K if provider supports)",
    watermark: "Optional toggle",
    payments: "Telebirr · BOA · CBE",
  },
];

export function ServicesScaleView() {
  const [users, setUsers] = useState(1000);
  const [videosPerUser, setVideosPerUser] = useState(4);
  const estimate = estimateMonthlyCost(users, videosPerUser);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Services, Plans & Scale
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Understand which separate services run the bot, what stays free, and the honest cost to reach 10,000+ users.
        </p>
      </div>

      {/* Required Services & Keys Matrix */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Accounts & API Keys Needed
        </h2>
        <div className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2942] bg-slate-50 dark:bg-[#0D1220]/60 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Free Tier Reality</th>
                <th className="py-3 px-4 font-medium">Where It Is Used</th>
                <th className="py-3 px-4 font-medium">Env Variable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {SERVICE_MATRIX.map((row) => (
                <tr key={row.service} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{row.service}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.freeTier}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.purpose}</td>
                  <td className="py-3 px-4 font-mono text-xs text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    {row.keyName}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Plans table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Free & Future Paid Plans
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real payments postponed until prototype works (Telebirr, Bank of Abyssinia, CBE)
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 space-y-4"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{plan.audience}</p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {plan.name}
                </h3>
                <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {plan.price}
                </p>
              </div>
              <dl className="space-y-2 text-xs border-t border-slate-100 dark:border-[#1E2942] pt-4">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Daily Allowance</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-white tabular-nums">{plan.dailyCredits}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Max Quality</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right">{plan.maxQuality}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Watermark</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{plan.watermark}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Payments</dt>
                  <dd className="text-slate-800 dark:text-slate-200 text-right">{plan.payments}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Scaling Cost Calculator */}
      <section className="bg-white dark:bg-[#0D1220] border border-slate-200 dark:border-[#1E2942] rounded-xl p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Honest Scaling Cost Estimator
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Slide to see why a free prototype cannot serve 10,000+ AI video users without paid servers and video API billing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="flex justify-between text-xs mb-2">
              <label htmlFor="scale-users" className="font-medium text-slate-700 dark:text-slate-300">
                Monthly Active Users
              </label>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {users.toLocaleString()} users
              </span>
            </div>
            <input
              id="scale-users"
              type="range"
              min={50}
              max={15000}
              step={50}
              value={users}
              onChange={(e) => setUsers(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-2">
              <label htmlFor="scale-vids" className="font-medium text-slate-700 dark:text-slate-300">
                Avg. Videos per User / Month
              </label>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {videosPerUser} clips
              </span>
            </div>
            <input
              id="scale-vids"
              type="range"
              min={1}
              max={12}
              step={1}
              value={videosPerUser}
              onChange={(e) => setVideosPerUser(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-200 dark:border-[#1E2942]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Bot Workers</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
              ${estimate.hostingUsd.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Postgres & Queue</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
              ${estimate.databaseQueueUsd.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Cloud Storage</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
              ${estimate.storageUsd.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Video AI API</p>
            <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
              ${estimate.aiVideoApiUsd.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Est. Monthly Total</p>
            <p className="text-xl font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
              ${estimate.totalUsd.toLocaleString()}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Stage: <strong className="text-slate-800 dark:text-slate-200">{estimate.tierLabel}</strong> ·{" "}
          Estimated volume: <span className="font-mono tabular-nums">{estimate.videosPerMonth.toLocaleString()}</span> clips/month
          (assumes ~$0.10 per 5-second clip once moving past free local demo previews).
        </p>
      </section>
    </div>
  );
}
