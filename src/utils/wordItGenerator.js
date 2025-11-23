import { seededRandom, setSeed } from './seededRandom';

// 5 Harfli Türkçe Kelimeler (Örnek Havuz)
// Not: Burayı daha sonra binlerce kelimelik bir listeyle güncelleyebilirsin.
const WORD_LIST = [
  "ABONE", "ACABA", "ACELE", "ADRES", "AHBAP", "AKREP", "ALARM", "ALBÜM", "ALKIŞ", "AMBAR",
  "ANKET", "ANTEN", "ARABA", "ARIZA", "ASANS", "ASTAR", "ATLAS", "AVANS", "AYRAN", "BADEM",
  "BAHAR", "BAKIR", "BALIK", "BANKA", "BANYO", "BARAJ", "BARIŞ", "BASIN", "BAVUL", "BAYAT",
  "BAYRA", "BEDEL", "BEDEN", "BEKAR", "BELGE", "BERAT", "BESTE", "BETON", "BEYAZ", "BIÇAK",
  "BILET", "BILGI", "BILIM", "BITKI", "BOYAL", "BÖCEK", "BÖLGE", "BÖLÜM", "BULUT", "BURUN",
  "BUZUL", "BÜTÇE", "BÜYÜK", "CADDE", "CAMİA", "CANLI", "CEVAP", "CEVİZ", "CİHAZ", "CÜMLE",
  "ÇABUK", "ÇADIR", "ÇAKIŞ", "ÇALGI", "ÇAMUR", "ÇANTA", "ÇARŞI", "ÇEKİÇ", "ÇELİK", "ÇEŞİT",
  "ÇİÇEK", "ÇİZGİ", "ÇOCUK", "ÇORAP", "ÇÖZÜM", "DAİRE", "DAMAR", "DAMLA", "DANIŞ", "DAVET",
  "DEĞER", "DELİL", "DEMİR", "DENİZ", "DETAY", "DEVİR", "DEVRE", "DİĞER", "DİLEK", "DİLİM",
  "DİREK", "DOĞAL", "DOĞRU", "DOKUZ", "DOLAP", "DOSYA", "DÖKÜM", "DÖVİZ", "DURAK", "DURUM",
  "DUVAR", "DUYGU", "DÜNYA", "DÜZEY", "EFEKT", "EĞİTİ", "EKRAN", "EKSEN", "ELMAS", "EMLAK"
];

export const generateWordIt = (cycleID) => {
    // Günlük kelime seçimi için seed ayarla
    if (cycleID) {
        setSeed(cycleID);
    } else {
        setSeed(Date.now());
    }

    const randomIndex = Math.floor(seededRandom() * WORD_LIST.length);
    const targetWord = WORD_LIST[randomIndex];

    return {
        word: targetWord,
        wordList: WORD_LIST // Doğrulama için listeyi de döndür
    };
};

export const isValidWord = (word) => {
    return WORD_LIST.includes(word);
};