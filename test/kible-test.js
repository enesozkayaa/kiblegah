// Kıble hesabı testi. Çalıştır:  node test/kible-test.js
// Bilinen değerler (yaygın kıble tabloları, büyük daire yöntemi) ile karşılaştırır,
// ayrıca iki farklı yöntemi (trigonometri formülü ve vektör izdüşümü) birbiriyle kontrol eder.
const K = require('../kible-hesap.js');

let hata = 0;
function kontrol(ad, gercek, beklenen, pay) {
  const fark = Math.abs(gercek - beklenen);
  const iyi = fark <= pay;
  if (!iyi) hata++;
  console.log(`${iyi ? 'TAMAM' : 'HATA '}  ${ad.padEnd(34)} ${gercek.toFixed(2).padStart(9)}  (beklenen ${beklenen} ±${pay})`);
}

const sehirler = [
  // ad, enlem, boylam, beklenen yön, beklenen mesafe (km)
  ['İstanbul (Sultanahmet)', 41.0054, 28.9768, 151.6, 2390],
  ['Ankara (Kızılay)', 39.9208, 32.8541, 160.0, 2180],
  ['İzmir (Konak)', 38.4189, 27.1287, 143.7, 2250],
  ['Londra', 51.5074, -0.1278, 119.0, 4790],
  ['New York', 40.7128, -74.0060, 58.5, 10300],
  ['Cakarta', -6.2088, 106.8456, 295.1, 7920],
  ['Tokyo', 35.6762, 139.6503, 293.0, 9480],
];

for (const [ad, lat, lng, yon, km] of sehirler) {
  kontrol(ad + ' yön', K.kibleYonu(lat, lng), yon, 0.6);
  kontrol(ad + ' çapraz kontrol', K.kibleYonuVektorle(lat, lng), K.kibleYonu(lat, lng), 1e-6);
  kontrol(ad + ' km', K.kabeyeMesafe(lat, lng), km, km * 0.02);
}

// Çizginin ilk parçası, kıble yönüyle aynı yönde mi? (çatı yakınlığında doğru görünmesi için)
for (const [ad, lat, lng] of sehirler) {
  const c = K.kibleCizgisi(lat, lng);
  const [a, b] = [c[0], c[1]];
  // Küçük mesafede Merkator haritada yön: atan2(doğu, kuzey) - boylam farkı cos(enlem) ile değil, Merkator y ile
  const merkY = f => Math.log(Math.tan(Math.PI / 4 + f * Math.PI / 360));
  const dx = (b[1] - a[1]) * Math.PI / 180, dy = merkY(b[0]) - merkY(a[0]);
  const haritaYonu = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
  kontrol(ad + ' haritadaki ilk parça', haritaYonu, +K.kibleYonu(lat, lng).toFixed(2), 0.05);
  const son = c[c.length - 1];
  kontrol(ad + ' çizgi Kâbe\'de bitiyor (enlem)', son[0], K.KABE.lat, 1e-6);
  kontrol(ad + ' çizgi Kâbe\'de bitiyor (boylam)', ((son[1] - K.KABE.lng) % 360 + 540) % 360 - 180, 0, 1e-6);
}

// 180. meridyen: Pasifik'ten çizgi kopmamalı (art arda iki nokta arası < 180°)
for (const [lat, lng] of [[-17.7, 178.4] /* Fiji */, [21.3, -157.8] /* Honolulu */, [-36.85, 174.76] /* Auckland */]) {
  const c = K.kibleCizgisi(lat, lng);
  let enBuyuk = 0;
  for (let i = 1; i < c.length; i++) enBuyuk = Math.max(enBuyuk, Math.abs(c[i][1] - c[i - 1][1]));
  kontrol(`Kopma yok (${lat}, ${lng}) en büyük boylam sıçraması`, enBuyuk, 0, 10);
}

console.log('Yön adları:', [0, 45, 151.6, 160, 157, 295, 350].map(d => d + '° ' + K.yonAdi(d)).join(' | '));
console.log(hata ? `\n${hata} HATA var!` : '\nHepsi tamam ✔');
process.exit(hata ? 1 : 0);
