// Cấu hình thử kính trực tuyến (Virtual Try-On) của OPTIFA.
//
// mode '2d': ảnh PNG nền trong suốt cắt từ ảnh chính diện của đúng sản phẩm. Đây là ảnh phẳng
//            bám theo khuôn mặt, KHÔNG phải mô hình 3D đầy đủ.
//
// Thêm hoặc thay ảnh PNG (mức 2D):
//   1. Dùng ảnh chụp thẳng chính diện, xoá nền, tròng kính trong suốt hoặc bán trong suốt,
//      bỏ phần càng thò ra sau, rộng tối đa khoảng 1000 px.
//   2. Lưu thành assets/try-on/images/product-<id>.png.
//   3. Thêm mục theo mẫu bên dưới: imageWidth/imageHeight là kích thước ảnh (px);
//      frameBox là khung bao mặt trước gọng (px); anchor là điểm giữa hai tròng, ngang tâm tròng (px);
//      frameWidthMm là bề rộng thật của mặt trước (mm); templeMm là chiều dài càng (mm).
//   4. Xoá id đó khỏi TRYON_UNSUPPORTED.
//
// Thêm mô hình 3D: đặt tệp assets/try-on/models/product-<id>.glb (quy ước trục và đơn vị xem
// assets/try-on/models/README.md), đổi mode thành '3d' và thêm
// modelUrl: 'assets/try-on/models/product-<id>.glb'.
//
// Tinh chỉnh từng sản phẩm: scale (phóng to/thu nhỏ), offsetMm (x sang phải, y lên trên,
// z về phía máy ảnh), rotationDeg (xoay theo từng trục).

