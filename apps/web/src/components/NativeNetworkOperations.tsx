import React, { useMemo, useState } from "react";
import { ArrowLeftRight, LoaderCircle } from "lucide-react";
import { msg, openEvmWindowMsg, qorechainRegistry } from "@qorechain/sdk";
import { useWallet } from "../context/WalletContext.js";
import { broadcastQoreNativeMessage } from "../services/walletTransactions.js";

type Operation = "amm" | "ibc" | "delegate" | "tier-lock" | "tier-claim" | "sidechain" | "paychain" | "rollup" | "light-register" | "light-heartbeat" | "light-claim" | "evm-window-open" | "evm-window-close" | "spending-rule";
type Field = { key: string; label: string; placeholder: string; type?: string; defaultValue?: string };
const choices: Array<{ id: Operation; label: string; note: string; fields: Field[] }> = [
  { id: "amm", label: "AMM exact-in swap", note: "Uses base-unit amounts. Verify pool, output denom, and minimum output against the pool before signing.", fields: [{ key: "poolId", label: "Pool ID", placeholder: "1" }, { key: "tokenInDenom", label: "Input denom", placeholder: "uqor" }, { key: "amount", label: "Input amount (base units)", placeholder: "1000000" }, { key: "denomOut", label: "Output denom", placeholder: "factory/…/fUSD" }, { key: "minOut", label: "Minimum output (base units)", placeholder: "1" }] },
  { id: "ibc", label: "IBC transfer", note: "Sends an ICS-20 packet. A separately operated QORel relayer and an open channel are required for packet delivery.", fields: [{ key: "channel", label: "Source channel", placeholder: "channel-0" }, { key: "denom", label: "Denom", placeholder: "uqor" }, { key: "amount", label: "Amount (base units)", placeholder: "1000000" }, { key: "receiver", label: "Remote receiver", placeholder: "cosmos1…" }, { key: "timeoutMinutes", label: "Timeout (minutes)", placeholder: "30", defaultValue: "30" }] },
  { id: "delegate", label: "Delegate QOR", note: "Delegates native QOR to a validator. Check validator status and unbonding terms first.", fields: [{ key: "validator", label: "Validator operator address", placeholder: "qorvaloper1…" }, { key: "amount", label: "Amount (uqor)", placeholder: "1000000" }] },
  { id: "tier-lock", label: "Lock a staking tier", note: "Locks part of an existing delegation for 3, 6, or 12 months. Early unlock can forfeit the bonus and incur a penalty.", fields: [{ key: "validator", label: "Validator operator address", placeholder: "qorvaloper1…" }, { key: "amount", label: "Delegated amount (uqor)", placeholder: "10000000" }, { key: "months", label: "Lock term (3, 6, or 12 months)", placeholder: "3", defaultValue: "3" }] },
  { id: "tier-claim", label: "Claim staking bonus", note: "Claims any currently available staking-tier bonus for the connected account.", fields: [] },
  { id: "sidechain", label: "Register sidechain layer", note: "Registers a layer on QoreChain; it does not start validator nodes or produce a separate chain by itself.", fields: [{ key: "layerId", label: "Layer ID", placeholder: "my-sidechain" }, { key: "description", label: "Description", placeholder: "Application sidechain" }] },
  { id: "paychain", label: "Register paychain layer", note: "Registers a payment layer on QoreChain; operation still needs its own nodes and configuration.", fields: [{ key: "layerId", label: "Layer ID", placeholder: "my-paychain" }, { key: "description", label: "Description", placeholder: "Payment layer" }] },
  { id: "rollup", label: "Create RDK rollup", note: "Creation stakes funds and registers a rollup on-chain. A sequencer, data-availability setup, and rollup client are separate operator work.", fields: [{ key: "rollupId", label: "Rollup ID", placeholder: "my-rollup" }, { key: "profile", label: "RDK profile", placeholder: "default", defaultValue: "default" }, { key: "vmType", label: "VM type", placeholder: "evm", defaultValue: "evm" }, { key: "stakeAmount", label: "Stake amount (uqor)", placeholder: "1000000000" }] },
  { id: "light-register", label: "Register light node", note: "Requires an eligible lightnode_operator license. Registration alone does not run a node or earn rewards.", fields: [{ key: "nodeType", label: "Node type", placeholder: "sx or ux", defaultValue: "sx" }, { key: "version", label: "Light-node version", placeholder: "3.1.14" }, { key: "capabilities", label: "Capabilities (comma separated)", placeholder: "headers,proofs", defaultValue: "headers,proofs" }] },
  { id: "light-heartbeat", label: "Light-node heartbeat", note: "Use only after the separately operated node is online and synced.", fields: [] },
  { id: "light-claim", label: "Claim light-node rewards", note: "Requires an active registered node and eligible rewards.", fields: [] },
  { id: "evm-window-open", label: "Open scoped EVM window", note: "Opening replaces the current window. Value is in uqor and includes transfer value plus maximum transaction fees. Limit it to explicit contract addresses.", fields: [{ key: "blocks", label: "Window length (blocks)", placeholder: "1200", defaultValue: "1200" }, { key: "maxTxs", label: "Maximum transactions", placeholder: "5", defaultValue: "5" }, { key: "maxValue", label: "Maximum total outflow (uqor)", placeholder: "5000000", defaultValue: "5000000" }, { key: "allowedTargets", label: "Allowed EVM targets (comma separated)", placeholder: "0x…" }] },
  { id: "evm-window-close", label: "Close EVM window", note: "Closes the current EVM authorization window immediately for this account.", fields: [] },
  { id: "spending-rule", label: "Set smart-account spending rule", note: "Replaces this account's spending-rule list with one uqor rule. Per-transaction and daily amounts use base units.", fields: [{ key: "perTxLimit", label: "Per-transaction limit (uqor)", placeholder: "500000" }, { key: "dailyLimit", label: "Daily limit (uqor)", placeholder: "2000000" }] },
];

