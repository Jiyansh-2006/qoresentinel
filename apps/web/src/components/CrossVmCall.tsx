import React, { useState } from "react";
import { ethers } from "ethers";
import { ArrowRightLeft } from "lucide-react";
import { useWallet } from "../context/WalletContext.js";
import { getActiveWalletProvider } from "../services/walletTransactions.js";

const BRIDGE = "0x0000000000000000000000000000000000000901";
const BRIDGE_ABI = ["function executeCrossVMCall(uint8 targetVM, string targetContract, bytes payload)"];

export const CrossVmCall: React.FC = () => {
  const { address, chainId } = useWallet();
  const [target, setTarget] = useState("");
  const [payload, setPayload] = useState('{"ping":{}}');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setResult("");
    setError("");
    try {
      if (!address) throw new Error("Connect your QoreX EVM wallet first.");
      if (chainId !== 9800) throw new Error("EVM to Native bridge calls are enabled here for Diana Testnet (9800) only.");
      if (!/^qor1[023456789acdefghjklmnpqrstuvwxyz]{20,}$/i.test(target.trim())) throw new Error("Enter a valid QoreChain Native qor1 contract address.");
      const parsed = JSON.parse(payload);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Contract execute payload must be a JSON object.");
      const provider = await getActiveWalletProvider();
      if (!provider) throw new Error("QoreX EVM provider is unavailable.");
      const activeChainId = Number.parseInt(await provider.request({ method: "eth_chainId" }) as string, 16);
      if (activeChainId !== 9800) throw new Error("Switch QoreX to Diana Testnet (9800) before approving the cross-VM call.");
      const data = new ethers.Interface(BRIDGE_ABI).encodeFunctionData("executeCrossVMCall", [1, target.trim(), ethers.toUtf8Bytes(JSON.stringify(parsed))]);
      const hash = await provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: BRIDGE, data, value: "0x0" }] }) as string;
      setResult(hash);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the cross-VM call.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-white"><ArrowRightLeft className="h-5 w-5 text-cyan-400" /> EVM to Native call</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">Builds a Diana Testnet call to the QoreChain bridge precompile. QoreX will ask you to approve the transaction. The Native contract must already be on the governance allowlist; network rules reject calls to other contracts.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
        <label className="block text-xs text-slate-300">Approved Native contract address
          <input value={target} onChange={(event) => setTarget(event.target.value)} placeholder="qor1…" required className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100" />
        </label>
        <label className="block text-xs text-slate-300">Execute message (JSON)
          <textarea value={payload} onChange={(event) => setPayload(event.target.value)} required rows={4} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100" />
        </label>
        <button type="submit" disabled={pending || !address || chainId !== 9800} className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Waiting for QoreX…" : "Review and send with QoreX"}</button>
      </form>
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
      {result && <p className="mt-3 break-all text-xs text-emerald-300">Submitted: <a className="underline" href={`https://explore.qore.network/tx/${result}`} target="_blank" rel="noreferrer">{result}</a></p>}
      {!address && <p className="mt-3 text-[11px] text-amber-300">Connect an EVM wallet to enable calls.</p>}
    </section>
  );
};
