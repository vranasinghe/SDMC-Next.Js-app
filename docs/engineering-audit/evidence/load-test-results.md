| Route | Requests | Concurrency | Status | p50 | p95 | p99 | Max | Throughput |
|---|---|---|---|---|---|---|---|---|
| `/` | 400 | 10 | 200×400 | 257.3 ms | 288.0 ms | 320.2 ms | 331.2 ms | 39 req/s |
| `/services` | 400 | 10 | 200×400 | 240.5 ms | 276.6 ms | 301.8 ms | 305.4 ms | 41 req/s |
| `/services/tax-advisory` | 400 | 10 | 200×400 | 143.9 ms | 165.0 ms | 174.0 ms | 175.6 ms | 70 req/s |
| `/knowledge-centre` | 400 | 10 | 200×400 | 224.9 ms | 267.7 ms | 283.7 ms | 290.3 ms | 44 req/s |
| `/robots.txt` | 400 | 10 | 200×400 | 5.4 ms | 7.3 ms | 8.0 ms | 8.7 ms | 1796 req/s |
| `/services/does-not-exist` | 400 | 10 | 404×400 | 110.6 ms | 128.2 ms | 146.8 ms | 152.3 ms | 89 req/s |
