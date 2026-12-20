# Capital Square Đà Nẵng — sa bàn 3D tương tác (S3 · S4 · C3)

Website bán hàng tĩnh: chọn tòa → chọn tầng → chọn căn trên mô hình 3D.
Stack: Vite 8 · React 19 · TypeScript · three.js + React Three Fiber + drei + postprocessing · zustand · framer-motion · Tailwind v4 (chỉ `@import`, CSS viết tay).

## Lệnh (chạy trong `web/`)

- `npm run dev` — chạy thử (cấu hình sẵn trong `.claude/launch.json`, tên `web`)
- `npm run build` — tsc + build ra `web/dist`
- `node scripts/prepare-plans.mjs` — cắt mặt bằng tầng + nền sa bàn → `public/assets/plans` (cần `source/_pdf/*hi` đã raster từ PDF)
- `node scripts/optimize-renders.mjs` — ảnh `source/*` → WebP 640/1920 + `src/data/renders.json`
- `node --experimental-strip-types scripts/check-hotspots.mjs` — vẽ vùng bấm căn hộ đè lên bản vẽ (`source/_pdf/ov-*.jpg`) để soát độ khớp

## Cấu trúc

- `source/` — tài liệu gốc tải từ Drive (2,6 GB, KHÔNG commit, không đưa vào `public/`)
- `web/src/data/project.ts` — **nguồn dữ liệu duy nhất**: tòa, tầng, căn, toạ độ, vị trí trên khu đất, các tòa bối cảnh
- `web/src/three/` — `Scene` (camera, trời, đèn, nền), `Towers` (khối tòa, đế, mái vòm), `FloorUnits` (căn của tầng đang chọn), `facade` (texture canvas + hình học), `env` (giờ trong ngày)
- `web/src/ui/` — `Chrome` (thanh trên, bảng tòa/tầng/căn), `Plan2D` (mặt bằng SVG), `Gallery`, `Lightbox`

## Quy ước & hằng số hiệu chỉnh

- Khu đất: ảnh tổng thể khung 2000 × 1576 px, `SITE_PX_PER_M = 5.65` (đã sửa từ 4.9 theo `360.jpg` ở gốc dự án = ảnh 360° quy hoạch momento360, có diện tích khối đế + số tầng từng tòa; kiểm chứng: khu đất 6,08 ha so với 6,14 ha, khối đế lệch < 4%; đối chiếu thêm khoảng cách đường thật trên OpenStreetMap), phía trên ảnh = Bắc = −Z. Sông Hàn ở phía Tây.
- Mỗi tòa có khung mặt bằng riêng rộng 2000 px: S3 `pxPerM 30.1`, S4 `27`, C3 `42.6` (tính từ diện tích tim tường ghi trên bản vẽ).
- Mã căn: `<tòa>-<tầng 2 ký tự>.<số căn>`, ví dụ `S3-12A.06A` — **tự đặt**, cần đổi theo bảng hàng thật.
- Tầng căn hộ 5–24, không có tầng 13 (bản vẽ ghi "5-12, 14-24" và "12A"). Tầng 12A: S3 thiếu căn 12, S4 thiếu căn 12B (không gian của CĐT).
- Link chia sẻ: `#toa=S3`, `#toa=S3&tang=12A`, `#can=S3-12A.06A`.

## Dữ liệu là giả định / minh hoạ (phải thay khi có tài liệu)

- `DEMO_STATUS = true`: trạng thái mở bán/giữ chỗ/đã bán sinh ngẫu nhiên ổn định theo mã căn. Có bảng hàng → điền `STATUS_OVERRIDES`, đặt `false`.
- Tòa C3: không có bản vẽ tầng; 9 căn/tầng đọc từ sơ đồ trên mặt bằng tổng thể, dải tầng 5–24 lấy theo S3/S4, chỉ có một con số diện tích mỗi căn.
- Chiều cao tầng (đế 19,4 m / tầng ở 3,3 m), kích thước và vị trí các tòa bối cảnh (`CONTEXT`) là ước lượng.
- Mô tả tầm nhìn (`views`) suy ra từ mặt bằng tổng thể.
- `PROJECT.contact` đang trống → nút gọi hotline không hiện.

## Vị trí tòa, khối đế, tiện ích 3D

- Nguồn đo: `source/phoicanh/Final_TienIch_TopDown_250411.png` (bản dựng nhìn từ trên xuống, thấy mái thật cả 14 tòa). Toạ độ nhập qua `tn(x, y)` trong `project.ts` = pixel của vùng cắt 3300×2850 tại (1100, 850) thu về rộng 2000 px; `GROUND` là vùng ảnh nền (toàn bộ phần bản đồ) trong khung tổng thể.
- `PODIUMS`: đa giác khối đế theo viền trắng trên ảnh. Chung khối đế: Broadway+Hudson, Park+Waterfront, Gateway+Harbor+Peninsula; còn lại mỗi tòa một khối.
- `Amenities.tsx`: khối đế (tường vòm + lam + mái in đúng cảnh quan vườn mái từ ảnh nền), Grand Central Mall, nhà thờ An Hải, bể bơi, cổng âm nhạc, thác nước, cây.
- Cây: `node --experimental-strip-types scripts/detect-trees.mjs` nhận diện tán cây trên ảnh nền → `src/data/trees.json` (chạy lại sau khi đổi ảnh nền / khối đế / vị trí tòa).
- Ghép ảnh 360°: chỉ phần nền trong `SITE_POLY` được vẽ đè lên ảnh thật; cây ngoài ranh bị ẩn.

