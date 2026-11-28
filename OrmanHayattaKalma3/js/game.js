// ==================== Orman Hayatta Kalma 3 ====================
// Baş Yönetmen: Entegrasyon & Kayıt Sistemi

const MAX_ENERJI = 200;
const MAX_ACLIK = 200;
const ACCLIK_OLUM = -80;
const MAX_ISI = 80;
const SAVE_KEY = "orman_hayatta_kalma_save_";

// ==================== MEVSIM SISTEMI ====================
const MEVSIMLER = ["ilkbahar","yaz","sonbahar","kış"];
const MEVSIM_AD = {ilkbahar:"İlkbahar", yaz:"Yaz", sonbahar:"Sonbahar", kış:"Kış"};
const MEVSIM_RENK = {ilkbahar:"#8FBC8F", yaz:"#FFD700", sonbahar:"#CD853F", kış:"#B0C4DE"};

// ==================== ITEM DATABASE ====================
const ITEMS = {
  odun: {
    id: 'odun',
    ad: 'Odun',
    kategori: 'temel',
    agirlik: 1.5,
    aciklama: 'Ateş yakmak ve pektoral iskender'
  },
  tas: {
    id: 'tas',
    ad: 'Taş',
    kategori: 'temel',
    agirlik: 2.0,
    aciklama: 'Barınak yapmanın temeli'
  },
  sarma: {
    id: 'sarma',
    ad: 'Sarmaşık',
    kategori: 'iyileştirici',
    agirlik: 0.4,
    aciklama: 'Enerji tazeleyen bitki'
  },
  balik: {
    id: 'balik',
    ad: 'Balık',
    kategori: 'yiyecek',
    agirlik: 0.6,
    aciklama: 'Protein açğanın kaynağı'
  },
  elma: {
    id: 'elma',
    ad: 'Elma',
    kategori: 'yiyecek',
    agirlik: 0.2,
    aciklama: 'Doğal enerji kaynağı'
  },
  mantar: {
    id: 'mantar',
    ad: 'Mantar',
    kategori: 'yiyecek',
    agirlik: 0.2,
    aciklama: 'Güçlü bir yiyecek'
  },
  cicek: {
    id: 'cicek',
    ad: 'Çiçek',
    kategori: 'ozel',
    agirlik: 0.1,
    aciklama: 'Doğanın güzeli'
  }
};

// ==================== ENVEANTER ====================
let envanter = {};

// ==================== STATE ====================
let state = {
  gun: 1,
  saat: 6,
  enerji: MAX_ENERJI,
  aciklik: MAX_ACLIK,
  isi: MAX_ISI,
  lokasyon: 'kamp',
  oyunBitti: false,
  kazandi: false
};

// ==================== KAYIT / YÜKLEME (localStorage) ====================
function saveGame(slot){
  if(slot < 1 || slot > 3) return false;
  const payload = {
    state,
    envanter,
    timestamp: Date.now()
  };
  localStorage.setItem(SAVE_KEY + slot, JSON.stringify(payload));
  return true;
}

function loadGame(slot){
  if(slot < 1 || slot > 3) return false;
  const raw = localStorage.getItem(SAVE_KEY + slot);
  if(!raw) return null;
  const data = JSON.parse(raw);
  state = data.state || state;
  envanter = data.envanter || {};
  return true;
}

function saveSlotExists(slot){
  return !!localStorage.getItem(SAVE_KEY + slot);
}

function saveSlotInfo(slot){
  const raw = localStorage.getItem(SAVE_KEY + slot);
  if(!raw) return null;
  try{
    const d = JSON.parse(raw);
    return {
      gun: d.state ? d.state.gun : 1,
      saat: d.state ? d.state.saat : 6,
      lokasyon: d.state ? d.state.lokasyon : 'kamp',
      timestamp: d.timestamp || 0
    };
  }catch(e){
    return null;
  }
}

