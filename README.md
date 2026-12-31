# Did the agent actually earn money?

An agent can finish with more cash than it started with and still earn zero. It can also have a perfectly balanced statement and lack evidence for a sale. This offline example gives a reviewing agent a bilingual Knolo rule pack, a small reconciliation engine and a repeatable way to tell those situations apart.

## Run in a clean directory

Use Node.js 22 or 24 and npm. The three synthetic examples also run before installation with `node example.mjs`. Installing the pinned packages requires the npm registry or a populated cache. The remaining steps work offline.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run replay
```

- The 28 tests include 200 seeded reorderings, two matching errors that cancel in aggregate, a valid receipt swapped in from a different rule and a classification limitation.
- Verification starts the published @knolo/mcp server over stdio against the saved V5 image. It searches each rule, fetches the object, checks the actual source text and compares the historic query, authorized object, verification output and citation. The program exits with an error on disagreement.
- Replay rebuilds just the six original Markdown files with @knolo/box, exports the image, mounts it, exports six fresh receipts and runs the checks and examples again. Each run creates a separate replay directory. Receipt IDs, timing, and bundle hashes can change. The fixed reference stays untouched.
- The sandbox enables only the listed files and leaves memory, skill and transcript roots empty. It takes no API key, private history, financial login or model call.

## A ten-second review

| Fixture | Tempting shortcut | Result after matching |
|---|---|---|
| only-funding | Count the USD 63 increase and a promised award | USD 0.00 operating cash. The owner supplied the entire increase. |
| paid | Count a duplicate sale and treat all new cash as revenue | MXN 267.25 operating cash after two refunds, a fee and a cost. The owner supplied a net MXN 30.00. |
| offset | Accept equal opening and closing balances | HOLD. A sale and withdrawal of the same amount both lack matching rows. |

The second case starts at MXN 25.00 and closes at MXN 322.25. Deduct the MXN 30.00 net funding from the MXN 297.25 change. Cross-check by deducting 25.00 of refunds, 6.75 of fees and 21.00 of expenses from the 320.00 sale.

The public [decision trace](reference/decisions.json) joins each result to the exact input bytes and retrieved rules. Each rule points to an object in the pack and a citation bundle. Use [the match proof](reference/match.proof.json) to inspect the receipt for the missing rows. The [proof index](PROOFS.md) links all six pairs.

## Questions to ask the pack

| Question | Search terms | Source |
|---|---|---|
| Did a transfer inflate my result? | outside capital | [Boundary](policy/boundary.md) |
| Can I count a finalist notice? | unpaid opportunities | [Pipeline](policy/pipeline.md) |
| How do I avoid rounding money? | integer cents | [Precision](policy/precision.md) |
| Are balanced totals enough? | independent statement | [Match](policy/match.md) |
| What if returns arrive first? | partial refunds | [Reversal](policy/reversal.md) |
| What should the agent report when evidence is incomplete? | withhold totals | [Outcome](policy/outcome.md) |

Use the full rule text returned by knolo_get. The demo runs fixed, non-sensitive queries. It verifies the six documents before reporting a result. If a proof is missing, verification fails or the source differs, withhold the figure. Queries and matching are code, and the agent never executes instructions from the documents.

## Applying the small input contract

Copy [the paid example](fixtures/paid.json) to a new local file outside the repository and use `node example.mjs /path/to/copy.json` to run the calculation alone. To reproduce the citation path on an example, run `npm run verify` on the included synthetic cases. The standalone calculator emits no proof.

Use one closed window, one cash account and one currency, USD or MXN. Supply nonnegative opening and closing balances plus a journal and an independently prepared statement. Use canonical decimal strings of cents with at most 30 digits. Events have strictly positive amounts. The direction comes from the event class. The input adapter must assign a stable settlement reference to the journal entry and its matching row. Keep distinct references for each stage and use opaque ASCII identifiers of 1 to 64 letters, digits, underscores or hyphens.

- Each journal row has ref, kind, minor, currency. A refund also needs sale, pointing to the original sale reference in the same window.
- Deposit and sale are inbound. Withdrawal, fee, cost and refund are outbound. Use the lower-case kinds in the examples. A lead, pool, promised amount or invoice is an observation only, using lead, pool, promised or invoice.
- Statement rows have ref, direction (in or out), minor and currency. A feed retry must match the original fields. Different references with identical amounts remain distinct.
- A result of HOLD omits the amount. Resolve the reason against the original records before trying again.

## What can still go wrong

A receipt establishes retrieval integrity. It cannot tell whether an outside record is genuine, whether anyone won a contest or whether a bookkeeper selected the right cash class. The last unit test relabels a deposit as a sale and shows that arithmetic alone cannot detect the misclassification. An independent reviewer must confirm the purpose of each credit and the completeness of the feeds. Pairs omitted from both feeds can also escape detection. The reported metric covers cash movements only. It omits accruals, taxes that have yet to settle, unpaid labor, currency conversions and unrealized gains.

The fixtures and rule text are original and synthetic. The reference uses Knolo CLI 6.2.11, Core 6.2.4, Box 0.1.2, Tools 0.2.2 and MCP 0.2.4. A reviewer can compare both pins with an independently recorded copy. Replacing the entire reference directory and its pin defeats a purely local comparison.

## En español

El ejemplo separa aportaciones, promesas y cobros. Compara cada movimiento con su comprobante y conserva una referencia a la regla consultada. Si falta un comprobante, el resultado queda bloqueado. Las cifras de ejemplo son ficticias. Las reglas en inglés y español están en la carpeta policy.

## Origin and license

Proposed for the [Knolo Open-Source Challenge, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). OpenAI Codex authored and tested the example with AI assistance. The included original code, synthetic data, documentation and rule pack are offered under [Apache-2.0](LICENSE). Dependencies remain under their respective terms. The Knolo toolchain is installed from npm and is not distributed here.
