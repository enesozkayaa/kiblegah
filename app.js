// =============================================================
// Kıblegah - harita ve ekran
// Uydu haritası (Esri) + Kâbe'den evine büyük daire çizgisi + KIBLE oku.
// Konum telefondan çıkmaz; sadece harita resimleri (karolar) internetten iner.
// =============================================================

(function () {
  const K = window.KibleHesap;
  const $ = id => document.getElementById(id);
  const sayi = (x, basamak) => x.toLocaleString('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak });

  // ---------- Harita ----------
  const harita = L.map('harita', {
    zoomControl: false, maxZoom: 21, minZoom: 2,
    attributionControl: false, tap: false,
  }).setView([39, 35], 6);
  L.control.attribution({ prefix: '<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>', position: 'bottomleft' }).addTo(harita);

  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  L.tileLayer(ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxNativeZoom: 19, maxZoom: 21,
    attribution: 'Powered by Esri &mdash; Uydu: Esri, Maxar, Earthstar Geographics, USDA, USGS, AeroGRID, IGN ve GIS User Community',
  }).addTo(harita);
  // İsteğe bağlı yol ve yer adları
  const isimler = L.layerGroup([
    L.tileLayer(ESRI + 'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 21, opacity: 0.9 }),
    L.tileLayer(ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 21 }),
  ]);

  // ---------- İşaretler ----------
  const kabeIsaret = L.marker([K.KABE.lat, K.KABE.lng], {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'kabe-isaret', html: '🕋', iconSize: [36, 36], iconAnchor: [18, 18] }),
  }).addTo(harita);

  const golge = L.polyline([], { color: '#000', opacity: 0.55, weight: 8, interactive: false }).addTo(harita);
  const cizgi = L.polyline([], { color: '#ffd166', opacity: 1, weight: 4, interactive: false }).addTo(harita);
  const dogruluk = L.circle([0, 0], { radius: 1, color: '#2ecc71', weight: 1, fillOpacity: 0.08, interactive: false });

  const OK_SVG = '<svg class="ok" viewBox="0 0 44 150" aria-hidden="true">' +
    '<path d="M22 150 V40" stroke="#000" stroke-opacity=".55" stroke-width="10" stroke-linecap="round"/>' +
    '<path d="M22 150 V40" stroke="#ffdf8a" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M22 2 L42 46 L22 36 L2 46 Z" fill="#ffdf8a" stroke="#5a3f00" stroke-width="3" stroke-linejoin="round"/></svg>';
  const okIsaret = L.marker([0, 0], {
    interactive: false, keyboard: false, zIndexOffset: 500,
    icon: L.divIcon({ className: '', html: '<div class="ok-kutu">' + OK_SVG + '<div class="etiket">KIBLE</div></div>', iconSize: [0, 0], iconAnchor: [0, 0] }),
  });
  const ev = L.marker([0, 0], {
    draggable: true, autoPan: true, zIndexOffset: 1000, keyboard: false,
    icon: L.divIcon({ className: 'ev-kutu', html: '<div class="ev-nokta"></div>', iconSize: [48, 48], iconAnchor: [24, 24] }),
  });

  let nokta = null;       // { lat, lng }
  let elleSecildi = false;

  function noktaKoy(lat, lng, kaynakYazi, gpsDogruluk) {
    lng = ((lng + 180) % 360 + 360) % 360 - 180;
    nokta = { lat, lng };
    const yon = K.kibleYonu(lat, lng);
    const km = K.kabeyeMesafe(lat, lng);
    const liste = K.kibleCizgisi(lat, lng, 600);
    golge.setLatLngs(liste);
    cizgi.setLatLngs(liste);
    kabeIsaret.setLatLng(liste[liste.length - 1]); // 180. meridyeni aşan çizgide Kâbe işareti çizginin ucunda dursun

    ev.setLatLng([lat, lng]);
    if (!harita.hasLayer(ev)) ev.addTo(harita);
    okIsaret.setLatLng([lat, lng]);
    if (!harita.hasLayer(okIsaret)) okIsaret.addTo(harita);
    const kutu = okIsaret.getElement() && okIsaret.getElement().querySelector('.ok-kutu');
    if (kutu) {
      kutu.querySelector('.ok').style.transform = 'rotate(' + yon + 'deg)';
      const r = yon * Math.PI / 180;
      const etiket = kutu.querySelector('.etiket');
      etiket.style.left = (Math.sin(r) * 172) + 'px';
      etiket.style.top = (-Math.cos(r) * 172) + 'px';
    }

    if (gpsDogruluk) {
      dogruluk.setLatLng([lat, lng]).setRadius(gpsDogruluk);
      if (!harita.hasLayer(dogruluk)) dogruluk.addTo(harita);
    } else if (harita.hasLayer(dogruluk)) harita.removeLayer(dogruluk);

    $('derece').textContent = sayi(yon, 1) + '°';
    $('yonAdi').textContent = K.yonAdi(yon);
    $('mesafe').textContent = "Kâbe'ye " + sayi(km, km < 10 ? 2 : 0) + ' km';
    $('kaynak').textContent = kaynakYazi || '';
  }

  // Noktayı elle taşı: sürükle ya da haritaya dokun
  ev.on('drag', e => { elleSecildi = true; const p = e.target.getLatLng(); noktaKoy(p.lat, p.lng, '✋ Elle taşındı'); });
  ev.on('dragend', () => { gpsDurdur(); ipucu('Tamam. Çizgi artık bu noktadan çıkıyor.'); });
  harita.on('click', e => {
    elleSecildi = true;
    gpsDurdur();
    noktaKoy(e.latlng.lat, e.latlng.lng, '✋ Elle seçildi');
  });

  // ---------- GPS ----------
  let izleme = null, gpsZaman = null, enIyi = null;
  function gpsDurdur() {
    if (izleme !== null) navigator.geolocation.clearWatch(izleme);
    izleme = null;
    clearTimeout(gpsZaman);
  }
  function konumBul() {
    if (!('geolocation' in navigator)) { ipucu('Bu tarayıcı konum veremiyor. Haritada evine dokun.', 6000); return; }
    gpsDurdur();
    elleSecildi = false;
    enIyi = null;
    ipucu('📡 Konum aranıyor… (açık havada daha hızlı ve daha doğru bulur)', 8000);
    izleme = navigator.geolocation.watchPosition(konumGeldi, konumHatasi, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    // En fazla 25 saniye daha iyi sonuç bekle, sonra GPS'i bırak (pil için)
    gpsZaman = setTimeout(gpsDurdur, 25000);
  }
  function konumGeldi(k) {
    if (elleSecildi) { gpsDurdur(); return; }
    const d = k.coords.accuracy;
    if (enIyi && d >= enIyi) return;
    const ilk = enIyi === null;
    enIyi = d;
    noktaKoy(k.coords.latitude, k.coords.longitude, '📡 GPS ±' + Math.round(d) + ' m', d);
    if (ilk) harita.setView([k.coords.latitude, k.coords.longitude], d > 300 ? 15 : d > 60 ? 17 : 19);
    else if (!harita.getBounds().contains([k.coords.latitude, k.coords.longitude])) harita.panTo([k.coords.latitude, k.coords.longitude]);
    if (ilk) ipucu(d > 25
      ? 'Nokta ' + Math.round(d) + ' m kadar şaşabilir. Evinin üstünde değilse sürükle ya da evine dokun.'
      : 'Bulundu ✔ Nokta evinin üstünde değilse sürükle ya da evine dokun.', 7000);
    if (d <= 8) gpsDurdur();
  }
  function konumHatasi(h) {
    gpsDurdur();
    if (nokta) { ipucu('Konum yenilenemedi. Noktayı elle taşıyabilirsin.', 6000); return; }
    const mesaj = h.code === 1
      ? 'Konum izni verilmedi. Sorun değil: haritada evini bul, yakınlaştır ve evinin üstüne dokun.'
      : 'Konum bulunamadı. Haritada evini bul, yakınlaştır ve evinin üstüne dokun.';
    ipucu(mesaj, 9000);
    $('mesafe').textContent = 'Haritada evine dokun';
  }

  // ---------- İpucu baloncuğu ----------
  let ipucuZaman = null;
  function ipucu(yazi, sure) {
    const d = $('ipucu');
    d.textContent = yazi;
    // Düğmeler iki sıraya taşabilir: baloncuğu hep düğmelerin üstüne koy
    const dugme = $('dugmeler').getBoundingClientRect();
    d.style.bottom = (window.innerHeight - dugme.top + 10) + 'px';
    d.hidden = false;
    clearTimeout(ipucuZaman);
    ipucuZaman = setTimeout(() => { d.hidden = true; }, sure || 4000);
  }

  // ---------- Düğmeler ----------
  $('btnBasla').onclick = () => { $('acilis').hidden = true; konumBul(); };
  $('btnElle').onclick = () => {
    $('acilis').hidden = true;
    $('mesafe').textContent = 'Haritada evine dokun';
    ipucu('Evini bul, iki parmakla yakınlaştır ve evinin üstüne dokun.', 8000);
  };
  $('btnKonum').onclick = konumBul;
  $('btnKabe').onclick = () => {
    if (!nokta) { harita.setView([K.KABE.lat, K.KABE.lng], 16); return; }
    harita.fitBounds(cizgi.getBounds(), { paddingTopLeft: [30, 120], paddingBottomRight: [30, 160] });
  };
  $('btnIsim').onclick = e => {
    const acik = !harita.hasLayer(isimler);
    if (acik) isimler.addTo(harita); else harita.removeLayer(isimler);
    e.currentTarget.setAttribute('aria-pressed', String(acik));
    try { localStorage.setItem('kiblegahIsimler', acik ? '1' : '0'); } catch (x) { /* önemli değil */ }
  };
  try { if (localStorage.getItem('kiblegahIsimler') === '1') $('btnIsim').click(); } catch (x) { /* önemli değil */ }

  $('btnYardim').onclick = () => { $('yardimPerde').hidden = false; };
  document.querySelectorAll('.perde .kapat').forEach(b => { b.onclick = () => { b.closest('.perde').hidden = true; }; });
  document.querySelectorAll('.perde').forEach(p => p.addEventListener('click', e => { if (e.target === p && p.id !== 'acilis') p.hidden = true; }));

  // ---------- Yerlerim (sadece bu telefonda, localStorage) ----------
  const YER_ANAHTAR = 'kiblegahYerler';
  function yerleriOku() { try { return JSON.parse(localStorage.getItem(YER_ANAHTAR)) || []; } catch (x) { return []; } }
  function yerleriYaz(l) { try { localStorage.setItem(YER_ANAHTAR, JSON.stringify(l)); } catch (x) { ipucu('Kaydedilemedi (tarayıcı izin vermedi).'); } }

  function yerleriCiz() {
    const ul = $('yerListesi');
    ul.replaceChildren();
    const liste = yerleriOku();
    if (!liste.length) {
      const li = document.createElement('li');
      li.className = 'bos';
      li.textContent = 'Henüz kayıtlı yer yok.';
      ul.append(li);
      return;
    }
    liste.forEach((y, i) => {
      const li = document.createElement('li');
      const ad = document.createElement('span');
      ad.className = 'ad';
      ad.textContent = y.ad;
      const alt = document.createElement('small');
      alt.textContent = sayi(K.kibleYonu(y.lat, y.lng), 1) + '° ' + K.yonAdi(K.kibleYonu(y.lat, y.lng));
      ad.append(alt);
      const git = document.createElement('button');
      git.className = 'git';
      git.textContent = 'Git';
      git.onclick = () => {
        gpsDurdur();
        elleSecildi = true;
        noktaKoy(y.lat, y.lng, '⭐ ' + y.ad);
        harita.setView([y.lat, y.lng], 19);
        $('yerlerPerde').hidden = true;
      };
      const sil = document.createElement('button');
      sil.textContent = '🗑️';
      sil.setAttribute('aria-label', y.ad + ' sil');
      sil.onclick = () => {
        if (!confirm('"' + y.ad + '" silinsin mi?')) return;
        const l = yerleriOku(); l.splice(i, 1); yerleriYaz(l); yerleriCiz();
      };
      li.append(ad, git, sil);
      ul.append(li);
    });
  }
  $('btnYerler').onclick = () => { yerleriCiz(); $('yerlerPerde').hidden = false; };
  document.querySelectorAll('.kaydet button').forEach(b => {
    b.onclick = () => {
      if (!nokta) { ipucu('Önce noktayı bir yere koy (konumunu bul ya da haritaya dokun).'); return; }
      let ad = b.dataset.ad;
      if (!ad) { ad = (prompt('Bu yerin adı ne olsun?') || '').trim().slice(0, 30); if (!ad) return; }
      const l = yerleriOku().filter(y => y.ad !== ad); // aynı isim varsa yenisiyle değiştir
      l.push({ ad, lat: +nokta.lat.toFixed(7), lng: +nokta.lng.toFixed(7) });
      yerleriYaz(l);
      yerleriCiz();
      ipucu(ad + ' kaydedildi ✔');
    };
  });
})();
