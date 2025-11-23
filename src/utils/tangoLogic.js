import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// --- 1. PUANLAMA AYARLARI ---
const RULES = {
  KOLAY: { basePoints: 500, targetTime: 180 }, // 3 dk
  ORTA:  { basePoints: 1000, targetTime: 300 }, // 5 dk
  ZOR:   { basePoints: 1500, targetTime: 480 }  // 8 dk
};

// --- 2. PUAN HESAPLAMA ---
export const calculateTangoScore = (difficulty, timeSeconds) => {
    // Zorluk stringini güvenli hale getir
    const level = difficulty ? difficulty.toUpperCase() : 'ORTA';
    const settings = RULES[level] || RULES.ORTA;

    // Eğer süre 0 gelirse (hata durumunda) 1 kabul et
    const safeTime = timeSeconds > 0 ? timeSeconds : 1;
    
    let score = settings.basePoints;

    // Hedef süreden hızlıysa bonus ver
    if (safeTime < settings.targetTime) {
        const bonus = (settings.targetTime - safeTime) * 2; // Saniye başına 2 puan bonus
        score += bonus;
    } else {
        // Hedef süre aşıldıysa ceza (Max taban puanın yarısı kadar düşebilir)
        const penalty = (safeTime - settings.targetTime) * 1; 
        const maxPenalty = settings.basePoints / 2;
        score -= Math.min(penalty, maxPenalty);
    }

    return Math.floor(Math.max(0, score));
};

// --- 3. HATA KONTROLÜ ---
export const getTangoErrors = (board) => {
    if (!board || board.length === 0) return new Set();

    const size = board.length; 
    let errors = new Set();
    const limit = size / 2; 

    // A. ÜÇLÜ TEKRAR
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const val = board[r][c];
            if (val === 0) continue;
            // Yatay
            if (c < size - 2) {
                if (val === board[r][c+1] && val === board[r][c+2]) {
                    errors.add(`${r}-${c}`); errors.add(`${r}-${c+1}`); errors.add(`${r}-${c+2}`);
                }
            }
            // Dikey
            if (r < size - 2) {
                if (val === board[r+1][c] && val === board[r+2][c]) {
                    errors.add(`${r}-${c}`); errors.add(`${r+1}-${c}`); errors.add(`${r+2}-${c}`);
                }
            }
        }
    }

    // B. EŞİTLİK KONTROLÜ
    for (let i = 0; i < size; i++) {
        // Satır kontrolü
        let rSun = 0, rMoon = 0;
        for(let c=0; c<size; c++) {
             if(board[i][c] === 1) rSun++;
             if(board[i][c] === 2) rMoon++;
        }
        if(rSun > limit) for(let c=0; c<size; c++) if(board[i][c] === 1) errors.add(`${i}-${c}`);
        if(rMoon > limit) for(let c=0; c<size; c++) if(board[i][c] === 2) errors.add(`${i}-${c}`);

        // Sütun kontrolü
        let cSun = 0, cMoon = 0;
        for(let r=0; r<size; r++) {
             if(board[r][i] === 1) cSun++;
             if(board[r][i] === 2) cMoon++;
        }
        if(cSun > limit) for(let r=0; r<size; r++) if(board[r][i] === 1) errors.add(`${r}-${i}`);
        if(cMoon > limit) for(let r=0; r<size; r++) if(board[r][i] === 2) errors.add(`${r}-${i}`);
    }

    return errors;
};

// --- 4. KİMLİK ---
export const checkUserIdentity = async () => {
    try {
        let userId = await AsyncStorage.getItem('user_id');
        if (!userId) {
            userId = Crypto.randomUUID();
            await AsyncStorage.setItem('user_id', userId);
        }
        return userId;
    } catch (e) {
        return 'guest-' + Date.now();
    }
};