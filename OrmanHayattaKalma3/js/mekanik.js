// ==================== Orman Hayatta Kalma 3 ====================
// Adim 2: Mekanik & Sistem Tasarimcisi
// BOLGE, ALET EVRIMI, AVCILIK, YARALANMA, KANTARON

// ==================== BOLGE VERileri ====================
const BOLGEler = {
  kamp: {
    ad: 'Kamp',
    aciklama: 'Guncel asama, dinlenme ve toplanma yeri',
    aktif: true,
    itemler: ['odun', 'tas', 'sarma'],
    zorluk: 1
  },
  orman: {
    ad: 'Orman',
    aciklama: 'Dogmanın derinlerinde, av ve toplama sahası',
    aktif: false,
    itemler: ['elma', 'mantar', 'sarma', 'cicek'],
    risk: 0.011, // 1/90 xolasini
    zorluk: 2
  },
  gol: {
    ad: 'Gol',
    aciklama: 'Balik ve su toplama sahası',
    aktif: false,
    itemler: ['balik', 'su', 'elma'],
    xususi: 'yamak',
    zorluk: 1
  },
  uzak_alan: {
    ad: 'Uzak Alan',
    aciklama: 'Gizli hazineler, yuksek risk yuksek odul',
    aktif: false,
    itemler: ['tasi', 'altin', 'kristal'],
    risk: 0.05,
    zorluk: 5
  }
};

// ==================== ALET EVURIMI ====================
const ALETLER = {
  balta: {
    id: 'balta',
    ad: 'Balta',
    seviye: 1,
    etkiler: { toplama: 1.5, av: 2 },
    gerekli: ['tas']
  },
  olta: {
    id: 'olta',
    ad: 'Olta',
    seviye: 1,
    etkiler: { balik: 3 },
    gerekli: ['yaprak', 'ip']
  },
  nacak: {
    id: 'nacak',
    ad: 'Nacak',
    seviye: 2,
    etkiler: { balik: 5, toplama: 2 },
    gerekli: ['balta']
  },
  asa: {
    id: 'asa',
    ad: 'Asa',
    seviye: 3,
    etkiler: { uzak_alan: true },
    gerekli: ['bambus', 'ip']
  }
};

// ==================== AVCILIK & TOPUK ====================
const AVCI_KURALLARI = {
  balik_tut: function() {
    let bolasim = Math.max(0, 50 + (ALETLER.olta ? 25 : 0));
    return Math.floor(Math.random() * bolasim);
  },
  elma_topla: function() {
    return Math.random() < (state.lokasyon === 'orman' ? 0.3 : 0.1);
  },
  mantar_topla: function() {
    return Math.random() < 0.25;
  },
  orman_xilasi: function() {
    // 1/90 xolasini
    return Math.random() < (1/90);
  }
};

// ==================== KANTARON ====================
const KANTARONLAR = {
  yaban: {
    ad: 'Yaban',
    aktif: false,
    oneri: ['sarma', 'cicek'],
    tedavi: { ruh: 20, enerji: 10, 3 }
  },
  gun: {
    ad: 'Gun',
    aktif: false,
    oneri: ['elma', 'mantar'],
    tedavi: { aciklak: 20, enerji: 15 }
  },
  kamp: {
    ad: 'Kamp',
    aktif: true,
    oneri: ['sarma', 'odun'],
    tedavi: { enerji: 30, isi: 10 }
  }
};

// ==================== BILIMCELi BOLGE ====================
const BILIMCELi = {
  ulasma: {
    gereken: 3,
    odul: 'nacak'
  },
  ilk_adim: {
    gereken: 5,
    odul: 'olta'
  }
};

// ==================== YARALANMA SISTemi ====================
const YARALANMA = {
  ormanda_xilas: function(){
    if(Math.random() < (1/90)) return {tip: 'xilas', yaralik: 0.3, tedavi: 'sarma'};
    return null;
  },
  birlesik: function(){
    return Math.random() < 0.001; // 1/1000 yaralanma
  }
};

// ==================== GUN DEGISIMI ====================
const GUN_DEGISIMI = {
  mevsimler: ['ilkbahar', 'yaz', 'sonbahar', 'kis'],
  gun: function(){
    state.gun++;
    if(state.gun > 180){
      state.kazandi = true;
      state.oyunBitti = true;
    }
    state.mevsim = GUN_DEGISIMI.mevsimler[(state.gun / 45) % 4];
  }
};

// ==================== HAVA DURumu ====================
const HAVA = {
  durumlar: ['acik', 'bulutlu', 'yağmur', 'kar', 'sis'],
  agirlik: [0.4, 0.25, 0.15, 0.1, 0.1]
};

// ==================== KISISEL BILGILER ====================
let keşif = {
  orman: false,
  gol: false,
  uzak_alan: false
};

function keşfet(bolge_id){
  if(!BOLGEler[bolge_id] || BOLGEler[bolge_id].aktif) return;
  BOLGEler[bolge_id].aktif = true;
  keşif[bolge_id] = true;
  const odul = BOLGEler[bolge_id].itemler[0];
  malzemeEkle(odul, 1);
}

function mevcut_bolge(){
  return state.lokasyon || 'kamp';
}

function bolge_aktif(m){
  if(!BOLGEler[m]) return false;
  return BOLGEler[m].aktif;
}

// ==================== EK AKSiyonlar ====================
function yemek_ye(turu){
  if(turu === 'aciklak'){
    if(malzemeVar('pisikbalik')){
      malzemeAl('pisikbalik');
      state.aciklak = Math.min(200, state.aciklak + 40);
      return true;
    }
    if(malzemeVar('pisiet')){
      malzemeAl('pisiet');
      state.aciklak = Math.min(200, state.aciklak + 40);
      return true;
    }
  }
  return false;
}

function ilerle_zaman(dakikada){
  state.dakika = (state.dakika || 0) + dakikada;
  while(state.dakika >= 60){
    state.dakika -= 60;
    state.saat = (state.saat || 6) + 1;
    if(state.saat >= 24){
      state.saat = 0;
      GUN_DEGISIMI.gun();
    }
  }
}

console.log('Mekanik & Sistem Tasarimcisi: Dosya yuklendi');