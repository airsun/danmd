# Checkout Route Decision Matrix

This review is table-heavy on purpose. It should feel like reading an operational document where the table is part of the argument, not a spreadsheet to edit.

## Route Snapshot

The first reading task is staying oriented while comparing routes across columns.

| Route | Region | Health | P95 Latency | Five Minute Errors | Ten Minute Errors | Fallback | Current Action | Operator Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| card-us-east | US East | degraded | 940 ms | 2.8% | 1.9% | card-us-central | shift 20% traffic | Watch authorization retries after the first shift. |
| card-us-central | US Central | normal | 410 ms | 0.5% | 0.6% | card-us-west | accept overflow | Has enough headroom for a partial route move. |
| card-eu-west | EU West | normal | 360 ms | 0.4% | 0.5% | card-eu-north | keep observing | No customer-facing symptom yet. |
| wallet-apac | APAC | warning | 680 ms | 1.3% | 1.1% | wallet-sg | prepare rollback | Session retries are clustering around mobile wallet. |
| bank-debit-us | US | normal | 520 ms | 0.7% | 0.7% | card-us-central | no action | Keep debit stable while card traffic moves. |

## Decision Log

This wider table is useful for checking that focus keeps the first column and header anchored while the reader moves through the matrix.

| Time | Decision | Trigger | Primary Route | Fallback Route | Customer Impact | Owner | Confidence | Next Review |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10:00 | Observe | Baseline stable | card-us-east | card-us-central | none | Checkout Ops | high | 10:05 |
| 10:05 | Shift traffic | Error rate crossed 2% | card-us-east | card-us-central | low | Payments | medium | 10:10 |
| 10:10 | Hold shift | Errors falling | card-us-east | card-us-central | low | Payments | medium | 10:20 |
| 10:20 | Restore gradually | Latency normalized | card-us-east | card-us-central | none | Checkout Ops | medium | 10:30 |
| 10:30 | Close watch | No repeat spikes | card-us-east | card-us-central | none | Incident Lead | high | 11:00 |
| 11:00 | Reopen watch | Wallet retry cluster | wallet-apac | wallet-sg | low | Mobile Wallet | medium | 11:10 |
| 11:10 | Prepare rollback | Retry cluster persists | wallet-apac | wallet-sg | low | Mobile Wallet | medium | 11:20 |
| 11:20 | Roll back wallet | Session failures rising | wallet-apac | wallet-sg | medium | Incident Lead | medium | 11:30 |
| 11:30 | Hold rollback | Failures flatten | wallet-apac | wallet-sg | medium | Incident Lead | medium | 11:45 |
| 11:45 | Restore wallet 10% | Queue clear | wallet-apac | wallet-sg | low | Mobile Wallet | medium | 12:00 |
| 12:00 | Restore wallet 25% | Error rate below 1% | wallet-apac | wallet-sg | low | Mobile Wallet | medium | 12:15 |
| 12:15 | Restore wallet 50% | No new cluster | wallet-apac | wallet-sg | none | Checkout Ops | medium | 12:30 |
| 12:30 | Restore wallet 100% | Baseline restored | wallet-apac | wallet-sg | none | Checkout Ops | high | 13:00 |
| 13:00 | Close wallet watch | No repeat spikes | wallet-apac | wallet-sg | none | Incident Lead | high | 14:00 |
| 14:00 | Observe debit | Debit stable | bank-debit-us | card-us-central | none | Payments | high | 14:30 |
| 14:30 | Keep debit stable | No symptom | bank-debit-us | card-us-central | none | Payments | high | 15:00 |
| 15:00 | Close day watch | All routes stable | all | all | none | Checkout Ops | high | 16:00 |

After reading the tables, the user should be able to return to the surrounding text without losing place.
