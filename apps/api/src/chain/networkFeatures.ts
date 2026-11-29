type Probe = { ok: boolean; data?: any; error?: string };

async function readJson(url: string): Promise<Probe> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
    return { ok: true, data: await response.json() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Request failed" };
  }
}

async function evmChainId(rpc: string, expectedChainId: number): Promise<Probe> {
  try {
    const response = await fetch(rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      signal: AbortSignal.timeout(8_000),
    });
    const result = await response.json() as { result?: string };
    const id = Number.parseInt(result.result || "0x0", 16);
    return { ok: response.ok && id === expectedChainId, data: id };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "EVM RPC unavailable" };
  }
}

export const DECLARED_NETWORK_FEATURES = [
  "AMM pools",
  "Asset Kit",
  "Cross-VM, EVM to Native",
  "EVM window (incl. scoped)",
  "Hybrid ML-DSA-87 transactions",
  "IBC via QORel",
  "Light node",
  "MCP server or qore CLI",
  "Approved Native contracts",
  "PQC key registration with proof of possession",

  "QoreScan",
  "QoreSeal and the encryption key registry",
  "RDK rollup",
  "Sidechain or paychain",
  "Sign In With QoreChain",
  "Smart accounts and spending rules",
  "Solidity PQC key status",
  "Solidity PQC signature check",
  "Staking tiers",
  "Test tokens fUSD, fETH, fBTC"
];

