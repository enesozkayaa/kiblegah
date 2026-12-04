// =============================================================
// Kıblegah - harita ve ekran
// Uydu haritası (Esri) + Kâbe'den evine büyük daire çizgisi + KIBLE oku.
// Harita MapLibre ile çizilir: iki parmakla ya da alttaki çubukla 360° döndürülebilir.
// Konum telefondan çıkmaz; sadece harita resimleri (karolar) internetten iner.
// =============================================================

(function () {
  const K = window.KibleHesap;
  const $ = id => document.getElementById(id);
  const sayi = (x, basamak) => x.toLocaleString('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
  const derece360 = d => ((d % 360) + 360) % 360;

  // ---------- Harita ----------
  // Not: MapLibre'nin yakınlık numarası Leaflet'tekinden 1 küçüktür (18 burada = çatı yakınlığı).
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const karo = yol => ({ type: 'raster', tiles: [ESRI + yol + '/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 });
  const harita = new maplibregl.Map({
    container: 'harita',
    style: {
      version: 8,
      sources: {
        uydu: Object.assign(karo('World_Imagery'), {
          attribution: 'Powered by Esri — Uydu: Esri, Maxar, Earthstar Geographics, USDA, USGS, AeroGRID, IGN ve GIS User Community',
        }),
        yollar: karo('Reference/World_Transportation'),
        yerler: karo('Reference/World_Boundaries_and_Places'),
        // 3D binalar: OpenStreetMap bina şekilleri (OpenFreeMap, ücretsiz, anahtarsız). Sadece 3D açıkken yüklenir.
        bina: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      },
      layers: [
        { id: 'uydu', type: 'raster', source: 'uydu' },
        { id: 'yollar', type: 'raster', source: 'yollar', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.9 } },
        { id: 'yerler', type: 'raster', source: 'yerler', layout: { visibility: 'none' } },
        {
          id: 'binalar', type: 'fill-extrusion', source: 'bina', 'source-layer': 'building', minzoom: 14,
          layout: { visibility: 'none' },
          paint: {
            'fill-extrusion-color': '#ece4cf',
            'fill-extrusion-opacity': 0.88,
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          },
        },
      ],
    },
    center: [35, 39], zoom: 5, minZoom: 1, maxZoom: 20.5,
    maxPitch: 0, pitchWithRotate: false, touchPitch: false, dragRotate: true,
    attributionControl: false,
  });
  harita.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
  // Telif yazısı küçük (i) düğmesi olarak kapalı başlasın; dokununca açılır
  harita.once('load', () => {
    const k = document.querySelector('.maplibregl-ctrl-attrib');
    if (k) k.classList.remove('maplibregl-compact-show');
  });

  // Harita hazır olunca çizgi katmanlarını ekle
  let hazir = false;
  const bos = { type: 'FeatureCollection', features: [] };
  harita.on('load', () => {
    harita.addSource('dogruluk', { type: 'geojson', data: bos });
    harita.addLayer({ id: 'dogrulukDolgu', type: 'fill', source: 'dogruluk', paint: { 'fill-color': '#2ecc71', 'fill-opacity': 0.08 } });
    harita.addLayer({ id: 'dogrulukCizgi', type: 'line', source: 'dogruluk', paint: { 'line-color': '#2ecc71', 'line-width': 1 } });
    harita.addSource('kible', { type: 'geojson', data: bos });
    harita.addLayer({ id: 'kibleGolge', type: 'line', source: 'kible', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#000', 'line-opacity': 0.55, 'line-width': 8 } });
    harita.addLayer({ id: 'kibleCizgi', type: 'line', source: 'kible', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffd166', 'line-width': 4 } });
    // 3D'de evinden kıbleye doğru yükselen altın "perde": binaların üstünden de görünür
    harita.addSource('kibleDuvar', { type: 'geojson', data: bos });
    harita.addLayer({
      id: 'kibleDuvar', type: 'fill-extrusion', source: 'kibleDuvar', layout: { visibility: uc ? 'visible' : 'none' },
      paint: { 'fill-extrusion-color': '#ffd166', 'fill-extrusion-opacity': 0.65, 'fill-extrusion-height': 80, 'fill-extrusion-base': 0 },
    });
    hazir = true;
    if (nokta) noktaKoy(nokta.lat, nokta.lng, $('kaynak').textContent, sonDogruluk);
  });

  // ---------- İşaretler ----------
  const elem = (sinif, html) => { const d = document.createElement('div'); d.className = sinif; if (html) d.innerHTML = html; return d; };

  const kabeIsaret = new maplibregl.Marker({ element: elem('kabe-isaret', '🕋') })
    .setLngLat([K.KABE.lng, K.KABE.lat]).addTo(harita);

  const OK_SVG = '<svg class="ok" viewBox="0 0 44 150" aria-hidden="true">' +
    '<path d="M22 150 V40" stroke="#000" stroke-opacity=".55" stroke-width="10" stroke-linecap="round"/>' +
    '<path d="M22 150 V40" stroke="#ffdf8a" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M22 2 L42 46 L22 36 L2 46 Z" fill="#ffdf8a" stroke="#5a3f00" stroke-width="3" stroke-linejoin="round"/></svg>';
  const okKutu = elem('ok-kutu', OK_SVG + '<div class="etiket">KIBLE</div>');
  // rotationAlignment 'map': ok haritayla birlikte döner, hep gerçek kıbleyi gösterir
  const okIsaret = new maplibregl.Marker({ element: okKutu, rotationAlignment: 'map', pitchAlignment: 'map' });

  const ev = new maplibregl.Marker({ element: elem('ev-kutu', '<div class="ev-nokta"></div>'), draggable: true });

  let nokta = null;       // { lat, lng }
  let kibleYon = 0;
  let sonDogruluk = null;
  let elleSecildi = false;
  let isaretlerEklendi = false;

  // KIBLE yazısı okun ucunda dursun ama harita dönünce yazı ters dönmesin
  function etiketiDuzelt() {
    const ekranAci = kibleYon - harita.getBearing();
    okKutu.querySelector('.etiket').style.transform = 'translate(-50%, -50%) rotate(' + (-ekranAci) + 'deg)';
  }

  // Metre cinsinden daire (GPS doğruluğu için)
  function daire(lat, lng, metre) {
    const nk = [];
    for (let i = 0; i <= 64; i++) {
      const a = i / 64 * 2 * Math.PI;
      nk.push([lng + (metre * Math.sin(a)) / (111320 * Math.cos(lat * Math.PI / 180)), lat + (metre * Math.cos(a)) / 110540]);
    }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [nk] } };
  }

  // Evinden kıble yönünde 500 m uzunluğunda, 2,4 m kalınlığında ince şerit (3D'de yükseltilir)
  function kibleDuvari(lat, lng, yon) {
    const r = yon * Math.PI / 180, mEnlem = 110540, mBoylam = 111320 * Math.cos(lat * Math.PI / 180);
    const kay = (kuzey, dogu) => [lng + dogu / mBoylam, lat + kuzey / mEnlem];
    const ileri = d => [d * Math.cos(r), d * Math.sin(r)];
    const yan = w => [-w * Math.sin(r), w * Math.cos(r)];
    const nk = [[3, -1.2], [500, -1.2], [500, 1.2], [3, 1.2], [3, -1.2]].map(([d, w]) => {
      const [k1, d1] = ileri(d), [k2, d2] = yan(w);
      return kay(k1 + k2, d1 + d2);
    });
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [nk] } };
  }

  let cizgiListe = [];
  function noktaKoy(lat, lng, kaynakYazi, gpsDogruluk) {
    lng = derece360(lng + 180) - 180;
    nokta = { lat, lng };
    sonDogruluk = gpsDogruluk || null;
    kibleYon = K.kibleYonu(lat, lng);
    const km = K.kabeyeMesafe(lat, lng);
    cizgiListe = K.kibleCizgisi(lat, lng, 600).map(([a, b]) => [b, a]); // MapLibre sırası: [boylam, enlem]

    if (hazir) {
      harita.getSource('kible').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: cizgiListe } });
      harita.getSource('dogruluk').setData(gpsDogruluk ? daire(lat, lng, gpsDogruluk) : bos);
      harita.getSource('kibleDuvar').setData(kibleDuvari(lat, lng, kibleYon));
    }
    kabeIsaret.setLngLat(cizgiListe[cizgiListe.length - 1]); // 180. meridyeni aşan çizgide Kâbe işareti çizginin ucunda dursun

    ev.setLngLat([lng, lat]);
    okIsaret.setLngLat([lng, lat]).setRotation(kibleYon);
    if (!isaretlerEklendi) { okIsaret.addTo(harita); ev.addTo(harita); isaretlerEklendi = true; }
    etiketiDuzelt();

    $('derece').textContent = sayi(kibleYon, 1) + '°';
    $('yonAdi').textContent = K.yonAdi(kibleYon);
    $('mesafe').textContent = "Kâbe'ye " + sayi(km, km < 10 ? 2 : 0) + ' km';
    $('kaynak').textContent = kaynakYazi || '';
    window.dispatchEvent(new CustomEvent('kible-nokta'));
  }

  // Noktayı elle taşı: sürükle ya da haritaya dokun
  ev.on('drag', () => { elleSecildi = true; const p = ev.getLngLat(); noktaKoy(p.lat, p.lng, '✋ Elle taşındı'); });
  ev.on('dragend', () => { gpsDurdur(); ipucu('Tamam. Çizgi artık bu noktadan çıkıyor.'); });
  harita.on('click', e => {
    elleSecildi = true;
    gpsDurdur();
    noktaKoy(e.lngLat.lat, e.lngLat.lng, '✋ Elle seçildi');
  });

  // ---------- Döndürme ----------
  const kaydirici = $('donmeKaydirici');
  function donmeyiGoster() {
    const b = Math.round(derece360(harita.getBearing())) % 360;
    $('kuzeyIgne').style.transform = 'rotate(' + (-harita.getBearing()) + 'deg)';
    if (document.activeElement !== kaydirici) kaydirici.value = b;
    $('donmeYazi').textContent = b + '°';
    etiketiDuzelt();
  }
  harita.on('rotate', donmeyiGoster);
  kaydirici.addEventListener('input', () => harita.setBearing(+kaydirici.value));
  kaydirici.addEventListener('change', () => kaydirici.blur());
  // ⟲ ⟳ düğmeleri: dokununca 1°, basılı tutunca sürekli döner
  function basiliTut(dugme, adim) {
    let zaman = null, tekrar = null;
    const bitir = () => { clearTimeout(zaman); clearInterval(tekrar); };
    dugme.addEventListener('pointerdown', e => {
      e.preventDefault();
      bitir();
      harita.setBearing(harita.getBearing() + adim);
      zaman = setTimeout(() => { tekrar = setInterval(() => harita.setBearing(harita.getBearing() + adim), 40); }, 350);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => dugme.addEventListener(t, bitir));
  }
  basiliTut($('btnSola'), -1);
  basiliTut($('btnSaga'), 1);
  $('btnKibleYukari').onclick = () => {
    if (!nokta) { ipucu('Önce noktayı evine koy.'); return; }
    harita.easeTo({ bearing: kibleYon, duration: 600 });
    ipucu('Kıble şimdi ekranın tam yukarısı ⬆️ Telefonu, ekrandaki evinle aynı duruşa getir.', 6000);
  };
  $('kuzey').onclick = () => harita.easeTo({ bearing: 0, duration: 500 });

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
    const yer = [k.coords.longitude, k.coords.latitude];
    noktaKoy(k.coords.latitude, k.coords.longitude, '📡 GPS ±' + Math.round(d) + ' m', d);
    if (ilk) harita.jumpTo({ center: yer, zoom: d > 300 ? 14 : d > 60 ? 16 : 18 });
    else if (!harita.getBounds().contains(yer)) harita.panTo(yer);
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
    // Alt çubuklar iki sıraya taşabilir: baloncuğu hep onların üstüne koy
    const alt = $('alt').getBoundingClientRect();
    d.style.bottom = (window.innerHeight - alt.top + 10) + 'px';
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
    if (!nokta) { harita.jumpTo({ center: [K.KABE.lng, K.KABE.lat], zoom: 15 }); return; }
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    cizgiListe.forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); });
    harita.fitBounds([[a, b], [c, d]], { padding: { top: 120, bottom: 190, left: 30, right: 30 }, bearing: harita.getBearing(), duration: 800 });
  };
  function isimleriAyarla(acik) {
    const g = acik ? 'visible' : 'none';
    const uygula = () => { harita.setLayoutProperty('yollar', 'visibility', g); harita.setLayoutProperty('yerler', 'visibility', g); };
    if (hazir) uygula(); else harita.once('load', uygula);
    $('btnIsim').setAttribute('aria-pressed', String(acik));
    try { localStorage.setItem('kiblegahIsimler', acik ? '1' : '0'); } catch (x) { /* önemli değil */ }
  }
  // ---------- 3D ----------
  let uc = false;
  function ucBoyut(acik) {
    uc = acik;
    const g = acik ? 'visible' : 'none';
    if (hazir) { harita.setLayoutProperty('binalar', 'visibility', g); harita.setLayoutProperty('kibleDuvar', 'visibility', g); }
    else harita.once('load', () => harita.setLayoutProperty('binalar', 'visibility', g));
    const b = $('btn3D');
    b.setAttribute('aria-pressed', String(acik));
    b.textContent = acik ? '🗺️ 2D' : '🧊 3D';
    if (acik) {
      harita.setMaxPitch(70);
      harita.touchPitch.enable();
      harita.easeTo({ pitch: 60, zoom: Math.max(harita.getZoom(), 16.5), duration: 900 });
      ipucu('3D açık 🧊 İki parmakla yukarı-aşağı kaydırarak haritayı eğebilirsin. Bazı binalar haritada olmayabilir.', 7000);
    } else {
      harita.touchPitch.disable();
      harita.easeTo({ pitch: 0, duration: 600 });
      harita.once('moveend', () => { if (!uc) harita.setMaxPitch(0); });
    }
  }
  $('btn3D').onclick = () => ucBoyut(!uc);

  $('btnIsim').onclick = () => isimleriAyarla($('btnIsim').getAttribute('aria-pressed') !== 'true');
  try { if (localStorage.getItem('kiblegahIsimler') === '1') isimleriAyarla(true); } catch (x) { /* önemli değil */ }

  $('btnYardim').onclick = () => { $('yardimPerde').hidden = false; };
  document.querySelectorAll('.perde .kapat').forEach(b => { b.onclick = () => { b.closest('.perde').hidden = true; }; });
  document.querySelectorAll('.perde').forEach(p => p.addEventListener('click', e => { if (e.target === p && p.id !== 'acilis') p.hidden = true; }));

  // ---------- Arama (Photon / OpenStreetMap) ----------
  // Yazılan kelime gider. Yakındaki sonuçlar önde gelsin diye haritanın ORTASI
  // kabaca (yaklaşık 10 km'ye yuvarlanmış) eklenir; GPS konumu gönderilmez.
  const araKutu = $('araKutu'), araSonuc = $('araSonuc'), araDurum = $('araDurum');
  const ARA_IKON = { place_of_worship: '🕌', mosque: '🕌', school: '🏫', hospital: '🏥', pharmacy: '💊', university: '🎓', park: '🌳', restaurant: '🍽️', cafe: '☕', hotel: '🏨', bus_station: '🚌', station: '🚉', aerodrome: '✈️' };
  const ARA_TUR = { city: '🏙️', town: '🏘️', village: '🏡', district: '🏘️', locality: '📍', street: '🛣️', house: '🏠', county: '🗺️', state: '🗺️', country: '🌍' };
  let araSira = 0, araZaman = null;
  function araAc() {
    $('araPerde').hidden = false;
    setTimeout(() => { araKutu.focus(); araKutu.select(); }, 50);
  }
  function sonucYaz(f) {
    const p = f.properties || {};
    const ad = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || 'Adsız yer';
    const alt = [p.name && p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '', p.district, p.city, p.state, p.countrycode && p.countrycode !== 'TR' ? p.country : '']
      .filter((x, i, l) => x && x !== ad && l.indexOf(x) === i).join(', ');
    const ikon = ARA_IKON[p.osm_value] || (p.osm_key === 'place' ? ARA_TUR[p.osm_value] : '') || ARA_TUR[p.type] || '📍';
    return { ad, alt, ikon };
  }
  function yereGit(f) {
    const [lng, lat] = f.geometry.coordinates, p = f.properties || {}, y = sonucYaz(f);
    $('araPerde').hidden = true;
    araKutu.blur();
    gpsDurdur();
    elleSecildi = true;
    noktaKoy(lat, lng, '🔍 ' + y.ad);
    const genis = p.extent && (Math.abs(p.extent[2] - p.extent[0]) > 0.003 || Math.abs(p.extent[1] - p.extent[3]) > 0.003);
    if (genis) {
      harita.fitBounds([[p.extent[0], p.extent[3]], [p.extent[2], p.extent[1]]], { padding: { top: 120, bottom: 190, left: 30, right: 30 }, bearing: harita.getBearing(), maxZoom: 17, duration: 0 });
      ipucu(y.ad + ' bulundu. Nokta ortasına kondu; tam yeri için evine ya da camiye dokun.', 8000);
    } else {
      harita.jumpTo({ center: [lng, lat], zoom: 18 });
      ipucu(y.ad + ' ✔ Nokta tam üstünde değilse sürükle ya da doğru yere dokun.', 7000);
    }
  }
  function sonuclariCiz(liste, yazi) {
    araSonuc.replaceChildren();
    if (!liste.length) { araDurum.textContent = '"' + yazi + '" bulunamadı. Başka türlü yaz (ör. ilçe ya da şehir adını da ekle).'; return; }
    araDurum.textContent = liste.length + ' sonuç. Birine dokun:';
    liste.forEach(f => {
      const y = sonucYaz(f), li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      const i = document.createElement('span'); i.className = 'ikon'; i.textContent = y.ikon;
      const m = document.createElement('span'); m.className = 'ad'; m.textContent = y.ad;
      const uz = f.mesafe == null ? '' : f.mesafe < 1000 ? Math.round(f.mesafe / 10) * 10 + ' m' : sayi(f.mesafe / 1000, 1) + ' km';
      const altYazi = [uz, y.alt].filter(Boolean).join(' · ');
      if (altYazi) { const s = document.createElement('small'); s.textContent = altYazi; m.append(s); }
      b.append(i, m);
      b.onclick = () => yereGit(f);
      li.append(b); araSonuc.append(li);
    });
  }
  async function ara(yazi) {
    yazi = (yazi || '').trim();
    if (yazi.length < 2) { araSonuc.replaceChildren(); return; }
    // Koordinat yazıldıysa (41.0082, 28.9784) doğrudan oraya git
    const k = yazi.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (k) {
      const lat = parseFloat(k[1]), lng = parseFloat(k[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) { yereGit({ geometry: { coordinates: [lng, lat] }, properties: { name: lat + ', ' + lng } }); return; }
    }
    const sira = ++araSira;
    araDurum.textContent = '🔍 Aranıyor…';
    const m = harita.getCenter();
    const u = 'https://photon.komoot.io/api/?lang=default&limit=10&q=' + encodeURIComponent(yazi) +
      (harita.getZoom() >= 6 ? '&lat=' + m.lat.toFixed(1) + '&lon=' + m.lng.toFixed(1) : '');
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      if (sira !== araSira) return;
      const gor = new Set(); // aynı yer iki kez görünmesin
      sonuclariCiz((j.features || []).filter(f => { const y = sonucYaz(f), a = y.ad + '|' + y.alt; if (gor.has(a)) return false; gor.add(a); return true; }), yazi);
    } catch (x) {
      if (sira !== araSira) return;
      araDurum.textContent = navigator.onLine === false ? 'İnternet yok. Arama için internet gerekir.' : 'Arama şu an yapılamadı. Biraz sonra tekrar dene.';
    }
  }
  $('btnAra').onclick = araAc;
  $('araForm').onsubmit = e => { e.preventDefault(); clearTimeout(araZaman); ara(araKutu.value); };
  araKutu.addEventListener('input', () => { clearTimeout(araZaman); araZaman = setTimeout(() => ara(araKutu.value), 600); });
  // "Camileri bul": yazılan semtteki (ya da kutu boşsa haritada görünen yerdeki) camiler, yakından uzağa
  const mesafeM = (a, b, c, d) => Math.hypot((d - b) * 111320 * Math.cos(a * Math.PI / 180), (c - a) * 110574);
  async function camileriBul() {
    clearTimeout(araZaman);
    const sira = ++araSira, yazi = araKutu.value.trim().replace(/\s*(camii|camileri|cami|mescit|mescidi)$/i, '');
    araSonuc.replaceChildren();
    try {
      if (yazi.length >= 2) {
        araDurum.textContent = '🔍 "' + yazi + '" aranıyor…';
        const m = harita.getCenter();
        const r = await fetch('https://photon.komoot.io/api/?lang=default&limit=8&q=' + encodeURIComponent(yazi) + (harita.getZoom() >= 6 ? '&lat=' + m.lat.toFixed(1) + '&lon=' + m.lng.toFixed(1) : ''));
        const alan = f => { const e = f.properties.extent; return e ? Math.abs((e[2] - e[0]) * (e[1] - e[3])) : 0; };
        const yerler = ((await r.json()).features || []).filter(f => f.properties.osm_key === 'place' || f.properties.osm_key === 'boundary' || f.properties.osm_key === 'highway' || alan(f) > 0)
          .map((f, i) => ({ f, i })).sort((a, b) => (alan(b.f) > 1e-5) - (alan(a.f) > 1e-5) || a.i - b.i).map(x => x.f);
        if (sira !== araSira) return;
        if (!yerler.length) { araDurum.textContent = '"' + yazi + '" bulunamadı. Semt ya da mahalle adını başka türlü yaz.'; return; }
        if (yerler.length === 1) return camilerAlanda(yerler[0], sira);
        // Aynı isimde birden çok yer: hangisi?
        araDurum.textContent = 'Hangi "' + yazi + '"? Seç, oradaki camileri listeleyeyim:';
        yerler.slice(0, 6).forEach(f => {
          const y = sonucYaz(f), li = document.createElement('li'), b = document.createElement('button');
          b.type = 'button';
          const i = document.createElement('span'); i.className = 'ikon'; i.textContent = '🕌';
          const mm = document.createElement('span'); mm.className = 'ad'; mm.textContent = y.ad;
          if (y.alt) { const s = document.createElement('small'); s.textContent = y.alt; mm.append(s); }
          b.append(i, mm);
          b.onclick = () => camilerAlanda(f, ++araSira);
          li.append(b); araSonuc.append(li);
        });
        return;
      }
      if (harita.getZoom() < 11) { araDurum.textContent = 'Önce haritayı bir semte yaklaştır ya da kutuya semt/mahalle adı yaz, sonra tekrar bas.'; return; }
      const b = harita.getBounds(), c = harita.getCenter();
      // Çok yakınlaşılmışsa en az ~1,5 km'lik bir alana bak
      const xd = Math.max(0.009, (b.getEast() - b.getWest()) / 2), yd = Math.max(0.007, (b.getNorth() - b.getSouth()) / 2);
      await camileriListele([c.lng - xd, c.lat - yd, c.lng + xd, c.lat + yd], [c.lng, c.lat], 'Çevredeki bölge', sira);
    } catch (x) {
      if (sira !== araSira) return;
      araDurum.textContent = navigator.onLine === false ? 'İnternet yok. Arama için internet gerekir.' : 'Arama şu an yapılamadı. Biraz sonra tekrar dene.';
    }
  }
  function camilerAlanda(f, sira) {
    const [lng, lat] = f.geometry.coordinates, e = f.properties.extent;
    // En az ~1,5 km, en çok ~15 km genişlikte bir alan
    const yd = Math.min(0.07, Math.max(0.007, e ? Math.abs(e[1] - e[3]) / 2 : 0)), xd = Math.min(0.09, Math.max(0.009, e ? Math.abs(e[2] - e[0]) / 2 : 0));
    const mx = e ? (e[0] + e[2]) / 2 : lng, my = e ? (e[1] + e[3]) / 2 : lat;
    return camileriListele([mx - xd, my - yd, mx + xd, my + yd], [lng, lat], sonucYaz(f).ad, sira).catch(() => {
      if (sira === araSira) araDurum.textContent = 'Arama şu an yapılamadı. Biraz sonra tekrar dene.';
    });
  }
  async function camileriListele(kutu, merkez, yerAdi, sira) {
    araSonuc.replaceChildren();
    {
      araDurum.textContent = '🕌 ' + yerAdi + ' içindeki camiler aranıyor…';
      const bbox = kutu.map(x => x.toFixed(4)).join(',');
      const sorgu = q => fetch('https://photon.komoot.io/api/?lang=default&limit=50&osm_tag=amenity:place_of_worship&bbox=' + bbox + '&q=' + q).then(r => r.json()).then(j => j.features || []).catch(() => []);
      const hepsi = (await Promise.all([sorgu('camii'), sorgu('mescit')])).flat();
      if (sira !== araSira) return;
      const gor = new Set(), liste = [];
      for (const f of hepsi) {
        const p = f.properties || {}, a = p.osm_type + p.osm_id;
        if (gor.has(a) || /kilise|church|sinagog|synagogue|havra|cemevi/i.test(p.name || '')) continue;
        gor.add(a);
        const [lng, lat] = f.geometry.coordinates;
        f.mesafe = mesafeM(merkez[1], merkez[0], lat, lng);
        liste.push(f);
      }
      liste.sort((a, b) => a.mesafe - b.mesafe);
      if (!liste.length) { araDurum.textContent = yerAdi + ' içinde haritada kayıtlı cami bulunamadı. Biraz uzaklaştırıp tekrar dene.'; return; }
      sonuclariCiz(liste.slice(0, 40), yerAdi);
      araDurum.textContent = '🕌 ' + yerAdi + ': ' + Math.min(40, liste.length) + ' cami (yakından uzağa). Birine dokun:';
    }
  }
  $('btnCamiler').onclick = camileriBul;

  // Pusula ekranı (pusula.js) buradaki bilgileri kullanır
  window.Kiblegah = { nokta: () => nokta, kibleYon: () => kibleYon, kaynak: () => $('kaynak').textContent, konumBul, ipucu };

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
        harita.jumpTo({ center: [y.lng, y.lat], zoom: 18 });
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
