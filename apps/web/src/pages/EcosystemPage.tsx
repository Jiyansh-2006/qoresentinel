import React, { useState } from "react";
import { Activity, Code2, ExternalLink, Search, ShieldCheck } from "lucide-react";
import { NetworkFeatureStatus, getNetworkFeatureGroup, type NetworkFeatureFilter } from "../components/NetworkFeatureStatus.js";
import { CrossVmCall } from "../components/CrossVmCall.js";
import { NativeNetworkOperations } from "../components/NativeNetworkOperations.js";
import { useWallet } from "../context/WalletContext.js";

type FeatureReport = Awaited<ReturnType<typeof import("../services/api.js").api.getNetworkFeatures>>;

export const EcosystemPage: React.FC = () => {
  const { nativeAddress, nativeChainId } = useWallet();
  const [report, setReport] = useState<FeatureReport | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<NetworkFeatureFilter>("All features");
  const features = report?.features ?? [];
  const readyCount = features.filter((feature) => getNetworkFeatureGroup(feature.state) === "Ready").length;
  const setupCount = features.filter((feature) => getNetworkFeatureGroup(feature.state) === "Setup required").length;
  const unavailableCount = features.filter((feature) => getNetworkFeatureGroup(feature.state) === "Unavailable").length;

  return (
    <div className="space-y-8">
      <header className="rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-950/40 via-slate-900 to-violet-950/30 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300"><Code2 className="h-4 w-4" /> QoreChain ecosystem</div>
        <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">Network and integration status</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">Status is loaded from the selected network and your connected account. Companion developer tools are listed separately in the repository documentation; they are not reported as running app services.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs" aria-live="polite">
          <span className="rounded-full border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-slate-300">{report ? `${features.length} feature checks` : "Waiting for network check"}</span>
          {report && <>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-300">{readyCount} ready</span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-300">{setupCount} need setup</span>
            <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300">{unavailableCount} unavailable</span>
          </>}
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white"><ShieldCheck className="h-5 w-5 text-cyan-300" /> Network capabilities</h2>
            <p className="mt-1 text-xs text-slate-400">Read-only checks against the selected network. A transaction builder or reachable endpoint does not by itself prove a feature is active.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search network features" className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-200 sm:w-56" />
            </label>
            <select value={filter} onChange={(event) => setFilter(event.target.value as NetworkFeatureFilter)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
              {["All features", "Ready", "Setup required", "Unavailable"].map((value) => <option key={value}>{value}</option>)}
            </select>
          </div>
        </div>

        <NetworkFeatureStatus nativeAddress={nativeAddress} chainId={nativeChainId} search={query} filter={filter} onReportChange={setReport} />
        <a href="https://github.com/Jiyansh-2006/qoresentinel/tree/main/integrations" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200">Browse companion toolkits <ExternalLink className="h-3 w-3" /></a>
      </section>

      <CrossVmCall />
      <NativeNetworkOperations />

      <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs leading-relaxed text-slate-500"><Activity className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />Counts and feature states above come from the selected network check. Wallet actions, governance activation, and separately operated services still require their own on-chain or operator evidence.</div>
    </div>
  );
};