## Mặt đứng (đọc từ cận cảnh 07.jpg, 02.jpg, 06.jpg) — `facade.ts` + `skin.ts`

- Mỗi tòa = các khối đứng (`bays` trong `project.ts`) ngăn bằng khe bê tông `SLOT`, mép mỗi khối có trụ trắng rộng 1,2 m với LED dọc.
- Mỗi tầng: sàn + lan can đặc trắng bo góc cao `BAND` = 1,05 m (≈ 1/3 tầng) có viền LED, trần ban công màu gỗ (gộp vào hình "trắng" bằng màu đỉnh, không thêm draw call).
- `skin.ts`: texture thân tầng (ốp gỗ ván dọc 0,55 m, cửa sổ khung tối 2 × 3, cửa kính lùa) kèm bản đồ pháp tuyến + nhám/kim loại; penthouse kính đố đồng; `crownGeometry` = mái dốc một chiều có cánh uốn ở khối biên, mái vòm thoải ở khối giữa; khối đế lam champagne hình chạc trong texture + trụ đặc mỗi 5 nhịp.
- Phản chiếu: `RealReflections` trong `Scene.tsx` dùng ảnh 360° thật bản 2K làm `scene.environment` (xoay −90° cho khớp hướng).
- Các hàm texture/crown cũ trong `facade.ts` không còn được gọi.
- Muốn giống tuyệt đối vẫn cần file 3D gốc của kiến trúc sư (SketchUp/Revit/3ds Max → GLB); máy này không có GPU NVIDIA/Blender nên không chạy được AI tạo 3D tại chỗ.

## Nền bản đồ đường phố (mặc định, `time: 'map'`)

- `node --experimental-strip-types scripts/bake-map.mjs` tải ~80 ô OpenStreetMap zoom 18 quanh dự án, ghép thành `public/assets/plans/map.webp` và ghi vùng đặt ảnh vào `src/data/map.json` (m, hệ toạ độ mô hình).
- Mốc khớp: tâm hình bao nhà thờ An Hải trên OSM (16.069196, 108.2298058) ↔ `AMENITY.church.center`; coi Bắc của mặt bằng tổng thể trùng Bắc thật (đường Trần Hưng Đạo lệch < 1°). Chạy lại script sau khi đổi vị trí nhà thờ hoặc `SITE_PX_PER_M`.
- Trên bản đồ chỉ vẽ phần nền dự án trong `SITE_POLY`; cây ngoài ranh ẩn. Phải giữ dòng ghi nguồn "© OpenStreetMap contributors" (`MapCredit`).

## Ảnh 360° thật làm bối cảnh (`src/three/Photo.tsx`)

- Ảnh: `source/panorama/DJI_0141.jpg` (flycam 06.2026, ngay trên công trường) → `node scripts/optimize-pano.mjs <file> site` → `public/assets/pano/site-{2048,4096,8192}.webp`.
- Hiệu chỉnh `PANO`: vị trí flycam = `siteToWorld(780, 651)`, cao 80,7 m (đơn vị mô hình sau khi sửa tỷ lệ), trục ảnh lệch −2,9° so với mặt bằng tổng thể. Cách đo: `node scripts/pano-topdown.mjs` chiếu ảnh từ trên xuống, khớp tâm 3 sàn đang thi công (C4, C6, S3) với tâm tòa trên mặt bằng bằng phép đồng dạng; nhà thờ An Hải lệch ≈ 6 m.
- Shader chiếu ảnh theo tia từ đúng vị trí flycam lên mặt đất + vòm trời → mặt đất đúng chỗ ở mọi góc; vật cao có sẵn (tòa bên cạnh, cẩu) bị bẹt xuống đất khi camera rời xa điểm chụp.
- Chế độ `drone` (nút "Điểm chụp flycam"): camera khoá tại vị trí flycam, chỉ xoay → ảnh và mô hình trùng phối cảnh.
- Chọn bằng nút máy ảnh trên thanh công cụ (mặc định giờ là bản đồ); mặt trời preset `photo` đọc từ ảnh (u ≈ 0.80, cao ≈ 14°).
- Còn 6 ảnh 360° khác trong `source/panorama` (2 ảnh trên sông Hàn) chưa hiệu chỉnh.

## Hiệu năng (đừng phá)

- Không `backdrop-filter` trên canvas; panel dùng nền đặc bán trong suốt.
- Bóng đổ `autoUpdate = false`, chỉ vẽ lại qua `markShadowsDirty()`.
- Mỗi tầng 4 draw call (thân, sàn+trụ gộp, khe tối, LED); hậu kỳ có N8AO (tự tắt trên máy yếu); vật liệu dùng chung, tầng phía trên tầng chọn đổi sang vật liệu "ghost".
- Ở chế độ tầng, phần tháp của mọi tòa khác bị ẩn để không che.
- Khi khung xem trước bị ẩn, rAF bị bóp → màn hình chờ đứng lâu và phép đo fps sai; không phải lỗi ứng dụng.
