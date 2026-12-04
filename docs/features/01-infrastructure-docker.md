# Hộp Đen 01 — Hạ Tầng, Docker & Test

```mermaid
flowchart LR
    In["./run.sh hoặc npm run test:coverage"] --> Box["Docker Compose + Vitest + .gitignore"]
    Box --> Out["App localhost:3000 + Coverage >= 90% + Menu [0-7]"]
```

## Input / Output Mẫu

| Hộp đen | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| [`.gitignore`](../../.gitignore) | `.env.local`, `.env`, `.next/` | Bỏ qua khi `git add` | Chặn lộ secret và build artifacts |
| [`vitest.config.ts`](../../vitest.config.ts) | `npm run test:coverage` | `71/71 passed (94.53% lines)` | Test tự động, bắt buộc phủ $\ge 90\%$ |
| [`test/setup.ts`](../../test/setup.ts) | Chạy test trong `jsdom` | Mock `URL.createObjectURL`, tự `cleanup()` | Giả lập Blob URL & dọn DOM |
| [`Dockerfile`](../../Dockerfile) | `--target dev` hoặc `runner` | Image `node:22-alpine` (`appuser`) | Môi trường đồng nhất, chạy non-root |
| [`docker-compose.yml`](../../docker-compose.yml) | `docker compose up --build` | Web `:3000` + `HEALTHCHECK /api/health` | Bật full app chỉ với 1 lệnh |
| [`./run.sh`](../../run.sh) | Nhấn phím `1`..`7` hoặc `0` | `1`: xem log, `3`: chạy test, `7`: tắt | Menu quản trị Docker không cần nhớ lệnh |

**Phụ thuộc:** Không phụ thuộc feature khác (Docker healthcheck gọi `/api/health`).
