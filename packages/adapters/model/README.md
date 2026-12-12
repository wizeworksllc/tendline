# Adapter: AI models (AI pack)

`@tendline/adapter-model` · Status: **Contract and a test model.** No real provider yet: one is added once it signs a BAA. Without `MODEL_DRIVER`, the AI pack stays off.

## What it does

`ModelAdapter` for voice-to-note, note checks and referral reading, behind the `ai_pack` flag. Any provider that signs a BAA.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Yes, under a BAA |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