function renderSaveSlots(){
  const list = document.getElementById('save-slots-list');
  const startSlots = document.getElementById('start-load-slots');
  const startInfo = document.getElementById('start-slot-info');
  if(!list) return;
  list.innerHTML = '';
  for(let s=1; s<=3; s++){
    const info = saveSlotInfo(s);
    const row = document.createElement('div');
    row.className = 'slot-row';
    if(info){
      const d = new Date(info.timestamp);
      row.innerHTML = `<button class="load-slot-btn" onclick="loadGameAndStart(${s})">💾 Yükle ${s}</button>
                       <span class="slot-info">Gün ${info.gun} • Saat ${String(info.saat).padStart(2,'0')}:00 • ${info.lokasyon}</span>`;
    } else {
      row.innerHTML = `<button class="load-slot-btn empty" disabled>⚪ Boş ${s}</button>
                       <span class="slot-info">Kayıt yok</span>`;
    }
    list.appendChild(row);
  }
  if(startSlots && startInfo){
    startSlots.innerHTML = '';
    for(let s=1; s<=3; s++){
      const info = saveSlotInfo(s);
      const btn = document.createElement('button');
      btn.className = 'load-slot-btn';
      btn.textContent = info ? `💾 Yükle ${s}` : `⚪ Boş ${s}`;
      btn.disabled = !info;
      btn.onclick = () => { if(info) loadGameAndStart(s); };
      startSlots.appendChild(btn);
    }
    const any = [1,2,3].some(saveSlotExists);
    startInfo.textContent = any ? 'Bir kayıt seçin.' : 'Kayıtlı oyun yok.';
  }
}

// ==================== OYUN FONKSİYONLARI ====================
let mevsimTimer = null;

function mevsimDegistir(){
  const idx = MEVSIMLER.indexOf(state.mevsim || 'ilkbahar');
  state.mevsim = MEVSIMLER[(idx + 1) % 4];
  log("Mevsim değişti: " + MEVSIM_AD[state.mevsim], "ok");
  arayuz();
}

function baslatMevsimTimer(){
  if(mevsimTimer) return;
  mevsimTimer = setInterval(()=>{
    if(state.oyunBitti) return;
    mevsimDegistir();
  }, 300000); // 5 dakikada bir mevsim değişimi (test için kısa)
}

function durdurMevsimTimer(){
  if(mevsimTimer){ clearInterval(mevsimTimer); mevsimTimer = null; }
}

// ==================== OYUN DÖNGÜSÜ (GAME LOOP) ====================
let gameLoopTimer = null;

function kontrol(){
  if(state.oyunBitti) return;

  const aciklik = Number(state.aciklik || MAX_ACLIK);
  const isi = Number(state.isi || MAX_ISI);
  const enerji = Number(state.enerji || MAX_ENERJI);

  if(aciklik <= ACCLIK_OLUM){
    bitir("Öldün: Açlık sınırına ulaştın (−80).", "danger");
    return;
  }
  if(isi <= 0){
    bitir("Öldün: Soğuktan ölüdün (hipotermi).", "danger");
    return;
  }
  if(enerji <= 0 && aciklik <= 0){
    bitir("Öldün: Enerji ve açlık tükendi.", "danger");
    return;
  }

  const gun = Number(state.gun || 1);
  if(gun >= 180 && !state.kazandi){
    state.kazandi = true;
    state.oyunBitti = true;
    durdurGameLoop();
    bitir("🎉 TEBRİKLER! 180 gün hayatta kaldınız! Ormanın efendisi oldunuz.", "ok");
  }
}

function bitir(mesaj, sinif="danger"){
  state.oyunBitti = true;
  durdurGameLoop();
  durdurMevsimTimer();
  try{
    const go = document.getElementById('game-over');
    const msg = document.getElementById('game-over-message');
    const title = document.getElementById('game-over-title');
    if(go && msg){
      if(title) title.textContent = state.kazandi ? "🏆 KAZANDIN!" : "☠️ OYUN BİTTİ";
      msg.textContent = mesaj;
      go.classList.remove('hidden');
    }
  }catch(e){}
  log(mesaj, sinif);
}

function azaltDegerler(){
  if(state.oyunBitti || isActionRunning) return;

  // Enerji: her 10 dakikada -10
  state.enerji = Math.max(0, state.enerji - 10);
  // Açlık: her saat -20 (sabit kural)
  state.aciklik = Math.max(-100, state.aciklik - 20);
  // Isı: gece -2, gündüz -1
  const gece = !(state.saat >= 6 && state.saat < 20);
  state.isi = Math.max(0, state.isi - (gece ? 2 : 1));

  arayuz();
  kontrol();
}

