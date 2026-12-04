# Hộp Đen 06 — Tìm Kiếm & Bộ Lọc Nhanh (`search-filter`)

```mermaid
flowchart LR
    In["Gõ: 'zip' + Chọn Tab: 'file' + [tin chữ, ảnh, source.zip, link]"] --> Box["Debounce 300ms + filterMessages() + SearchBar + FilterTabs"]
    Box --> Out["debouncedKeyword: 'zip' + [source.zip] + '1 kết quả'"]
```

## Input / Output Mẫu

| Hàm / Hook / UI | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `useSearchFilter()` | Gõ `"  backup.zip "` + bấm Tab `'file'` | `{ keyword: "  backup.zip ", debouncedKeyword: "backup.zip", activeTab: "file", isSearchOpen: true }` | Đợi ngừng gõ 300ms mới gọi DB; đóng tìm kiếm tự xóa trắng |
| `filterMessages` | `messages`, `"vercel"`, `'link'` | Chỉ giữ tin có `https://...` chứa chữ `"vercel"` | Lọc nhanh theo tab (`all` / `media` / `file` / `link`) & từ khóa |
| `<SearchBar />` | `keyword="zip"`, `matchCount={3}`, `onChange`, `onClear` | Ô nhập tìm kiếm + nút `X` + nhãn `"3 kết quả"` | Giao diện nhập từ khóa tìm chữ & tên file |
| `<FilterTabs />` | `activeTab="media"`, `onChange={fn}` | 4 tab: `Tất cả` / `Ảnh & Video` / `File` / `Link` | Chuyển nhanh loại tin nhắn muốn xem |

**Phụ thuộc:** Chỉ dùng `@/utils/ut_file` (`hasLinks`). **Export:** `useSearchFilter`, `filterMessages`, `SearchBar`, `FilterTabs`, `FILTER_TABS`, `MessageFilterTab`.
