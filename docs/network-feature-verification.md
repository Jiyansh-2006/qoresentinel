# Network feature verification

The checklist has **20 entries: 6 marked Verified and 14 marked Declared**. A successful project build verifies that code compiles; it does not prove that a chain module, precompile, contract, relay, or operator is live. The API Network Features panel reports live endpoint observations when the app can reach the configured networks.

## Declared entries

| Feature | Project evidence | What a live Verified result still requires |
| --- | --- | --- |
| AMM pools | Pool query and QoreX swap message builder | Reachable chain endpoint and at least one usable pool; an approved wallet transaction to verify a swap |
| Cross-VM, EVM to Native | Diana bridge call form and native transaction path | Active module, unpaused circuit breaker, approved target, and a successful wallet-approved call |
| EVM window (including scoped) | Wallet-signed open/close messages and account window status query | Connected account, active PQC support, and an observed on-chain window transaction/status |
| IBC via QORel | IBC transfer builder and channel query | Open channel plus a separately operated, healthy QORel relayer and a completed packet |
| Light node | Registration, heartbeat, and reward-claim messages with status queries | Eligible operator/license, running synced client, and chain-confirmed registration/heartbeat |
| Approved Native contracts | Cross-VM allowlist query and call form | Governance-approved target on the selected network and a successful call |
| QoreSeal and encryption key registry | Registry query and local encryption demo | Connected account with a confirmed registry entry; production key lifecycle and recovery are not implemented |
| RDK rollup | RDK parameter query and rollup-creation message builder | Enabled module, approved creation transaction, and independently operated sequencer/data-availability services |
| Sidechain or paychain | Registration messages and optional external status URL | Successful registration plus running sidechain/paychain infrastructure and a health endpoint |
| Sign In With QoreChain | Wallet challenge, signature verification, and session route | Successful end-to-end wallet sign-in against the configured deployed origins |
| Smart accounts and spending rules | Module config query and wallet-signed spending-rule update | Enabled abstract-account module and chain-confirmed rule transaction |
| Solidity PQC key status | Precompile interface, verifier helper, active-precompile monitor | Status precompile active on the target chain and a successful on-chain read |
| Solidity PQC signature check | Precompile interface and verifier helper | Verify precompile active and an on-chain signature verification against a known test vector |
| Staking tiers | Tier parameter query and lock/claim message builders | Active tier module, eligible balance, and chain-confirmed wallet transaction |

## Verification performed

- `npm run build -w @qoresentinel/api` — passed.
- `npm run build -w @qoresentinel/web` — passed; Vite emitted dependency annotation and large-chunk warnings.
- `npm run test:contracts` — passed, 12 tests.
- Direct read-only requests to Diana Testnet REST feature endpoints could not connect from the verification environment. Therefore this run did not establish current live module or operator status.

The checklist's Declared labels should only be changed to Verified after the corresponding live condition above has evidence. In particular, a transaction builder or a reachable module-parameter endpoint alone is not evidence that the whole service is operational.