let isActionRunning = false;

function baslatGameLoop(){
  if(gameLoopTimer) return;
  gameLoopTimer = setInterval(()=>{
    azaltDegerler();
  }, 300000); // 5 dakikada bir (test için kısa)
}

function durdurGameLoop(){
  if(gameLoopTimer){ clearInterval(gameLoopTimer); gameLoopTimer = null; }
}

// ==================== BASLANGIÇ ====================
function baslat(){
  // Başlangıç fonksiyonu: HUD'ı güncelle.
  arayuz();
}

function yeniOyun(){
  console.log("Yeni Oyun başlatılıyor...");
  // 1. Tüm oyun değişkenlerini temiz sıfırla
  state = {
    gun: 1,
    saat: 6,
    enerji: MAX_ENERJI,
    aciklik: MAX_ACLIK,
    isi: MAX_ISI,
    lokasyon: 'kamp',
    oyunBitti: false,
    kazandi: false,
    mevsim: 'ilkbahar'
  };
  envanter = {};

  // 2. Kayıt slotlarını kontrol et ve ilk boş slota kaydet
  let saved = false;
  for(let s=1; s<=3; s++){
    if(!saveSlotExists(s)){
      saveGame(s);
      saved = true;
      break;
    }
  }
  // Tüm slot doluysa Save 1'i üzerine yaz
  if(!saved){
    saveGame(1);
    log("UYARI: Tüm kayıt dolu, Save 1 üzerine yazıldı.");
  }

  // 3. Kayıt slotlarını güncelle
  renderSaveSlots();

  // 4. Test itemleri
  malzemeEkle('odun', 5);
  malzemeEkle('balik', 2);
  malzemeEkle('sarma', 3);

  // Oyun döngülerini başlat
  durdurGameLoop();
  durdurMevsimTimer();
  baslatGameLoop();
  baslatMevsimTimer();
  arayuz();
  
  // Açılış ekranını kesin kapat
  const startScreen = document.getElementById('start-screen');
  if(startScreen) startScreen.style.display = 'none';
  
  console.log("Yeni Oyun başarıyla başlatıldı.");
}

function malzemeEkle(id, miktar){
  if(!ITEMS[id]) return false;
  if(!envanter) envanter = {};
  envanter[id] = (envanter[id] || 0) + miktar;
  return true;
}

function malzemeAl(id, miktar){
  if(!ITEMS[id]) return false;
  if(!envanter) envanter = {};
  envanter[id] = Math.max(0, (envanter[id] || 0) - (miktar || 1));
  return true;
}

function log(msg, cls="ok"){
  try{
    const el = document.getElementById('log-messages');
    if(!el) return;
    const d = document.createElement('div');
    d.className = 'log-item ' + cls;
    d.textContent = '> ' + msg;
    el.prepend(d);
    if(el.children.length > 120) el.lastElementChild.remove();
  }catch(e){ console.log("LOG:", msg); }
}

function malzemeVar(id, miktar){
  if(!envanter) return false;
  return (envanter[id] || 0) >= (miktar || 1);
}

function loadGameAndStart(slot){
  if(loadGame(slot)){
    document.getElementById('start-screen').style.display = 'none';
    const go = document.getElementById('game-over');
    if(go) go.classList.add('hidden');
    arayuz();
    renderSaveSlots();
  } else {
    alert('Kayıt bulunamadı!');
  }
}

