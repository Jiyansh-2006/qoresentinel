# QoreChain integrations

QoreSentinel is TypeScript-first. The QoreChain additions are wired into the existing React web app and Express API:

| Integration | Where it is used |
| --- | --- |
| `@qorechain/sdk` | API account derivation, chain status, scoped EVM windows, PQC status, ML-DSA proof-of-possession creation and verification, and Qore-native signing. |
| `@qorechain/evm` | Diana Testnet chain configuration for viem grant calls. |
| `@qorechain/react` | Web provider and PQC account-status hook. |
| `@qorechain/svm` | Read-only SVM endpoint health check (confirmed slot); this app does not submit SVM transactions. |
| `@qorechain/qorex-types` | Existing QoreX provider typing and native wallet transaction integration. |
| `create-qorechain-dapp` | CLI scaffold available as `npm run scaffold:qorechain -- <name> --template fullstack-web --no-install`. |

## Sign In with QoreChain

The login page supports QoreX wallet sign-in. The API issues a one-time five-minute challenge bound to the requesting allowed origin, wallet address, and selected Diana/Vladi chain ID. It verifies the EIP-191 signature server-side, consumes the nonce before verification completes, and creates an HttpOnly session for the wallet account. The signed message says it does not authorize a transaction. Set `APP_ORIGINS` to the exact deployed web origins.

The Ecosystem page submits EVM-to-Native calls through the Diana bridge precompile using the connected QoreX wallet. It also opens/closes scoped EVM windows and configures account spending rules through QoreX native signing. Calls are restricted to Diana Testnet, reviewed in the wallet, and subject to the chain's governance allowlist.

The Native Network Operations panel composes AMM swaps, IBC transfers, staking and staking-tier messages, sidechain/paychain registration, RDK rollup creation, light-node registration/heartbeat/reward claims, scoped EVM-window open/close, and smart-account spending-rule updates with `@qorechain/sdk`. QoreX adds the native hybrid signature and broadcasts only after the user approves. These messages can still fail chain-side validation (for example, a missing light-node license, unavailable module, closed channel, or insufficient stake); IBC packet delivery also needs an independently operated QORel relayer.

## Solidity PQC verification

`contracts/contracts/interfaces/IQorePQC.sol` describes the QoreChain PQC Verify and Key Status precompiles. `contracts/contracts/PQCVerifier.sol` checks return data before decoding so an inactive precompile (which can return empty bytes successfully) cannot be mistaken for a valid response. These precompiles are governance-activated per network; check the active precompile list before deploying or relying on this helper. GrantVault payout authorization remains separate and is not silently changed to require an end-user ML-DSA signature.

## PQC key registration

PQC registration is performed by QoreX as part of an explicitly approved native wallet transaction. The app reads account registration and possession-proof status from Diana Testnet; it does not need to hold a wallet recovery phrase to open an EVM window or set spending rules.

QoreX native wallet registration is initiated by the wallet when the user approves a native transaction. The Security page reports the connected account's on-chain registration and proof status. No wallet action or paid on-chain transaction is performed just by loading the page.

## Networks and boundaries

- The wallet network selector and Network Features panel support QoreChain Diana Testnet (`9800`) and Vladi Mainnet (`9801`); the panel probes the selected network's REST and EVM endpoints. Mainnet endpoint overrides are `QORECHAIN_MAINNET_REST` and `QORECHAIN_MAINNET_EVM_RPC`.
- EVM grant execution remains configured for Diana Testnet (`9800`); mainnet wallet connectivity does not automatically move grant payouts to mainnet.
- The SVM integration has testnet and mainnet read-only endpoints and only reads a confirmed slot because public SVM transaction submission is disabled.
- QORel and sidechain/paychain remain separately operated services. Their optional status URLs show endpoint reachability only, not a live relay or deployed sidechain.
- QoreX transfers still require the connected user's explicit wallet approval.
- The scaffold command generates a separate starter project; it does not overwrite QoreSentinel.

After installing dependencies, build all TypeScript workspaces with `npm run build`.
