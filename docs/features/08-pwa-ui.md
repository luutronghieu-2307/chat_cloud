# Hộp Đen 08 — PWA & Giao Diện Mobile

```mermaid
flowchart LR
    In["Mở Safari / Chrome trên điện thoại → 'Thêm vào màn hình chính'"] --> Box["manifest.ts + layout.tsx (Viewport) + public/icon-*.png"]
    Box --> Out["Icon 'MyCloud' trên màn hình chính + Mở full màn hình + Bàn phím không che ô chat"]
```

## Input / Output Mẫu

| Thành phần | Input / Cấu hình | Output thực tế | Tác dụng |
| :--- | :--- | :--- | :--- |
| [`manifest.ts`](../../src/app/manifest.ts) | `short_name: "MyCloud"`, `display: "standalone"`, `theme_color: "#2563eb"` | `/manifest.webmanifest` | Cho phép cài lên điện thoại như app riêng |
| [`layout.tsx`](../../src/app/layout.tsx) | `interactiveWidget: 'resizes-content'`, `viewportFit: 'cover'`, `maximumScale: 1` | Bàn phím ảo đẩy khung chat lên | Không che ô nhập, không tự zoom iOS |
| [`globals.css`](../../src/app/globals.css) | `overscroll-behavior-y: contain`, CSS Light/Dark | Cuộn mượt theo hệ thống | Chống kéo giật reload nhầm trên mobile |
| `public/icon-*.png` | `192x192`, `512x512`, `180x180` (`apple-touch-icon`) | Icon đám mây xanh bo góc | Hiển thị icon trên iOS, Android & Tab |

**Phụ thuộc:** Thuộc lớp vỏ `src/app/`, không chứa logic nghiệp vụ.