// ==================== ARAYÜZ ====================
function arayuz(){
  const grid = document.getElementById('inventory-grid');
  if(grid){
    grid.innerHTML = '';
    if(!envanter) envanter = {};
    for(const [id, miktar] of Object.entries(envanter)){
      if(miktar > 0){
        const m = ITEMS[id];
        if(m){
          const chip = document.createElement('span');
          chip.className = 'chip';
          chip.textContent = m.ad + ' x' + miktar;
          if(m.kategori === 'yiyecek') chip.style.background = '#03dac6';
          else if(m.kategori === 'temel') chip.style.background = '#cf6679';
          else if(m.kategori === 'iyileştirici') chip.style.background = '#00c99d';
          else chip.style.background = '#bb86fc';
          grid.appendChild(chip);
        }
      }
    }
    if(Object.keys(envanter).length === 0){
      grid.innerHTML = '<span style="color:#666;">Envanter bos</span>';
    }
  }

  // HUD güncelle
  const el = id => document.getElementById(id);
  if(el('hud-day')) el('hud-day').textContent = state.gun || 1;
  if(el('hud-time')) el('hud-time').textContent = String(state.saat || 6).padStart(2,'0') + ':00';
  if(el('hud-season')) el('hud-season').textContent = MEVSIM_AD[state.mevsim || 'ilkbahar'];
  if(el('hud-energy-val')) el('hud-energy-val').textContent = state.enerji || MAX_ENERJI;
  if(el('hud-hunger-val')) el('hud-hunger-val').textContent = state.aciklik || MAX_ACLIK;
  if(el('hud-heat-val')) el('hud-heat-val').textContent = state.isi || MAX_ISI;
  if(el('weight-info')) el('weight-info').textContent = 'Ağırlık: 0 / 40 kg';

  // Modal bilgi
  const info = el('settings-info');
  if(info) info.textContent = `Gün ${state.gun || 1} • Saat ${String(state.saat||6).padStart(2,'0')}:00 • ${state.lokasyon || 'kamp'}`;
}

// ==================== AYARLAR / KAYIT MODALI ====================
function openSettings(){
  const modal = document.getElementById('settings-modal');
  if(modal) modal.classList.remove('hidden');
  renderSaveSlots();
}

function closeSettings(){
  const modal = document.getElementById('settings-modal');
  if(modal) modal.classList.add('hidden');
}

function resetGame(){
  if(!confirm('Oyunu sıfırlamak istediğinize emin misiniz? Tüm ilerleme kaybolacak.')) return;
  yeniOyun();
}

// ==================== OLAY YONETIMI ====================
document.addEventListener('DOMContentLoaded', function(){
  // Yeni oyun butonu
  const btnNew = document.getElementById('btn-new-game');
  if(btnNew){
    btnNew.addEventListener('click', function(e){
      e.preventDefault();
      console.log("Yeni Oyun butonuna tıklandı!");
      try {
        yeniOyun();
        const startScreen = document.getElementById('start-screen');
        if(startScreen) startScreen.style.display = 'none';
        console.log("Start screen gizlendi.");
      } catch (err) {
        console.error("Yeni oyun başlatılırken hata oluştu:", err);
      }
    });
  }

  // Kayıtlı oyunu aç butonu
  const btnLoad = document.getElementById('btn-load-game');
  if(btnLoad){
    btnLoad.addEventListener('click', function(){
      document.getElementById('start-load-slots').classList.remove('hidden');
      renderSaveSlots();
    });
  }

  // Geri butonu (start screen)
  const btnBack = document.getElementById('btn-back-to-start');
  if(btnBack){
    btnBack.addEventListener('click', function(){
      document.getElementById('start-load-slots').classList.add('hidden');
    });
  }

  // Ayarlar / Kayıt modalı
  const btnSettings = document.getElementById('btn-settings');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const btnNewGameSettings = document.getElementById('btn-new-game-settings');
  const btnResetGame = document.getElementById('btn-reset-game');

  if(btnSettings) btnSettings.addEventListener('click', openSettings);
  if(btnCloseSettings) btnCloseSettings.addEventListener('click', closeSettings);
  if(btnNewGameSettings){
    btnNewGameSettings.addEventListener('click', function(){
      yeniOyun();
      closeSettings();
    });
  }
  if(btnResetGame){
    btnResetGame.addEventListener('click', resetGame);
  }

  // Başlangıçta envanteri test et (ilk önce odunu ekle)
  malzemeEkle('odun', 5);
  if(!malzemeVar('odun', 1)){
    console.error('ENVOANTAR BUG: Odun eklenmedi!');
  }

  // İlk render ve oyun döngüsü
  renderSaveSlots();
  arayuz();
  // Oyun döngüleri başlat (yenioyun tetiklenmeden önce)
  baslat();
  baslatGameLoop();
  baslatMevsimTimer();
});
