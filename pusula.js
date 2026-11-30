// =============================================================
// Kıblegah - Pusulalı kıble ekranı
// Telefonun pusulasıyla kıbleyi gösterir: telefonu çevirdikçe ok kıbleye döner,
// kıbleye dönünce ok yeşil olur ve telefon kısa titrer.
// Not: Telefon pusulası MANYETİK kuzeyi gösterir. Gerçek kuzeyle arasındaki fark
// (manyetik sapma) Türkiye'de yaklaşık 5–7° doğudur; bunu "Manyetik düzeltme" ile ekliyoruz.
// =============================================================

(function () {
  const $ = id => document.getElementById(id);
  const K = window.KibleHesap;
  const U = window.Kiblegah;
  const sayi = (x, b) => x.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });
  const d360 = d => ((d % 360) + 360) % 360;
  const fark = (a, b) => ((a - b + 540) % 360) - 180; // a'dan b'ye en kısa açı farkı (-180..180)

  const TOLERANS = 3;      // ±3° içindeyse "kıbleye döndün"
  const CIKIS = 5;         // yeşilden çıkmak için biraz daha fazla sapmalı (titremesin)

  let acik = false;
  let olayAdi = null;
  let yumusakSin = null, yumusakCos = null; // titreşimsiz yön için ortalama
  let yon = null;          // telefonun gerçek kuzeye göre yönü (derece)
  let tamam = false;
  let veriGeldi = false, veriZaman = null;

  // ---------- Manyetik düzeltme ----------
  // Kullanıcı ayarladıysa onu kullan; yoksa Türkiye için yaklaşık +6°, başka yerde 0°.
  function sapmaOku() {
    try { const v = localStorage.getItem('kiblegahSapma'); if (v !== null) return +v; } catch (x) { /* önemli değil */ }
    const n = U.nokta();
    if (n && n.lat > 35.5 && n.lat < 42.5 && n.lng > 25.5 && n.lng < 45) return 6;
    return 0;
  }
  function sapmaYaz(v) {
    v = Math.max(-30, Math.min(30, v));
    try { localStorage.setItem('kiblegahSapma', String(v)); } catch (x) { /* önemli değil */ }
    sapmaGoster();
  }
  function sapmaGoster() { const s = sapmaOku(); $('pSapma').textContent = (s > 0 ? '+' : '') + s + '°'; }
  $('pSapmaEksi').onclick = () => sapmaYaz(sapmaOku() - 1);
  $('pSapmaArti').onclick = () => sapmaYaz(sapmaOku() + 1);

  // ---------- Sensör ----------
  function olay(e) {
    let manyetik = null;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) {
      manyetik = e.webkitCompassHeading; // iPhone
    } else if (e.absolute && typeof e.alpha === 'number') {
      manyetik = 360 - e.alpha;           // Android
      const ekran = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      manyetik += ekran;
    }
    if (manyetik === null) return;
    veriGeldi = true;
    const gercek = d360(manyetik + sapmaOku());
    // Sarsıntıyı azalt: açıları sin/cos ile ortala
    const r = gercek * Math.PI / 180;
    if (yumusakSin === null) { yumusakSin = Math.sin(r); yumusakCos = Math.cos(r); }
    else { yumusakSin += (Math.sin(r) - yumusakSin) * 0.25; yumusakCos += (Math.cos(r) - yumusakCos) * 0.25; }
    yon = d360(Math.atan2(yumusakSin, yumusakCos) * 180 / Math.PI);
    ciz();
    if (e.webkitCompassAccuracy > 20) $('pAlt').textContent += ' · pusula hassasiyeti zayıf (±' + Math.round(e.webkitCompassAccuracy) + '°)';
  }

  function dinle() {
    sensoruBirak();
    olayAdi = ('ondeviceorientationabsolute' in window) ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(olayAdi, olay);
    veriGeldi = false;
    clearTimeout(veriZaman);
    veriZaman = setTimeout(() => {
      if (!veriGeldi && acik) {
        $('pDurum').textContent = 'Pusula verisi gelmiyor 😕';
        $('pAlt').textContent = 'Bu telefon ya da tarayıcı pusula bilgisi vermiyor. Pusulasız (harita) yöntemini kullan.';
      }
    }, 3500);
  }
  function sensoruBirak() {
    if (olayAdi) window.removeEventListener(olayAdi, olay);
    olayAdi = null;
    yumusakSin = yumusakCos = null;
  }

  // iPhone'da pusula izni bir dokunuşun içinde istenmeli
  function izinIsteVeBasla() {
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') {
      D.requestPermission().then(s => {
        if (s === 'granted') dinle();
        else { $('pDurum').textContent = 'Pusula izni verilmedi'; $('pAlt').textContent = 'Ayarlar → Safari → Hareket ve Yön Erişimi açık olmalı.'; }
      }).catch(() => { $('pDurum').textContent = 'Pusula izni alınamadı'; });
    } else if (D) dinle();
    else { $('pDurum').textContent = 'Bu cihazda pusula yok'; }
  }

  // ---------- Çizim ----------
  function ciz() {
    const n = U.nokta();
    if (!n) { $('pDurum').textContent = '📡 Konum bekleniyor…'; return; }
    const kible = U.kibleYon();
    $('pKible').textContent = 'Kıble: ' + sayi(kible, 1) + '° ' + K.yonAdi(kible);
    $('pKaynak').textContent = U.kaynak() || '';
    if (yon === null) { $('pDurum').textContent = 'Telefonu düz tut…'; return; }

    // Kadran telefonla ters döner (K harfi hep gerçek kuzeyi gösterir)
    $('pKadran').style.transform = 'rotate(' + (-yon) + 'deg)';
    const R = $('pKutu').clientWidth / 2 - 34;
    $('pKabe').style.transform = 'rotate(' + kible + 'deg) translateY(' + (-R) + 'px) rotate(' + (-kible + yon) + 'deg)';
    // Ok kıbleyi gösterir: telefonun önüne göre açı
    const aci = fark(kible, yon);
    $('pOk').style.transform = 'rotate(' + aci + 'deg)';

    const simdiTamam = tamam ? Math.abs(aci) <= CIKIS : Math.abs(aci) <= TOLERANS;
    if (simdiTamam && !tamam && navigator.vibrate) navigator.vibrate(80);
    tamam = simdiTamam;
    $('pusula').classList.toggle('tamam', tamam);
    if (tamam) $('pDurum').textContent = '✔ Kıbleye döndün';
    else if (aci > 0) $('pDurum').textContent = 'Sağa ' + Math.round(aci) + '° dön ➡';
    else $('pDurum').textContent = '⬅ Sola ' + Math.round(-aci) + '° dön';
    $('pAlt').textContent = 'Telefon yönü: ' + Math.round(yon) + '° (kuzeyden saat yönünde)';
  }

  // ---------- Aç / kapat ----------
  function ac() {
    acik = true;
    $('acilis').hidden = true;
    $('pusula').hidden = false;
    tamam = false;
    yon = null;
    sapmaGoster();
    izinIsteVeBasla();
    if (!U.nokta()) U.konumBul();
    ciz();
  }
  function kapat() {
    acik = false;
    $('pusula').hidden = true;
    sensoruBirak();
    clearTimeout(veriZaman);
  }

  window.addEventListener('kible-nokta', () => { if (acik) { sapmaGoster(); ciz(); } });
  $('btnPusulali').onclick = ac;
  $('btnPusula').onclick = ac;
  $('pHaritaya').onclick = kapat;
  $('pKonum').onclick = () => { U.konumBul(); $('pDurum').textContent = '📡 Konum aranıyor…'; };
})();
