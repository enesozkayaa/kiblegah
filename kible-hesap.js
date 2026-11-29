// =============================================================
// Kıblegah - kıble hesapları (tarayıcıda da, Node testinde de çalışır)
// Dünya küre kabul edilir (R = 6371 km). Kıble yönü = "büyük daire"
// denen en kısa yolun senin bulunduğun noktadaki başlangıç yönüdür.
// =============================================================

(function (kok) {
  const KABE = { lat: 21.4225, lng: 39.8262 };
  const R = 6371.0088; // ortalama dünya yarıçapı (km)
  const rad = d => d * Math.PI / 180;
  const der = r => r * 180 / Math.PI;

  // Bulunduğun yerden Kâbe'ye başlangıç yönü (kuzeyden saat yönünde, 0–360°)
  function kibleYonu(lat, lng) {
    const f1 = rad(lat), f2 = rad(KABE.lat), dl = rad(KABE.lng - lng);
    const y = Math.sin(dl) * Math.cos(f2);
    const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return (der(Math.atan2(y, x)) + 360) % 360;
  }

  // Kâbe'ye büyük daire mesafesi (km) - haversine
  function kabeyeMesafe(lat, lng) {
    const f1 = rad(lat), f2 = rad(KABE.lat);
    const df = f2 - f1, dl = rad(KABE.lng - lng);
    const a = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // Enlem/boylamı 3 boyutlu birim vektöre çevir (ve geri)
  const vektor = (lat, lng) => [Math.cos(rad(lat)) * Math.cos(rad(lng)), Math.cos(rad(lat)) * Math.sin(rad(lng)), Math.sin(rad(lat))];
  const nokta = v => ({ lat: der(Math.atan2(v[2], Math.hypot(v[0], v[1]))), lng: der(Math.atan2(v[1], v[0])) });

  // Senden Kâbe'ye büyük daire üzerinde noktalar (harita çizgisi için).
  // Noktalar senin tarafında sık, uzakta seyrek: çatı yakınlığında bile çizgi tam doğru yönü gösterir.
  // Boylamlar senin boylamından başlayarak "kesintisiz" yapılır (180. meridyende kopma olmaz).
  function kibleCizgisi(lat, lng, adet) {
    adet = adet || 600;
    const A = vektor(lat, lng), B = vektor(KABE.lat, KABE.lng);
    const nokta3 = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
    const aci = Math.acos(Math.max(-1, Math.min(1, nokta3)));
    const liste = [];
    let oncekiLng = lng;
    for (let i = 0; i <= adet; i++) {
      const t = Math.pow(i / adet, 2.5); // senin ucunda sık örnekleme
      let p;
      if (aci < 1e-9) p = { lat, lng };
      else {
        const s = Math.sin(aci);
        const a = Math.sin((1 - t) * aci) / s, b = Math.sin(t * aci) / s;
        p = nokta([a * A[0] + b * B[0], a * A[1] + b * B[1], a * A[2] + b * B[2]]);
      }
      if (i === 0) p = { lat, lng };
      // Boylamı bir öncekine en yakın 360° katına kaydır
      let L = p.lng;
      while (L - oncekiLng > 180) L -= 360;
      while (L - oncekiLng < -180) L += 360;
      oncekiLng = L;
      liste.push([p.lat, L]);
    }
    return liste;
  }

  // Ayrı yöntemle kontrol: iki vektörün kuzey/doğu bileşenlerinden yön (testte çapraz kontrol)
  function kibleYonuVektorle(lat, lng) {
    const A = vektor(lat, lng), B = vektor(KABE.lat, KABE.lng);
    const L = rad(lng), F = rad(lat);
    const dogu = [-Math.sin(L), Math.cos(L), 0];
    const kuzey = [-Math.sin(F) * Math.cos(L), -Math.sin(F) * Math.sin(L), Math.cos(F)];
    // B'nin A'daki teğet düzleme izdüşümü
    const d = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
    const T = [B[0] - d * A[0], B[1] - d * A[1], B[2] - d * A[2]];
    const e = T[0] * dogu[0] + T[1] * dogu[1] + T[2] * dogu[2];
    const n = T[0] * kuzey[0] + T[1] * kuzey[1] + T[2] * kuzey[2];
    return (der(Math.atan2(e, n)) + 360) % 360;
  }

  const YONLER = ['Kuzey', 'Kuzey-Kuzeydoğu', 'Kuzeydoğu', 'Doğu-Kuzeydoğu', 'Doğu', 'Doğu-Güneydoğu', 'Güneydoğu', 'Güney-Güneydoğu',
    'Güney', 'Güney-Güneybatı', 'Güneybatı', 'Batı-Güneybatı', 'Batı', 'Batı-Kuzeybatı', 'Kuzeybatı', 'Kuzey-Kuzeybatı'];
  const yonAdi = derece => YONLER[Math.round(((derece % 360) + 360) % 360 / 22.5) % 16];

  const disa = { KABE, kibleYonu, kabeyeMesafe, kibleCizgisi, kibleYonuVektorle, yonAdi };
  if (typeof module !== 'undefined' && module.exports) module.exports = disa;
  else kok.KibleHesap = disa;
})(this);
