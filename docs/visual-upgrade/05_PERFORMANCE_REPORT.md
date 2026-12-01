# Performance report

Measurements: local Edge headless, DPR 1, 900px viewport height, unthrottled loopback development server, fresh context per width, reduced motion enabled; navigation waits for network idle, then 400ms observation. Same machine and harness for original HEAD rendering and upgraded rendering. These are laboratory observations, influenced by compilation and caching, not field Core Web Vitals or a guarantee. LCP/CLS sampled before the screenshot scroll. INP is not measured by this navigation-only harness and needs a representative interaction/field study.

## Before: homepage
- 375px: LCP 700ms; CLS 0.0300; hero none.
- 390px: LCP 480ms; CLS 0.0002; hero none.
- 768px: LCP 676ms; CLS 0.0001; hero none.
- 1024px: LCP 444ms; CLS 0.0002; hero none.
- 1440px: LCP 388ms; CLS 0.0001; hero none.
- 1920px: LCP 484ms; CLS 0.0001; hero none.

## After: homepage
- 375px: LCP 476ms; CLS 0.0296; hero hero-business-consultation-mobile.webp.
- 390px: LCP 492ms; CLS 0.0002; hero hero-business-consultation-mobile.webp.
- 768px: LCP 428ms; CLS 0.0001; hero hero-business-consultation-768.webp.
- 1024px: LCP 440ms; CLS 0.0002; hero hero-business-consultation-1200.webp.
- 1440px: LCP 428ms; CLS 0.0001; hero hero-business-consultation-1600.webp.
- 1920px: LCP 388ms; CLS 0.0001; hero hero-business-consultation.webp.

31 assets use 122 served variants. Largest desktop hero: 83434 bytes. Mobile uses the separate 768px composition. There is no blanket preload, remote imagery, base64 CSS or new image-delivery JavaScript. All configured sources reserve width/height. Targets remain LCP ≤2500ms, CLS ≤0.1, INP ≤200ms; production field validation is still required.

Raw before/after results and screenshots are included beside this report.