export async function getNetworkFeatures(address?: string, chainId = 9800) {
  // Resolve environment configuration at request time. The API loads `.env`
  // after static imports, so module-level reads would otherwise miss it.
  const network = chainId === 9800
    ? {
        name: "QoreChain Diana Testnet",
        rest: process.env.QORECHAIN_TESTNET_REST || process.env.QORECHAIN_REST_URL || process.env.QORE_REST || "https://api-testnet.qore.host",
        evm: process.env.QORECHAIN_TESTNET_EVM_RPC || process.env.QORECHAIN_EVM_RPC || process.env.QORE_EVM_RPC || "https://evm-testnet.qore.host",
      }
    : chainId === 9801
      ? {
          name: "QoreChain Vladi Mainnet",
          rest: process.env.QORECHAIN_MAINNET_REST || "https://api.qore.host",
          evm: process.env.QORECHAIN_MAINNET_EVM_RPC || "https://evm.qore.host",
        }
      : undefined;
  if (!network) throw new Error("Unsupported QoreChain network. Use chain ID 9800 or 9801.");
  const { rest: REST, evm: EVM_RPC } = network;
  const qorelStatusUrl = process.env.QOREL_STATUS_URL;
  const sidechainStatusUrl = process.env.QORE_SIDECHAIN_STATUS_URL;
  const probes = await Promise.all([
    readJson(`${REST}/qorechain/pqc/v1/protocol_features`),
    readJson(`${REST}/qorechain/abstractaccount/v1/config`),
    // Asset Kit status (placeholder – assumes /asset-kit/v1/status exists)
    readJson(`${REST}/asset-kit/v1/status`),
    // MCP server / CLI status (placeholder – assumes /mcp/v1/status exists)
    readJson(`${REST}/mcp/v1/status`),
    readJson(`${REST}/qorescan/v1/status`),
    readJson(`${REST}/qorechain/rdk/v1/params`),
    readJson(`${REST}/qorechain/crossvm/v1/params`),
    readJson(`${REST}/qorechain/stakingtier/v1/params`),
    readJson(`${REST}/qorechain/lightnode/v1/stats`),
    readJson(`${REST}/qorechain/license/v1/holders/lightnode_operator`),
    readJson(`${REST}/cosmos/circuit/v1/disable_list`),
    readJson(`${REST}/cosmos/evm/vm/v1/params`),
    // QoreScan status (placeholder – assumes /qorescan/v1/status exists)
    qorelStatusUrl ? readJson(qorelStatusUrl) : Promise.resolve({ ok: false, error: "QORel status endpoint is not configured." } as Probe),
    sidechainStatusUrl ? readJson(sidechainStatusUrl) : Promise.resolve({ ok: false, error: "Sidechain/paychain status endpoint is not configured." } as Probe),
    readJson(`${REST}/qorechain/amm/v1/pools`),
    readJson(`${REST}/ibc/core/channel/v1/channels`),
    readJson(`${REST}/cosmos/evm/erc20/v1/token_pairs`),
    address ? readJson(`${REST}/qorechain/pqc/v1/account/${encodeURIComponent(address)}`) : Promise.resolve({ ok: false, error: "Connect a QoreChain account to inspect its PQC registration." } as Probe),
    address ? readJson(`${REST}/qorechain/pqc/v1/evm_window/${encodeURIComponent(address)}`) : Promise.resolve({ ok: false, error: "Connect a QoreChain account to inspect its scoped EVM window." } as Probe),
    address ? readJson(`${REST}/qorechain/pqc/v1/kem/${encodeURIComponent(address)}`) : Promise.resolve({ ok: false, error: "Connect a QoreChain account to inspect its QoreSeal registry entry." } as Probe),
    evmChainId(EVM_RPC, chainId),
  ]);
  const [pqc, aa, assetKit, mcp, qorescan, rdk, crossVm, staking, lightStats, lightLicenses, circuit, evmParams, qorel, sidechain, amm, ibc, tokens, account, window, kem, evm] = probes;
  // Provide safe defaults for optional address‑specific probes
  const evmWindow = window ?? { ok: false } as Probe;
  const kemProbe = kem ?? { ok: false } as Probe;
  const hasValue = (probe: Probe, key: string) => Boolean(probe.ok && probe.data && (probe.data[key] === true || probe.data[key] === "true"));
  const poolList = amm.ok ? (Array.isArray(amm.data) ? amm.data : amm.data?.pools) : undefined;
  const channelList = ibc.ok ? (Array.isArray(ibc.data) ? ibc.data : ibc.data?.channels) : undefined;
  const tokenList = tokens.ok ? (Array.isArray(tokens.data) ? tokens.data : tokens.data?.token_pairs) : undefined;
  const disabled = circuit.ok ? (circuit.data?.disabled_messages ?? circuit.data?.disable_list ?? circuit.data?.messages ?? []) : [];
  const crossVmPaused = Array.isArray(disabled) && disabled.some((entry: any) => String(entry?.type_url ?? entry).includes("MsgCrossVMCall"));
  const approvedNative = crossVm.ok ? (crossVm.data?.bridge_allowed_targets ?? crossVm.data?.bridgeAllowedTargets ?? []) : [];
  const precompileList = evmParams.ok ? (evmParams.data?.params?.active_static_precompiles ?? evmParams.data?.active_static_precompiles ?? []) : [];
  const hasPrecompile = (suffix: string) => Array.isArray(precompileList) && precompileList.some((entry: unknown) => String(entry).toLowerCase().endsWith(suffix));
  const item = (id: string, label: string, state: string, detail: string, source?: string) => ({ id, label, state, detail, source });

  return {
    network: { name: network.name, chainId, evmConnected: evm.ok },
    checkedAt: new Date().toISOString(),
    features: [
      item("hybrid-tx", "Hybrid ML-DSA-87 transactions", pqc.ok ? "available" : "unavailable", pqc.ok ? "PQC protocol feature endpoint responds. Wallet signing is required for a transaction." : pqc.error || "PQC feature endpoint unavailable.", "/qorechain/pqc/v1/protocol_features"),
      item("evm-window", "EVM window (including scoped)", evmWindow.ok ? (hasValue(evmWindow, "live") ? "active" : "available") : "needs-account", evmWindow.ok ? JSON.stringify(evmWindow.data).slice(0, 220) : evmWindow.error || "Connect an account to inspect the scoped authorization window.", "/qorechain/pqc/v1/evm_window/{address}"),
      item("pqc-status", "Solidity PQC key status", evmParams.ok ? (hasPrecompile("0a02") ? "available" : "inactive") : "unavailable", evmParams.ok ? `PQC key status precompile is ${hasPrecompile("0a02") ? "active" : "inactive"} on this EVM network.` : evmParams.error || "Could not read active EVM precompiles.", "/cosmos/evm/vm/v1/params · 0x…0A02"),
      item("smart-accounts", "Smart accounts and spending rules", aa.ok && hasValue(aa, "enabled") ? "enabled" : aa.ok ? "disabled" : "unavailable", aa.ok ? `Abstract account module enabled: ${String(aa.data?.enabled ?? "unknown")}. Spending-rule changes require a wallet-signed transaction.` : aa.error || "Abstract account endpoint unavailable.", "/qorechain/abstractaccount/v1/config"),
      item("amm", "AMM pools", amm.ok ? (poolList?.length ? "pools-found" : "no-pools") : "unavailable", amm.ok ? `${poolList?.length ?? "Unknown number of"} pool(s) reported by ${network.name}.` : amm.error || "AMM pool query unavailable.", "/qorechain/amm/v1/pools"),
      item("ibc", "IBC via QORel", ibc.ok ? (channelList?.length ? "channels-found" : "no-channels") : "unavailable", ibc.ok ? `${channelList?.length ?? "Unknown number of"} IBC channel(s) reported. QORel relaying is a separate service.` : ibc.error || "IBC channel query unavailable.", "/ibc/core/channel/v1/channels"),
      item("qorel", "QORel relayer", qorel.ok ? "configured" : "operator-setup", qorel.ok ? "Configured QORel status endpoint responds. This confirms endpoint reachability only; packet relaying and relayer health must be verified in the operator's dashboard." : `${qorel.error || "QORel status unavailable."} Configure QOREL_STATUS_URL for a separately operated relayer; this app does not hold relayer keys or relay packets.`),
      item("rdk", "RDK rollup", rdk.ok ? "available" : "unavailable", rdk.ok ? "RDK parameters are readable from testnet; this does not mean a rollup is deployed by this app." : rdk.error || "RDK parameters unavailable.", "/qorechain/rdk/v1/params"),
      item("light-node", "Light node", lightStats.ok ? "network-visible" : "manual-setup", lightStats.ok ? `Live light-node stats are available; operator licenses: ${lightLicenses.ok ? JSON.stringify(lightLicenses.data).slice(0, 140) : "query unavailable"}. Operating/registering a node remains an operator task.` : `${lightStats.error || "Light-node stats unavailable."} A client must be operated separately and rewards require any applicable license.`, "/qorechain/lightnode/v1/stats · /qorechain/license/v1/holders/lightnode_operator"),
      item("native-contracts", crossVm.ok ? (Array.isArray(approvedNative) && approvedNative.length ? "approved-targets-found" : "no-approved-targets") : "unavailable", crossVm.ok ? `${Array.isArray(approvedNative) ? approvedNative.length : 0} governance-approved cross-VM Native target(s) reported. Contract deployment and allowlisting remain governance controlled.` : crossVm.error || "Could not query cross-VM approved targets.", "/qorechain/crossvm/v1/params"),
      item("asset-kit", "Asset Kit", assetKit.ok ? "available" : "unavailable", assetKit.ok ? "Asset Kit service reachable" : assetKit.error || "Asset Kit status endpoint unavailable.", `${REST}/asset-kit/v1/status`),
      item("pop", "PQC key registration with proof of possession", account.ok ? (hasValue(account, "possession_proven") || hasValue(account, "possessionProven") ? "verified" : hasValue(account, "registered") ? "registered" : "not-registered") : "needs-account", account.ok ? JSON.stringify(account.data).slice(0, 220) : account.error || "Connect an account to check proof-of-possession registration.", "/qorechain/pqc/v1/account/{address}"),
      item("pqc-signature", "Solidity PQC signature check", evmParams.ok ? (hasPrecompile("0a01") ? "available" : "inactive") : "unavailable", evmParams.ok ? `PQC verify precompile is ${hasPrecompile("0a01") ? "active" : "inactive"}; verification requires a signature and contract call.` : evmParams.error || "Could not read active EVM precompiles.", "/cosmos/evm/vm/v1/params · 0x…0A01"),
      item("qoreseal", "QoreSeal and encryption key registry", kemProbe.ok ? "registered-or-queryable" : "needs-account", kemProbe.ok ? `QoreSeal registry responds for this account; local envelope demo available. Production encryption still needs application key lifecycle and recovery design. ${JSON.stringify(kemProbe.data).slice(0, 120)}` : kemProbe.error || "Connect an account to query the KEM registry.", "/qorechain/pqc/v1/kem/{address}"),
      item("staking", "Staking tiers", staking.ok ? "available" : "unavailable", staking.ok ? "Staking-tier parameters are readable. Locking or staking requires an explicit signed transaction." : staking.error || "Staking parameters unavailable.", "/qorechain/stakingtier/v1/params"),
      item("test-tokens", "Test tokens (fUSD, fETH, fBTC)", chainId === 9800 ? (tokens.ok ? "registry-available" : "unavailable") : "testnet-only", chainId === 9800 ? (tokens.ok ? `${tokenList?.length ?? "Token"} token pair(s) found in the EVM registry. These are testnet assets only.` : tokens.error || "EVM token registry unavailable.") : "fUSD, fETH, and fBTC are testnet assets and are not listed as mainnet tokens.", "/cosmos/evm/erc20/v1/token_pairs"),
      item("cross-vm", "Cross-VM EVM to Native", crossVm.ok ? (crossVmPaused ? "paused" : "available") : "unavailable", crossVm.ok ? `Module enabled: ${String(crossVm.data?.enabled ?? "unknown")}; circuit breaker: ${crossVmPaused ? "paused" : "not paused"}; ${Array.isArray(approvedNative) ? approvedNative.length : 0} approved Native target(s). State-changing calls require wallet approval.` : crossVm.error || "Cross-VM parameters unavailable.", "/qorechain/crossvm/v1/params · /cosmos/circuit/v1/disable_list"),
      item("sidechain", "Sidechain or paychain", sidechain.ok ? "configured" : "manual-setup", sidechain.ok ? "Configured sidechain/paychain status endpoint responds. This confirms endpoint reachability only; deployment and node health are managed separately." : `${sidechain.error || "Sidechain/paychain status unavailable."} Deploy and operate it separately, then set QORE_SIDECHAIN_STATUS_URL to expose status here.`),
      item("mcp-cli", "MCP server or Qore CLI", "project-integration", "Project integration helpers and CLI scripts are documented in the repository; they run separately from the web app."),
      item("siwq", "Sign In with QoreChain", "wallet-login-enabled", `Wallet login uses a one-time, five-minute signed challenge bound to the address, origin, and QoreChain chain ID. EVM RPC probe: ${evm.ok ? `connected to chain ${evm.data}` : evm.error || "unavailable"}.`),
      item("qorescan", "QoreScan", "external-tool", "QoreScan is an external explorer/audit tool; use it to independently inspect testnet addresses and transactions."),
    ],
  };
}
