# Mô hình 3D cho tính năng thử kính (mức 1)

Thư mục này chứa mô hình `.glb` của từng sản phẩm. **Hiện chưa có mô hình 3D thật nào của sản phẩm OPTIFA**; phần xử lý 3D đã được kiểm tra bằng mô hình thử tạo riêng và không đưa vào dự án. Chỉ thêm mô hình đúng với sản phẩm đang bán (do nhà cung cấp cấp, hoặc quét/dựng từ chính mẫu kính đó).

Sản phẩm chưa có mô hình vẫn dùng chế độ 2D: ảnh phẳng cắt nền đi theo khuôn mặt, **không phải phối cảnh 3D đầy đủ**.

## Quy ước mô hình

| Mục | Yêu cầu |
| --- | --- |
| Định dạng | glTF 2.0, một tệp `.glb`, ảnh texture nhúng bên trong |
| Đơn vị | **milimét** (1 đơn vị = 1 mm). Mặt kính rộng ngoài khoảng 60–260 đơn vị sẽ bị từ chối, ví dụ tệp xuất theo mét |
| Gốc toạ độ | điểm nằm giữa tâm hai tròng, trên mặt phẳng trước của gọng |
| Trục `+X` | sang bên trái của người đeo (bên phải màn hình khi ảnh chưa lật gương) |
| Trục `+Y` | lên trên |
| Trục `+Z` | từ khuôn mặt hướng ra trước (về phía camera) |
| Càng kính | mở sẵn, chạy về `-Z`. Hai càng nằm khoảng `X = ±70…±80`; vành tai ở khoảng `Z = -85…-95`, phần sau đó uốn xuống |
| Nội dung | chỉ có kính. Không kèm đầu người, đèn, camera, nền |
| Nén | **không** dùng Draco, Meshopt hay KTX2 (chưa nạp bộ giải nén) |
| Dung lượng | nên dưới 3 MB, dưới 50.000 tam giác, texture tối đa 1024 px để chạy được trên điện thoại |

Chiều rộng mặt trước thường khoảng `2 × tròng + cầu + 2 × tai gọng`. Ví dụ cỡ `52-18-145` cho mặt trước khoảng 134 mm, càng dài 145 mm.

## Vật liệu

- Dùng vật liệu PBR (metallic/roughness).
- Tách tròng thành mesh riêng, đặt `alphaMode: BLEND`. Gợi ý độ đục (alpha): tròng trong 0,10–0,25; tròng râm 0,60–0,85.
- `KHR_materials_transmission` được tự chuyển thành trong suốt kiểu alpha, vì phía sau tròng là video nằm ngoài cảnh 3D. Nên đặt alpha ngay từ đầu để màu đúng ý.

## Xuất từ Blender

1. Dựng sao cho 1 đơn vị Blender = 1 mm; mặt trước của kính nhìn về hướng `-Y` (thấy chính diện ở *Front view*).
2. Đưa gốc đối tượng về đúng điểm giữa hai tâm tròng, rồi *Object → Apply → All Transforms*.
3. *File → Export → glTF 2.0*, chọn định dạng **glTF Binary (.glb)**, giữ bật **+Y Up**, tắt nén Draco.

## Thêm mô hình cho một sản phẩm

1. Chép tệp vào đây với tên `product-<id>.glb` (`<id>` là `id` trong `js/products-data.js`).
2. Khai báo trong `js/tryon/config.js`, mục `TRYON_PRODUCTS`:

```js
<id>: {
  mode: '3d',
  modelUrl: 'assets/try-on/models/product-<id>.glb',
  frameWidthMm: 134,          // chiều rộng thật của mặt trước
  templeMm: 145,
  lensTint: 'clear',          // 'clear' | 'tinted'
  frameColor: '#222222',
  scale: 1,                   // hiệu chỉnh kích cỡ, thường giữ 1
  offsetMm: { x: 0, y: 0, z: 0 },     // x sang phải màn hình, y lên, z ra phía camera
  rotationDeg: { x: 0, y: 0, z: 0 }   // x dương: mép trên ngả ra trước (độ nghiêng mặt kính)
}
```

3. Nếu sản phẩm đang nằm trong `TRYON_UNSUPPORTED` thì xoá dòng đó.

## Kiểm tra sau khi thêm

Chạy trang qua Live Server hoặc HTTPS, mở **Thử kính** của đúng sản phẩm và xem:

- Nhìn thẳng: tâm tròng ngang tầm đồng tử, cầu kính nằm trên sống mũi, chiều rộng hợp với khuôn mặt.
- Quay trái/phải: càng phía xa khuất sau đầu, càng phía gần chạy về tai.
- Cúi, ngửa, nghiêng đầu, tiến gần, lùi xa: kính không trôi.
- Lệch cao/thấp hoặc sâu/nông: chỉnh `offsetMm.y`, `offsetMm.z` từng 1–2 mm.

Nếu không nạp được, giao diện báo lỗi `model` và không vẽ kính; chi tiết nằm trong Console của trình duyệt.

Phần che khuất (đầu, mũi, tai) là hình khối ước lượng do chương trình tự dựng, không đo từ khuôn mặt thật, nên mép che ở sống mũi và tai có thể lệch vài milimét.