function positiveInteger(value: string, label: string): string {
  if (!/^\d+$/.test(value) || BigInt(value) <= 0n) throw new Error(`${label} must be a positive whole number in base units.`);
  return value;
}

export const NativeNetworkOperations: React.FC = () => {
  const { nativeAddress, nativeChainId } = useWallet();
  const [operation, setOperation] = useState<Operation>("amm");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState("");
  const selected = useMemo(() => choices.find((item) => item.id === operation)!, [operation]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setTxHash("");
    setBusy(true);
    try {
      if (!nativeAddress) throw new Error("Connect your QoreX native account first.");
      const value = (key: string) => (values[key] ?? selected.fields.find((field) => field.key === key)?.defaultValue ?? "").trim();
      let message;
      if (operation === "amm") {
        message = msg.amm.swapExactIn({ sender: nativeAddress, poolId: value("poolId"), tokenIn: { denom: value("tokenInDenom"), amount: positiveInteger(value("amount"), "Input amount") }, denomOut: value("denomOut"), minOut: positiveInteger(value("minOut"), "Minimum output") });
      } else if (operation === "ibc") {
        const minutes = Number(value("timeoutMinutes"));
        if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error("IBC timeout must be between 1 and 1,440 minutes.");
        const { MsgTransfer } = await import("cosmjs-types/ibc/applications/transfer/v1/tx");
        message = msg.ibc.transfer(MsgTransfer.fromPartial({ sourcePort: "transfer", sourceChannel: value("channel"), token: { denom: value("denom"), amount: positiveInteger(value("amount"), "IBC amount") }, sender: nativeAddress, receiver: value("receiver"), timeoutHeight: { revisionNumber: 0n, revisionHeight: 0n }, timeoutTimestamp: BigInt(Date.now() + minutes * 60_000) * 1_000_000n, memo: "" }));
      } else if (operation === "delegate") {
        message = msg.staking.delegate({ delegatorAddress: nativeAddress, validatorAddress: value("validator"), amount: { denom: "uqor", amount: positiveInteger(value("amount"), "Delegation amount") } });
      } else if (operation === "tier-lock") {
        const months = Number(value("months"));
        if (![3, 6, 12].includes(months)) throw new Error("Choose a staking-tier term of 3, 6, or 12 months.");
        message = msg.stakingtier.lockDelegation({ delegator: nativeAddress, validator: value("validator"), amount: positiveInteger(value("amount"), "Lock amount"), months });
      } else if (operation === "tier-claim") {
        message = msg.stakingtier.claimBonus({ holder: nativeAddress });
      } else if (operation === "sidechain") {
        message = msg.multilayer.registerSidechain({ creator: nativeAddress, layerId: value("layerId"), description: value("description"), targetBlockTimeMs: "1000", maxTransactionsPerBlock: "1000", minValidators: 1, settlementIntervalBlocks: "100", supportedVmTypes: ["evm"], supportedDomains: [] });
      } else if (operation === "paychain") {
        message = msg.multilayer.registerPaychain({ creator: nativeAddress, layerId: value("layerId"), description: value("description"), maxTransactionsPerBlock: "1000", settlementIntervalBlocks: "100", baseFeeMultiplier: "1" });
      } else if (operation === "rollup") {
        message = msg.rdk.createRollup({ creator: nativeAddress, rollupId: value("rollupId"), profile: value("profile"), vmType: value("vmType"), stakeAmount: positiveInteger(value("stakeAmount"), "Rollup stake"), verificationKey: new Uint8Array(), sequencing: "", executionVm: "", privacy: "" });
      } else if (operation === "light-register") {
        const capabilities = value("capabilities").split(",").map((part) => part.trim()).filter(Boolean);
        message = msg.lightnode.registerLightNode({ operator: nativeAddress, nodeType: value("nodeType"), version: value("version"), capabilities });
      } else if (operation === "light-heartbeat") {
        message = msg.lightnode.heartbeat({ operator: nativeAddress });
      } else if (operation === "light-claim") {
        message = msg.lightnode.claimLightNodeRewards({ operator: nativeAddress });
      } else if (operation === "evm-window-open") {
        const blocks = Number(value("blocks"));
        const maxTxs = Number(value("maxTxs"));
        if (!Number.isSafeInteger(blocks) || blocks < 1 || blocks > 17280) throw new Error("Window length must be between 1 and 17,280 blocks.");
        if (!Number.isSafeInteger(maxTxs) || maxTxs < 1 || maxTxs > 1000) throw new Error("Transaction limit must be between 1 and 1,000.");
        const targets = value("allowedTargets").split(",").map((entry) => entry.trim()).filter(Boolean);
        if (!targets.length || targets.some((entry) => !/^0x[0-9a-fA-F]{40}$/.test(entry))) throw new Error("Enter at least one valid 0x EVM target address to scope this window.");
        message = openEvmWindowMsg({ sender: nativeAddress, blocks, maxTxs, maxValue: positiveInteger(value("maxValue"), "Window value"), allowedTargets: targets });
      } else if (operation === "evm-window-close") {
        message = msg.pqc.closeEvmWindow({ sender: nativeAddress });
      } else if (operation === "spending-rule") {
        message = msg.abstractaccount.updateSpendingRules({ owner: nativeAddress, accountAddress: nativeAddress, rules: [{ id: "qoresentinel-user-limit", perTxLimit: positiveInteger(value("perTxLimit"), "Per-transaction limit"), dailyLimit: positiveInteger(value("dailyLimit"), "Daily limit"), allowedDenoms: ["uqor"], enabled: true, allowedEvmCalls: [], denomLimits: [] }] });
      }
      if (!message || !message.typeUrl) throw new Error("The QoreChain SDK returned an invalid transaction message.");
      const encoded = qorechainRegistry().encodeAsAny(message);
      const result = await broadcastQoreNativeMessage(nativeChainId, nativeAddress, encoded);
      setTxHash(result.txHash);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the QoreChain transaction.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-white"><ArrowLeftRight className="h-5 w-5 text-cyan-400" /> Native network operations</h2>
      <p className="mt-1 text-xs text-slate-400">Builds module transactions with the QoreChain SDK and sends them through QoreX hybrid signing. Every submission opens QoreX for review and approval.</p>
      <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
        <label className="block text-xs text-slate-300">Operation
          <select value={operation} onChange={(event) => { setOperation(event.target.value as Operation); setValues({}); setError(""); setTxHash(""); }} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100">
            {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-amber-200">{selected.note}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {selected.fields.map((field) => <label key={field.key} className="block text-xs text-slate-300">{field.label}
            <input required type={field.type ?? "text"} value={values[field.key] ?? field.defaultValue ?? ""} onChange={(event) => setValues((old) => ({ ...old, [field.key]: event.target.value }))} placeholder={field.placeholder} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100" />
          </label>)}
        </div>
        <button type="submit" disabled={busy || !nativeAddress} className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50">{busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}{busy ? "Waiting for QoreX…" : "Review and submit"}</button>
      </form>
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
      {txHash && <p className="mt-3 break-all text-xs text-emerald-300">Submitted: <a className="underline" href={`https://explore.qore.network/tx/${txHash}`} target="_blank" rel="noreferrer">{txHash}</a></p>}
      {!nativeAddress && <p className="mt-3 text-[11px] text-amber-300">Connect a QoreX native account to enable module transactions.</p>}
    </section>
  );
};
