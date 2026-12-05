# Table Reading Fixtures

These tables cover normal, wide, dense, and long Markdown table reading cases.

## Normal Table

| Area | Signal | Owner | Reading Note |
| --- | --- | --- | --- |
| Checkout | Payment authorization latency | Payments | Watch the route before a timeout storm starts. |
| Cart | Price mismatch | Catalog | Compare only the changed fields. |
| Fulfillment | Inventory hold delay | Supply | Keep the first column visible while scanning rows. |

## Wide Table

| Route | Current Status | Five Minute Error Rate | Ten Minute Error Rate | P95 Latency | Fallback Route | Operator Decision | Risk Note | Next Check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| card-us-east | degraded | 2.8% | 1.9% | 940 ms | card-us-central | shift 20% traffic | Authorization retries are rising. | 10:05 |
| card-eu-west | normal | 0.4% | 0.5% | 360 ms | card-eu-north | keep observing | No customer-facing symptom yet. | 10:15 |
| wallet-apac | warning | 1.3% | 1.1% | 680 ms | wallet-sg | prepare rollback | Session retries are clustering. | 10:10 |

## Dense Table

| Metric | Segment A | Segment B | Segment C | Segment D | Segment E |
| --- | --- | --- | --- | --- | --- |
| Attempts | 12,440 | 8,220 | 5,910 | 3,120 | 1,904 |
| Approvals | 11,830 | 7,714 | 5,610 | 2,946 | 1,770 |
| Soft declines | 282 | 226 | 110 | 74 | 62 |
| Hard declines | 198 | 162 | 80 | 52 | 38 |
| Manual review | 130 | 118 | 110 | 48 | 34 |

## Long Table

| Minute | Card East | Card Central | Wallet APAC | Bank Debit | Note |
| --- | --- | --- | --- | --- | --- |
| 10:00 | normal | normal | normal | normal | Baseline stable. |
| 10:01 | normal | normal | warning | normal | Wallet retry count climbs. |
| 10:02 | normal | normal | warning | normal | No operator action yet. |
| 10:03 | warning | normal | warning | normal | Card East latency rises. |
| 10:04 | warning | normal | degraded | normal | Wallet APAC crosses threshold. |
| 10:05 | degraded | normal | degraded | normal | Prepare route shift. |
| 10:06 | degraded | normal | warning | normal | Shift begins. |
| 10:07 | warning | normal | warning | normal | Errors start falling. |
| 10:08 | warning | normal | normal | normal | Keep watching. |
| 10:09 | normal | normal | normal | normal | Incident window closing. |
| 10:10 | normal | normal | normal | normal | Stable enough to return to text. |
