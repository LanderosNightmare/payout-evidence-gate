# Reference receipts

Both identifiers below refer to [files.v5](reference/files.v5).

```text
SHA-256    da1738ebf0671971c7fdb4baba57fa1b51ead88c4d997e839531ec73da5db26d
stateRoot  sha256-848bdb225a8d172527126c977f9c82e05c6ea7cfb5741612627bb151c66cb09d
```

Each stored proof contains the parsed CLI verify and cite output. Each decision points to the bundle hash recorded in its proof.

| Query | Bundle | Verify and cite |
|---|---|---|
| outside capital | [qr_d1ba5316cc5641dbb612d06b](reference/boundary.bundle.json) | [allow · record-and-replay](reference/boundary.proof.json) |
| unpaid opportunities | [qr_40aed6d090f04f5780df0743](reference/pipeline.bundle.json) | [allow · record-and-replay](reference/pipeline.proof.json) |
| integer cents | [qr_2417be65ff634b2c8e8ac5c9](reference/precision.bundle.json) | [allow · record-and-replay](reference/precision.proof.json) |
| independent statement | [qr_dc85a4c09c414d68903c5b44](reference/match.bundle.json) | [allow · record-and-replay](reference/match.proof.json) |
| partial refunds | [qr_17ecabd8010f4db1a8695cc5](reference/reversal.bundle.json) | [allow · record-and-replay](reference/reversal.proof.json) |
| withhold totals | [qr_da481b62a0eb4c5190995fc9](reference/outcome.bundle.json) | [allow · record-and-replay](reference/outcome.proof.json) |

## Check one stored receipt

Run from the repository root after installation. Both commands use a local pack file.

```sh
npx --no-install knolo receipt verify reference/match.bundle.json --pack reference/files.v5
npx --no-install knolo receipt cite reference/match.bundle.json --pack reference/files.v5
```

A reviewer can recreate the entire export, verify and cite workflow with `npm run replay`.