export const TRYON_PRODUCTS = {
  // AMO82110_C3.CS | KÍNH MÁT UNISEX AMO AMO82110 C3
  2: {
    mode: '2d', image: 'assets/try-on/images/product-2.png',
    imageWidth: 646, imageHeight: 238,
    frameBox: { x: 4, y: 5, width: 638, height: 229 },
    anchor: { x: 323.2, y: 117.4 },
    frameWidthMm: 146.8, templeMm: 148,
    lensTint: 'tinted', frameColor: '#8d878a',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // MS3072_A20.CS | Kính Mát Unisex MOLSION MS3072 A20
  3: {
    mode: '2d', image: 'assets/try-on/images/product-3.png',
    imageWidth: 679, imageHeight: 238,
    frameBox: { x: 5, y: 4, width: 670, height: 231 },
    anchor: { x: 339.3, y: 114.8 },
    frameWidthMm: 144.8, templeMm: 150,
    lensTint: 'tinted', frameColor: '#847856',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO82098_C3.CS | KÍNH MÁT UNISEX AMO AMO82098 C3
  4: {
    mode: '2d', image: 'assets/try-on/images/product-4.png',
    imageWidth: 676, imageHeight: 197,
    frameBox: { x: 4, y: 4, width: 668, height: 189 },
    anchor: { x: 338.3, y: 96.9 },
    frameWidthMm: 142, templeMm: 142,
    lensTint: 'tinted', frameColor: '#afa8a9',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // MJ3055_B12.C | Gọng Kính Unisex MOLSION MJ3055 B12
  5: {
    mode: '2d', image: 'assets/try-on/images/product-5.png',
    imageWidth: 673, imageHeight: 248,
    frameBox: { x: 5, y: 4, width: 664, height: 240 },
    anchor: { x: 336.6, y: 120.2 },
    frameWidthMm: 143.1, templeMm: 148,
    lensTint: 'clear', frameColor: '#e0e0dd',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34611_C1.C | Gọng Kính Unisex ANCCI AC34611 C1
  6: {
    mode: '2d', image: 'assets/try-on/images/product-6.png',
    imageWidth: 791, imageHeight: 281,
    frameBox: { x: 4, y: 4, width: 783, height: 274 },
    anchor: { x: 394.6, y: 130.9 },
    frameWidthMm: 142, templeMm: 145,
    lensTint: 'clear', frameColor: '#2d2e32',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC33408_C1.CS | Kính Mát Nữ ANCCI AC33408 C1
  7: {
    mode: '2d', image: 'assets/try-on/images/product-7.png',
    imageWidth: 720, imageHeight: 243,
    frameBox: { x: 4, y: 4, width: 711, height: 234 },
    anchor: { x: 359, y: 123.2 },
    frameWidthMm: 143.3, templeMm: 145,
    lensTint: 'tinted', frameColor: '#26262a',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34603_C3.C | Gọng Kính Nữ ANCCI AC34603 C3
  8: {
    mode: '2d', image: 'assets/try-on/images/product-8.png',
    imageWidth: 717, imageHeight: 240,
    frameBox: { x: 4, y: 4, width: 710, height: 232 },
    anchor: { x: 358.3, y: 109.3 },
    frameWidthMm: 142, templeMm: 145,
    lensTint: 'clear', frameColor: '#f5f6f9',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34222_C1.C | Gọng Kính Unisex ANCCI AC34222 C1
  9: {
    mode: '2d', image: 'assets/try-on/images/product-9.png',
    imageWidth: 731, imageHeight: 254,
    frameBox: { x: 4, y: 5, width: 723, height: 245 },
    anchor: { x: 363.3, y: 117 },
    frameWidthMm: 141.4, templeMm: 145,
    lensTint: 'clear', frameColor: '#666566',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // MS3069_A16.CS | Kính Mát Unisex MOLSION MS3069 A16
  10: {
    mode: '2d', image: 'assets/try-on/images/product-10.png',
    imageWidth: 676, imageHeight: 212,
    frameBox: { x: 5, y: 5, width: 666, height: 202 },
    anchor: { x: 338.6, y: 102.1 },
    frameWidthMm: 144.5, templeMm: 150,
    lensTint: 'tinted', frameColor: '#0d0c0b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BH5012_B10.C | Gọng Kính Nữ BOLON BH5012 B10
  11: {
    mode: '2d', image: 'assets/try-on/images/product-11.png',
    imageWidth: 670, imageHeight: 247,
    frameBox: { x: 4, y: 4, width: 661, height: 238 },
    anchor: { x: 334.8, y: 114.3 },
    frameWidthMm: 134.6, templeMm: 148,
    lensTint: 'clear', frameColor: '#26262b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34601_C1.C | Gọng Kính Unisex ANCCI AC34601 C1
  12: {
    mode: '2d', image: 'assets/try-on/images/product-12.png',
    imageWidth: 727, imageHeight: 254,
    frameBox: { x: 4, y: 4, width: 719, height: 245 },
    anchor: { x: 362.9, y: 118.5 },
    frameWidthMm: 137.6, templeMm: 145,
    lensTint: 'clear', frameColor: '#313134',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO52401_C3.CS | KÍNH MÁT NỮ AMO AMO52401 C3
  13: {
    mode: '2d', image: 'assets/try-on/images/product-13.png',
    imageWidth: 520, imageHeight: 165,
    frameBox: { x: 4, y: 4, width: 512, height: 157 },
    anchor: { x: 255.8, y: 84 },
    frameWidthMm: 144.9, templeMm: 147,
    lensTint: 'tinted', frameColor: '#c3bab2',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // MS5057_A20.CS | Kính Mát Unisex MOLSION MS5057 A20
  14: {
    mode: '2d', image: 'assets/try-on/images/product-14.png',
    imageWidth: 855, imageHeight: 311,
    frameBox: { x: 3, y: 4, width: 847, height: 303 },
    anchor: { x: 427.4, y: 146.7 },
    frameWidthMm: 146.7, templeMm: 150,
    lensTint: 'tinted', frameColor: '#5a4c32',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO82148_C1.CS | KÍNH MÁT UNISEX AMO AMO82148 C1
  16: {
    mode: '2d', image: 'assets/try-on/images/product-16.png',
    imageWidth: 650, imageHeight: 229,
    frameBox: { x: 4, y: 4, width: 642, height: 221 },
    anchor: { x: 324.6, y: 111 },
    frameWidthMm: 137.4, templeMm: 138,
    lensTint: 'tinted', frameColor: '#2f3035',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO52402_C3.CS | KÍNH MÁT NỮ AMO AMO52402 C3
  17: {
    mode: '2d', image: 'assets/try-on/images/product-17.png',
    imageWidth: 582, imageHeight: 216,
    frameBox: { x: 4, y: 5, width: 574, height: 208 },
    anchor: { x: 285.1, y: 105 },
    frameWidthMm: 140.3, templeMm: 147,
    lensTint: 'tinted', frameColor: '#9d8d7e',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO82106_C3.CS | KÍNH MÁT UNISEX AMO AMO82106 C3
  18: {
    mode: '2d', image: 'assets/try-on/images/product-18.png',
    imageWidth: 670, imageHeight: 199,
    frameBox: { x: 5, y: 6, width: 660, height: 189 },
    anchor: { x: 334.6, y: 96.6 },
    frameWidthMm: 146.4, templeMm: 150,
    lensTint: 'tinted', frameColor: '#e1d3c6',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // TH1876_807.C | Gọng Kính Nam TOMMY HILFIGER TH1876 807
  19: {
    mode: '2d', image: 'assets/try-on/images/product-19.png',
    imageWidth: 727, imageHeight: 252,
    frameBox: { x: 5, y: 4, width: 717, height: 243 },
    anchor: { x: 363.6, y: 116.7 },
    frameWidthMm: 139.6, templeMm: 145,
    lensTint: 'clear', frameColor: '#2c2c2c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO82098_C4.CS | KÍNH MÁT UNISEX AMO AMO82098 C4
  20: {
    mode: '2d', image: 'assets/try-on/images/product-20.png',
    imageWidth: 676, imageHeight: 196,
    frameBox: { x: 4, y: 4, width: 667, height: 188 },
    anchor: { x: 339.8, y: 94.9 },
    frameWidthMm: 142, templeMm: 142,
    lensTint: 'tinted', frameColor: '#dcd7d1',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7012_A93.CS | KÍNH MÁT NỮ BOLON BX7012 A93
  21: {
    mode: '2d', image: 'assets/try-on/images/product-21.png',
    imageWidth: 645, imageHeight: 183,
    frameBox: { x: 4, y: 4, width: 637, height: 176 },
    anchor: { x: 321.8, y: 84.7 },
    frameWidthMm: 141.8, templeMm: 148,
    lensTint: 'tinted', frameColor: '#c8c5c4',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7012_A32.CS | KÍNH MÁT NỮ BOLON BX7012 A32
  22: {
    mode: '2d', image: 'assets/try-on/images/product-22.png',
    imageWidth: 644, imageHeight: 183,
    frameBox: { x: 5, y: 4, width: 634, height: 176 },
    anchor: { x: 321.3, y: 84.7 },
    frameWidthMm: 141.2, templeMm: 148,
    lensTint: 'tinted', frameColor: '#bfa78e',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7012_A31.CS | KÍNH MÁT NỮ BOLON BX7012 A31
  23: {
    mode: '2d', image: 'assets/try-on/images/product-23.png',
    imageWidth: 644, imageHeight: 182,
    frameBox: { x: 5, y: 4, width: 634, height: 175 },
    anchor: { x: 321.3, y: 84.2 },
    frameWidthMm: 141.2, templeMm: 148,
    lensTint: 'tinted', frameColor: '#c0a890',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7010_A68.CS | KÍNH MÁT NỮ BOLON BX7010 A68
  24: {
    mode: '2d', image: 'assets/try-on/images/product-24.png',
    imageWidth: 658, imageHeight: 210,
    frameBox: { x: 4, y: 4, width: 649, height: 203 },
    anchor: { x: 328.3, y: 97.5 },
    frameWidthMm: 138.6, templeMm: 148,
    lensTint: 'tinted', frameColor: '#d8ceac',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7010_A63.CS | KÍNH MÁT NỮ BOLON BX7010 A63
  25: {
    mode: '2d', image: 'assets/try-on/images/product-25.png',
    imageWidth: 658, imageHeight: 211,
    frameBox: { x: 4, y: 4, width: 649, height: 203 },
    anchor: { x: 328.8, y: 96.5 },
    frameWidthMm: 138.6, templeMm: 148,
    lensTint: 'tinted', frameColor: '#dcceae',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7010_A60.CS | KÍNH MÁT NỮ BOLON BX7010 A60
  26: {
    mode: '2d', image: 'assets/try-on/images/product-26.png',
    imageWidth: 637, imageHeight: 204,
    frameBox: { x: 4, y: 4, width: 629, height: 197 },
    anchor: { x: 317.8, y: 94.1 },
    frameWidthMm: 139, templeMm: 148,
    lensTint: 'tinted', frameColor: '#d9ceb0',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7010_A32.CS | KÍNH MÁT NỮ BOLON BX7010 A32
  27: {
    mode: '2d', image: 'assets/try-on/images/product-27.png',
    imageWidth: 651, imageHeight: 209,
    frameBox: { x: 4, y: 5, width: 644, height: 201 },
    anchor: { x: 325.8, y: 97.4 },
    frameWidthMm: 139.4, templeMm: 148,
    lensTint: 'tinted', frameColor: '#dac4b0',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BX7009_A66.CS | KÍNH MÁT NỮ BOLON BX7009 A66
  28: {
    mode: '2d', image: 'assets/try-on/images/product-28.png',
    imageWidth: 663, imageHeight: 187,
    frameBox: { x: 4, y: 3, width: 655, height: 180 },
    anchor: { x: 331.3, y: 86.1 },
    frameWidthMm: 140, templeMm: 148,
    lensTint: 'tinted', frameColor: '#aa9871',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0MU02WVF_16K1O150.I | GỌNG KÍNH NỮ MIU MIU 0MU02WVF 16K1O150
  29: {
    mode: '2d', image: 'assets/try-on/images/product-29.png',
    imageWidth: 534, imageHeight: 185,
    frameBox: { x: 4, y: 4, width: 527, height: 178 },
    anchor: { x: 266.8, y: 87 },
    frameWidthMm: 135.2, templeMm: 140,
    lensTint: 'clear', frameColor: '#414041',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0PR02ZSF_1AB03R54.IS | KÍNH MÁT NAM PRADA 0PR02ZSF 1AB03R54
  30: {
    mode: '2d', image: 'assets/try-on/images/product-30.png',
    imageWidth: 638, imageHeight: 217,
    frameBox: { x: 4, y: 4, width: 631, height: 210 },
    anchor: { x: 318.9, y: 104.2 },
    frameWidthMm: 143, templeMm: 140,
    lensTint: 'tinted', frameColor: '#212121',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0PR17WSF_19Z1I051.IS | KÍNH MÁT NỮ PRADA 0PR17WSF 19Z1I051
  31: {
    mode: '2d', image: 'assets/try-on/images/product-31.png',
    imageWidth: 592, imageHeight: 181,
    frameBox: { x: 4, y: 3, width: 584, height: 174 },
    anchor: { x: 295.8, y: 87.3 },
    frameWidthMm: 142, templeMm: 145,
    lensTint: 'tinted', frameColor: '#49472b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0SK6006_10018754.CS | KÍNH MÁT UNISEX SWAROVSKI 0SK6006 10018754
  32: {
    mode: '2d', image: 'assets/try-on/images/product-32.png',
    imageWidth: 583, imageHeight: 185,
    frameBox: { x: 3, y: 5, width: 576, height: 177 },
    anchor: { x: 290.8, y: 92.4 },
    frameWidthMm: 144, templeMm: 140,
    lensTint: 'tinted', frameColor: '#4b4d4b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO62614_C2.CS | KÍNH MÁT NỮ AMO AMO62614 C2
  33: {
    mode: '2d', image: 'assets/try-on/images/product-33.png',
    imageWidth: 614, imageHeight: 198,
    frameBox: { x: 4, y: 4, width: 606, height: 190 },
    anchor: { x: 305.6, y: 93.3 },
    frameWidthMm: 132.7, templeMm: 146,
    lensTint: 'tinted', frameColor: '#373436',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO62614_C1.CS | KÍNH MÁT NỮ AMO AMO62614 C1
  34: {
    mode: '2d', image: 'assets/try-on/images/product-34.png',
    imageWidth: 609, imageHeight: 199,
    frameBox: { x: 4, y: 4, width: 601, height: 191 },
    anchor: { x: 305.2, y: 92.6 },
    frameWidthMm: 134, templeMm: 146,
    lensTint: 'tinted', frameColor: '#2c2c2f',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BL6102_A91.CS | Kính Mát Nam BOLON BL6102 A91
  37: {
    mode: '2d', image: 'assets/try-on/images/product-37.png',
    imageWidth: 660, imageHeight: 266,
    frameBox: { x: 4, y: 5, width: 652, height: 257 },
    anchor: { x: 333.6, y: 118.7 },
    frameWidthMm: 142, templeMm: 150,
    lensTint: 'tinted', frameColor: '#d4d3d3',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BL8087_C70.CS | Kính Mát Nam BOLON BL8087 C70
  38: {
    mode: '2d', image: 'assets/try-on/images/product-38.png',
    imageWidth: 675, imageHeight: 259,
    frameBox: { x: 4, y: 4, width: 666, height: 251 },
    anchor: { x: 335.1, y: 112.5 },
    frameWidthMm: 144.3, templeMm: 150,
    lensTint: 'tinted', frameColor: '#858da0',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0OO9208_92085138.US | KÍNH MÁT NAM OAKLEY 0OO9208 92085138
  39: {
    mode: '2d', image: 'assets/try-on/images/product-39.png',
    imageWidth: 586, imageHeight: 201,
    frameBox: { x: 4, y: 3, width: 579, height: 194 },
    anchor: { x: 292.8, y: 91 },
    frameWidthMm: 138, templeMm: 128,
    lensTint: 'tinted', frameColor: '#3b3b3b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RB3025_001/5862.IS | Kính Mát Nam RAYBAN 0RB3025 0015862
  42: {
    mode: '2d', image: 'assets/try-on/images/product-42.png',
    imageWidth: 711, imageHeight: 271,
    frameBox: { x: 5, y: 4, width: 700, height: 262 },
    anchor: { x: 353.6, y: 117.8 },
    frameWidthMm: 147.6, templeMm: 140,
    lensTint: 'tinted', frameColor: '#c0b08a',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RB4428F_66757156.CS | Kính Mát Nam RAYBAN 0RB4428F 66757156
  43: {
    mode: '2d', image: 'assets/try-on/images/product-43.png',
    imageWidth: 662, imageHeight: 225,
    frameBox: { x: 3, y: 4, width: 656, height: 218 },
    anchor: { x: 330.8, y: 111.3 },
    frameWidthMm: 150.6, templeMm: 145,
    lensTint: 'tinted', frameColor: '#686464',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RB4428F_894/5756.CS | Kính Mát Nam RAYBAN 0RB4428F 8945756
  44: {
    mode: '2d', image: 'assets/try-on/images/product-44.png',
    imageWidth: 738, imageHeight: 244,
    frameBox: { x: 4, y: 3, width: 730, height: 238 },
    anchor: { x: 369, y: 119.6 },
    frameWidthMm: 149.5, templeMm: 145,
    lensTint: 'tinted', frameColor: '#3b3432',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BL3085_C11.CS | Kính Mát Nữ BOLON BL3085 C11
  46: {
    mode: '2d', image: 'assets/try-on/images/product-46.png',
    imageWidth: 711, imageHeight: 312,
    frameBox: { x: 4, y: 4, width: 701, height: 305 },
    anchor: { x: 354.8, y: 148.6 },
    frameWidthMm: 142.1, templeMm: 150,
    lensTint: 'tinted', frameColor: '#111210',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RB3749_001/5158.CS | KÍNH MÁT UNISEX RAYBAN 0RB3749 001/5158
  47: {
    mode: '2d', image: 'assets/try-on/images/product-47.png',
    imageWidth: 646, imageHeight: 182,
    frameBox: { x: 4, y: 4, width: 637, height: 174 },
    anchor: { x: 322.8, y: 83.6 },
    frameWidthMm: 144.9, templeMm: 145,
    lensTint: 'tinted', frameColor: '#ccb68c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AMO038_C1.CS | Kính Mát Unisex A-MO AMO038 C1
  48: {
    mode: '2d', image: 'assets/try-on/images/product-48.png',
    imageWidth: 662, imageHeight: 262,
    frameBox: { x: 4, y: 4, width: 654, height: 254 },
    anchor: { x: 330.5, y: 126 },
    frameWidthMm: 137.1, templeMm: 145,
    lensTint: 'tinted', frameColor: '#1d2029',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // A53600_C1.CS | KÍNH MÁT UNISEX AMO A53600 C1
  53: {
    mode: '2d', image: 'assets/try-on/images/product-53.png',
    imageWidth: 566, imageHeight: 220,
    frameBox: { x: 4, y: 4, width: 558, height: 212 },
    anchor: { x: 286.1, y: 103.1 },
    frameWidthMm: 144.4, templeMm: 127,
    lensTint: 'tinted', frameColor: '#262627',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // A53600_C6.CS | KÍNH MÁT UNISEX AMO A53600 C6
  54: {
    mode: '2d', image: 'assets/try-on/images/product-54.png',
    imageWidth: 606, imageHeight: 226,
    frameBox: { x: 4, y: 4, width: 598, height: 218 },
    anchor: { x: 307.2, y: 102.8 },
    frameWidthMm: 142.6, templeMm: 127,
    lensTint: 'tinted', frameColor: '#e0dfe0',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // BJ5176_B10.C | Gọng Kính Nam BOLON BJ5176 B10
  55: {
    mode: '2d', image: 'assets/try-on/images/product-55.png',
    imageWidth: 847, imageHeight: 289,
    frameBox: { x: 4, y: 4, width: 839, height: 280 },
    anchor: { x: 423.3, y: 135.9 },
    frameWidthMm: 141.2, templeMm: 148,
    lensTint: 'clear', frameColor: '#2d2d2d',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RX3717V_250954.C | Gọng Kính Unisex RAYBAN 0RX3717V 250954
  56: {
    mode: '2d', image: 'assets/try-on/images/product-56.png',
    imageWidth: 666, imageHeight: 187,
    frameBox: { x: 3, y: 3, width: 659, height: 180 },
    anchor: { x: 332.8, y: 86.7 },
    frameWidthMm: 137.7, templeMm: 140,
    lensTint: 'clear', frameColor: '#2c2c2c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RX3717V_250957.C | Gọng Kính Unisex RAYBAN 0RX3717V 250957
  57: {
    mode: '2d', image: 'assets/try-on/images/product-57.png',
    imageWidth: 662, imageHeight: 183,
    frameBox: { x: 3, y: 3, width: 655, height: 177 },
    anchor: { x: 330.8, y: 84.8 },
    frameWidthMm: 143.5, templeMm: 145,
    lensTint: 'clear', frameColor: '#2c2c2c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RX8774D_102955.C | Gọng Kính Unisex RAYBAN 0RX8774D 102955
  58: {
    mode: '2d', image: 'assets/try-on/images/product-58.png',
    imageWidth: 674, imageHeight: 172,
    frameBox: { x: 5, y: 4, width: 664, height: 164 },
    anchor: { x: 336.8, y: 84.6 },
    frameWidthMm: 141.2, templeMm: 140,
    lensTint: 'clear', frameColor: '#b4b4b4',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // 0RX8774D_123955.C | Gọng Kính Unisex RAYBAN 0RX8774D 123955
  59: {
    mode: '2d', image: 'assets/try-on/images/product-59.png',
    imageWidth: 660, imageHeight: 166,
    frameBox: { x: 5, y: 3, width: 651, height: 160 },
    anchor: { x: 330, y: 81.5 },
    frameWidthMm: 141.3, templeMm: 140,
    lensTint: 'clear', frameColor: '#3d3c43',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34218_C1.C | Gọng Kính Unisex ANCCI AC34218 C1
  60: {
    mode: '2d', image: 'assets/try-on/images/product-60.png',
    imageWidth: 745, imageHeight: 262,
    frameBox: { x: 5, y: 5, width: 735, height: 253 },
    anchor: { x: 370.1, y: 120.9 },
    frameWidthMm: 131.7, templeMm: 140,
    lensTint: 'clear', frameColor: '#565658',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34218_C3.C | Gọng Kính Unisex ANCCI AC34218 C3
  61: {
    mode: '2d', image: 'assets/try-on/images/product-61.png',
    imageWidth: 744, imageHeight: 255,
    frameBox: { x: 4, y: 4, width: 735, height: 247 },
    anchor: { x: 371.1, y: 117.4 },
    frameWidthMm: 132, templeMm: 140,
    lensTint: 'clear', frameColor: '#7f7874',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34220_C3.C | Gọng Kính Unisex ANCCI AC34220 C3
  62: {
    mode: '2d', image: 'assets/try-on/images/product-62.png',
    imageWidth: 693, imageHeight: 248,
    frameBox: { x: 5, y: 5, width: 684, height: 239 },
    anchor: { x: 347.3, y: 114.1 },
    frameWidthMm: 136.4, templeMm: 142,
    lensTint: 'clear', frameColor: '#8a8b91',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34220_C4.C | Gọng Kính Unisex ANCCI AC34220 C4
  63: {
    mode: '2d', image: 'assets/try-on/images/product-63.png',
    imageWidth: 707, imageHeight: 251,
    frameBox: { x: 4, y: 4, width: 698, height: 243 },
    anchor: { x: 353.1, y: 115.8 },
    frameWidthMm: 136.6, templeMm: 142,
    lensTint: 'clear', frameColor: '#9c9392',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34221_C1.C | Gọng Kính Unisex ANCCI AC34221 C1
  64: {
    mode: '2d', image: 'assets/try-on/images/product-64.png',
    imageWidth: 721, imageHeight: 255,
    frameBox: { x: 4, y: 4, width: 713, height: 247 },
    anchor: { x: 360.1, y: 118.1 },
    frameWidthMm: 127.7, templeMm: 140,
    lensTint: 'clear', frameColor: '#4c4c4c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34221_C4.C | Gọng Kính Unisex ANCCI AC34221 C4
  66: {
    mode: '2d', image: 'assets/try-on/images/product-66.png',
    imageWidth: 719, imageHeight: 260,
    frameBox: { x: 4, y: 5, width: 710, height: 251 },
    anchor: { x: 359.6, y: 120 },
    frameWidthMm: 127.9, templeMm: 140,
    lensTint: 'clear', frameColor: '#7f8283',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34222_C3.C | Gọng Kính Unisex ANCCI AC34222 C3
  67: {
    mode: '2d', image: 'assets/try-on/images/product-67.png',
    imageWidth: 773, imageHeight: 265,
    frameBox: { x: 4, y: 4, width: 765, height: 257 },
    anchor: { x: 385.6, y: 124 },
    frameWidthMm: 142.2, templeMm: 145,
    lensTint: 'clear', frameColor: '#c4c8cb',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34225_C1.C | Gọng Kính Unisex ANCCI AC34225 C1
  68: {
    mode: '2d', image: 'assets/try-on/images/product-68.png',
    imageWidth: 814, imageHeight: 289,
    frameBox: { x: 4, y: 5, width: 806, height: 280 },
    anchor: { x: 405.3, y: 133.4 },
    frameWidthMm: 128.1, templeMm: 140,
    lensTint: 'clear', frameColor: '#5e504e',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34230_C1.C | Gọng Kính Unisex ANCCI AC34230 C1
  69: {
    mode: '2d', image: 'assets/try-on/images/product-69.png',
    imageWidth: 744, imageHeight: 270,
    frameBox: { x: 5, y: 4, width: 734, height: 261 },
    anchor: { x: 371.3, y: 124.4 },
    frameWidthMm: 134.3, templeMm: 145,
    lensTint: 'clear', frameColor: '#444344',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34231_C2.C | Gọng Kính Unisex ANCCI AC34231 C2
  70: {
    mode: '2d', image: 'assets/try-on/images/product-70.png',
    imageWidth: 801, imageHeight: 280,
    frameBox: { x: 4, y: 5, width: 793, height: 272 },
    anchor: { x: 398.6, y: 128.9 },
    frameWidthMm: 135.3, templeMm: 145,
    lensTint: 'clear', frameColor: '#5e5a5a',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // AC34232_C1.C | Gọng Kính Unisex ANCCI AC34232 C1
  71: {
    mode: '2d', image: 'assets/try-on/images/product-71.png',
    imageWidth: 719, imageHeight: 250,
    frameBox: { x: 5, y: 4, width: 710, height: 242 },
    anchor: { x: 359.6, y: 115.1 },
    frameWidthMm: 142.2, templeMm: 145,
    lensTint: 'clear', frameColor: '#474648',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0605O_001.F | GỌNG KÍNH NAM CARTIER CT0605O 001
  73: {
    mode: '2d', image: 'assets/try-on/images/product-73.png',
    imageWidth: 576, imageHeight: 156,
    frameBox: { x: 4, y: 3, width: 568, height: 149 },
    anchor: { x: 287.8, y: 71.6 },
    frameWidthMm: 141.1, templeMm: 140,
    lensTint: 'clear', frameColor: '#e0d08e',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0379O_002.F | Gọng Kính Nam CARTIER CT0379O 002
  74: {
    mode: '2d', image: 'assets/try-on/images/product-74.png',
    imageWidth: 769, imageHeight: 231,
    frameBox: { x: 4, y: 3, width: 761, height: 224 },
    anchor: { x: 382.8, y: 106.1 },
    frameWidthMm: 142.9, templeMm: 140,
    lensTint: 'clear', frameColor: '#e3cb84',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0070O_002.F | GỌNG KÍNH UNISEX CARTIER CT0070O 002
  75: {
    mode: '2d', image: 'assets/try-on/images/product-75.png',
    imageWidth: 633, imageHeight: 153,
    frameBox: { x: 4, y: 4, width: 625, height: 145 },
    anchor: { x: 315.8, y: 70.4 },
    frameWidthMm: 142, templeMm: 140,
    lensTint: 'clear', frameColor: '#aeaeae',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0485O_001.F | GỌNG KÍNH NAM CARTIER CT0485O 001
  76: {
    mode: '2d', image: 'assets/try-on/images/product-76.png',
    imageWidth: 657, imageHeight: 164,
    frameBox: { x: 5, y: 4, width: 647, height: 156 },
    anchor: { x: 328.3, y: 75.8 },
    frameWidthMm: 137.6, templeMm: 145,
    lensTint: 'clear', frameColor: '#dbcba1',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0377O_001.F | GỌNG KÍNH NAM CARTIER CT0377O 001
  77: {
    mode: '2d', image: 'assets/try-on/images/product-77.png',
    imageWidth: 587, imageHeight: 168,
    frameBox: { x: 4, y: 4, width: 578, height: 161 },
    anchor: { x: 293.3, y: 77.4 },
    frameWidthMm: 140.5, templeMm: 145,
    lensTint: 'clear', frameColor: '#d2bc88',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0411O_001.F | GỌNG KÍNH NAM CARTIER CT0411O 001
  79: {
    mode: '2d', image: 'assets/try-on/images/product-79.png',
    imageWidth: 575, imageHeight: 175,
    frameBox: { x: 4, y: 3, width: 567, height: 168 },
    anchor: { x: 287.3, y: 80.3 },
    frameWidthMm: 141, templeMm: 145,
    lensTint: 'clear', frameColor: '#d8c490',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0485O_005.F | GỌNG KÍNH NAM CARTIER CT0485O 005
  80: {
    mode: '2d', image: 'assets/try-on/images/product-80.png',
    imageWidth: 644, imageHeight: 159,
    frameBox: { x: 5, y: 3, width: 635, height: 152 },
    anchor: { x: 321.8, y: 73.1 },
    frameWidthMm: 138.5, templeMm: 145,
    lensTint: 'clear', frameColor: '#d7c79c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0377O_002.F | GỌNG KÍNH NAM CARTIER CT0377O 002
  81: {
    mode: '2d', image: 'assets/try-on/images/product-81.png',
    imageWidth: 661, imageHeight: 188,
    frameBox: { x: 5, y: 4, width: 651, height: 181 },
    anchor: { x: 329.8, y: 87 },
    frameWidthMm: 141.4, templeMm: 145,
    lensTint: 'clear', frameColor: '#d2bc8c',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0565O_002.F | GỌNG KÍNH NỮ CARTIER CT0565O 002
  82: {
    mode: '2d', image: 'assets/try-on/images/product-82.png',
    imageWidth: 674, imageHeight: 187,
    frameBox: { x: 3, y: 3, width: 667, height: 180 },
    anchor: { x: 336.8, y: 86.1 },
    frameWidthMm: 137.3, templeMm: 140,
    lensTint: 'clear', frameColor: '#e3e3e3',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0565O_001.F | GỌNG KÍNH NỮ CARTIER CT0565O 001
  83: {
    mode: '2d', image: 'assets/try-on/images/product-83.png',
    imageWidth: 676, imageHeight: 187,
    frameBox: { x: 4, y: 3, width: 668, height: 180 },
    anchor: { x: 337.8, y: 86.1 },
    frameWidthMm: 137.1, templeMm: 140,
    lensTint: 'clear', frameColor: '#e7d9ac',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0619O_001.J | GỌNG KÍNH NAM CARTIER CT0619O 001
  84: {
    mode: '2d', image: 'assets/try-on/images/product-84.png',
    imageWidth: 624, imageHeight: 172,
    frameBox: { x: 4, y: 4, width: 615, height: 164 },
    anchor: { x: 311.3, y: 79.4 },
    frameWidthMm: 136.8, templeMm: 145,
    lensTint: 'clear', frameColor: '#dfd3a9',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0619O_003.J | GỌNG KÍNH NAM CARTIER CT0619O 003
  85: {
    mode: '2d', image: 'assets/try-on/images/product-85.png',
    imageWidth: 622, imageHeight: 172,
    frameBox: { x: 4, y: 4, width: 614, height: 164 },
    anchor: { x: 310.8, y: 79.4 },
    frameWidthMm: 136.6, templeMm: 145,
    lensTint: 'clear', frameColor: '#3d3d3d',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0619O_002.J | GỌNG KÍNH NAM CARTIER CT0619O 002
  86: {
    mode: '2d', image: 'assets/try-on/images/product-86.png',
    imageWidth: 622, imageHeight: 172,
    frameBox: { x: 4, y: 4, width: 614, height: 164 },
    anchor: { x: 310.8, y: 79.4 },
    frameWidthMm: 136.4, templeMm: 145,
    lensTint: 'clear', frameColor: '#d4d4d4',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0494O_001.I | GỌNG KÍNH NỮ CARTIER CT0494O 001
  87: {
    mode: '2d', image: 'assets/try-on/images/product-87.png',
    imageWidth: 653, imageHeight: 166,
    frameBox: { x: 4, y: 4, width: 645, height: 159 },
    anchor: { x: 326.8, y: 76.5 },
    frameWidthMm: 137, templeMm: 140,
    lensTint: 'clear', frameColor: '#d5c399',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0575OA_002.J | GỌNG KÍNH NAM CARTIER CT0575OA 002
  88: {
    mode: '2d', image: 'assets/try-on/images/product-88.png',
    imageWidth: 626, imageHeight: 177,
    frameBox: { x: 4, y: 4, width: 617, height: 170 },
    anchor: { x: 312.8, y: 85.5 },
    frameWidthMm: 137.4, templeMm: 145,
    lensTint: 'clear', frameColor: '#c3c3c1',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0637O_001.I | GỌNG KÍNH NỮ CARTIER CT0637O 001
  89: {
    mode: '2d', image: 'assets/try-on/images/product-89.png',
    imageWidth: 574, imageHeight: 165,
    frameBox: { x: 4, y: 4, width: 566, height: 157 },
    anchor: { x: 286.8, y: 76.1 },
    frameWidthMm: 136.9, templeMm: 140,
    lensTint: 'clear', frameColor: '#e0d0a1',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0555OA_002.J | GỌNG KÍNH NAM CARTIER CT0555OA 002
  90: {
    mode: '2d', image: 'assets/try-on/images/product-90.png',
    imageWidth: 657, imageHeight: 197,
    frameBox: { x: 4, y: 4, width: 649, height: 189 },
    anchor: { x: 327.9, y: 93.5 },
    frameWidthMm: 135.4, templeMm: 145,
    lensTint: 'clear', frameColor: '#d6d5d5',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0554O_001.J | GỌNG KÍNH NAM CARTIER CT0554O 001
  91: {
    mode: '2d', image: 'assets/try-on/images/product-91.png',
    imageWidth: 652, imageHeight: 183,
    frameBox: { x: 4, y: 4, width: 644, height: 176 },
    anchor: { x: 325.8, y: 88.2 },
    frameWidthMm: 140.7, templeMm: 145,
    lensTint: 'clear', frameColor: '#ecdeb6',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0555OA_001.J | GỌNG KÍNH NAM CARTIER CT0555OA 001
  92: {
    mode: '2d', image: 'assets/try-on/images/product-92.png',
    imageWidth: 652, imageHeight: 196,
    frameBox: { x: 4, y: 4, width: 645, height: 188 },
    anchor: { x: 325.9, y: 93 },
    frameWidthMm: 134.5, templeMm: 145,
    lensTint: 'clear', frameColor: '#e1d0a3',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0494O_002.I | Gọng Kính Nữ CARTIER CT0494O 002
  93: {
    mode: '2d', image: 'assets/try-on/images/product-93.png',
    imageWidth: 769, imageHeight: 195,
    frameBox: { x: 4, y: 4, width: 762, height: 188 },
    anchor: { x: 384.4, y: 89.8 },
    frameWidthMm: 137.4, templeMm: 140,
    lensTint: 'clear', frameColor: '#cecdcc',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0320OA_002.J | Gọng Kính Nam CARTIER CT0320OA 002
  94: {
    mode: '2d', image: 'assets/try-on/images/product-94.png',
    imageWidth: 820, imageHeight: 246,
    frameBox: { x: 3, y: 3, width: 813, height: 239 },
    anchor: { x: 409.8, y: 113.6 },
    frameWidthMm: 139.1, templeMm: 145,
    lensTint: 'clear', frameColor: '#d4d4d4',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0576OA_002.J | GỌNG KÍNH NAM CARTIER CT0576OA 002
  95: {
    mode: '2d', image: 'assets/try-on/images/product-95.png',
    imageWidth: 653, imageHeight: 188,
    frameBox: { x: 4, y: 3, width: 645, height: 181 },
    anchor: { x: 326.8, y: 89.3 },
    frameWidthMm: 141.1, templeMm: 145,
    lensTint: 'clear', frameColor: '#d2d2d2',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0637O_002.I | GỌNG KÍNH NỮ CARTIER CT0637O 002
  96: {
    mode: '2d', image: 'assets/try-on/images/product-96.png',
    imageWidth: 574, imageHeight: 164,
    frameBox: { x: 4, y: 4, width: 566, height: 156 },
    anchor: { x: 286.8, y: 75.6 },
    frameWidthMm: 136.9, templeMm: 140,
    lensTint: 'clear', frameColor: '#c2c2c2',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0574OA_002.J | GỌNG KÍNH UNISEX CARTIER CT0574OA 002
  97: {
    mode: '2d', image: 'assets/try-on/images/product-97.png',
    imageWidth: 576, imageHeight: 153,
    frameBox: { x: 4, y: 4, width: 568, height: 146 },
    anchor: { x: 287.8, y: 74.6 },
    frameWidthMm: 143.8, templeMm: 145,
    lensTint: 'clear', frameColor: '#c8c8c7',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0574OA_001.J | GỌNG KÍNH NAM CARTIER CT0574OA 001
  98: {
    mode: '2d', image: 'assets/try-on/images/product-98.png',
    imageWidth: 574, imageHeight: 153,
    frameBox: { x: 4, y: 4, width: 567, height: 146 },
    anchor: { x: 286.8, y: 74.1 },
    frameWidthMm: 143.5, templeMm: 145,
    lensTint: 'clear', frameColor: '#d4c397',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0576OA_004.J | GỌNG KÍNH NAM CARTIER CT0576OA 004
  99: {
    mode: '2d', image: 'assets/try-on/images/product-99.png',
    imageWidth: 654, imageHeight: 187,
    frameBox: { x: 4, y: 3, width: 646, height: 180 },
    anchor: { x: 326.8, y: 88.3 },
    frameWidthMm: 140.7, templeMm: 145,
    lensTint: 'clear', frameColor: '#4b4b4b',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0320OA_001.J | GỌNG KÍNH NAM CARTIER CT0320OA 001
  100: {
    mode: '2d', image: 'assets/try-on/images/product-100.png',
    imageWidth: 738, imageHeight: 224,
    frameBox: { x: 4, y: 4, width: 729, height: 216 },
    anchor: { x: 368.8, y: 103.4 },
    frameWidthMm: 139.3, templeMm: 145,
    lensTint: 'clear', frameColor: '#dac791',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0576OA_001.J | GỌNG KÍNH NAM CARTIER CT0576OA 001
  101: {
    mode: '2d', image: 'assets/try-on/images/product-101.png',
    imageWidth: 654, imageHeight: 188,
    frameBox: { x: 4, y: 3, width: 646, height: 181 },
    anchor: { x: 326.8, y: 89.3 },
    frameWidthMm: 140.7, templeMm: 145,
    lensTint: 'clear', frameColor: '#e1cf9d',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0120O_001.I | GỌNG KÍNH NỮ CARTIER CT0120O 001
  102: {
    mode: '2d', image: 'assets/try-on/images/product-102.png',
    imageWidth: 519, imageHeight: 147,
    frameBox: { x: 4, y: 4, width: 511, height: 140 },
    anchor: { x: 258.9, y: 67.8 },
    frameWidthMm: 144.2, templeMm: 140,
    lensTint: 'clear', frameColor: '#a99772',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0611O_001.J | GỌNG KÍNH NAM CARTIER CT0611O 001
  103: {
    mode: '2d', image: 'assets/try-on/images/product-103.png',
    imageWidth: 625, imageHeight: 214,
    frameBox: { x: 5, y: 4, width: 616, height: 206 },
    anchor: { x: 313.1, y: 98.4 },
    frameWidthMm: 143, templeMm: 145,
    lensTint: 'clear', frameColor: '#292828',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
  // CT0479O_002.F | GỌNG KÍNH NAM CARTIER CT0479O 002
  104: {
    mode: '2d', image: 'assets/try-on/images/product-104.png',
    imageWidth: 606, imageHeight: 155,
    frameBox: { x: 4, y: 4, width: 598, height: 148 },
    anchor: { x: 303.3, y: 71.4 },
    frameWidthMm: 143.3, templeMm: 145,
    lensTint: 'clear', frameColor: '#d4d4d4',
    scale: 1, offsetMm: { x: 0, y: 0, z: 0 }, rotationDeg: { x: 0, y: 0, z: 0 }
  },
};

export const TRYON_UNSUPPORTED = {
  1: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  15: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  35: 'Chỉ có ảnh góc nghiêng và ảnh cạnh bên, chưa có ảnh chính diện để thử kính.',
  36: 'Chỉ có ảnh góc nghiêng và ảnh cạnh bên, chưa có ảnh chính diện để thử kính.',
  40: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  41: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  45: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  49: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  50: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  51: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  52: 'Chỉ có ảnh chụp góc nghiêng, chưa có ảnh chính diện để thử kính.',
  65: 'Chỉ có ảnh góc nghiêng và ảnh cạnh bên, chưa có ảnh chính diện để thử kính.',
  78: 'Chỉ có ảnh góc nghiêng và ảnh người mẫu, chưa có ảnh chính diện để thử kính.',
};

export function getTryOn(productId) {
  return Object.prototype.hasOwnProperty.call(TRYON_PRODUCTS, productId) ? TRYON_PRODUCTS[productId] : null;
}
