import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// --- 1. PUANLAMA ---
const RULES = {
  KOLAY: { basePoints: 500, targetTime: 120 },
  ORTA:  { basePoints: 1000, targetTime: 240 },
  ZOR:   { basePoints: 1500, targetTime: 360 } 
};

export const calculateQueensScore = (difficulty, timeSeconds) => {
    const level = difficulty ? difficulty.toUpperCase() : 'ORTA';
    const settings = RULES[level] || RULES.ORTA;
    const safeTime = timeSeconds > 0 ? timeSeconds : 1;
    let score = settings.basePoints;

    if (safeTime < settings.targetTime) {
        const bonus = (settings.targetTime - safeTime) * 2; 
        score += bonus;
    } else {
        const penalty = (safeTime - settings.targetTime) * 1;
        const maxPenalty = settings.basePoints / 2;
        score -= Math.min(penalty, maxPenalty);
    }
    return Math.floor(Math.max(0, score));
};

// --- 2. HATA VE BİTİŞ KONTROLÜ (GÜNCELLENDİ) ---
export const getQueensErrors = (grid, regions, size) => {
    // Grid henüz yüklenmediyse boş dön
    if (!grid || !regions || grid.length === 0) {
        return { rows: [], cols: [], regions: [], touching: [], isComplete: false };
    }

    const newErrors = { rows: [], cols: [], regions: [], touching: [] };
    let queenCount = 0;

    // A. SATIR ve SÜTUN KONTROLÜ
    for (let i = 0; i < size; i++) {
        let rQ = [], cQ = [];
        for (let j = 0; j < size; j++) {
            // Sadece '1' (Kraliçe) olanları say. 2 (X) veya 3 (Auto-X) sayma.
            if (grid[i][j] === 1) {
                rQ.push(`${i}-${j}`);
                queenCount++; // Toplam kraliçe sayısını artır
            }
            if (grid[j][i] === 1) cQ.push(`${j}-${i}`);
        }
        if (rQ.length > 1) newErrors.rows.push(...rQ);
        if (cQ.length > 1) newErrors.cols.push(...cQ);
    }

    // B. BÖLGE (RENK) KONTROLÜ
    let regQ = {};
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (grid[r][c] === 1 && regions[r]) {
                const regId = regions[r][c];
                if (!regQ[regId]) regQ[regId] = [];
                regQ[regId].push(`${r}-${c}`);
            }
        }
    }
    Object.values(regQ).forEach(q => { 
        if (q.length > 1) newErrors.regions.push(...q); 
    });

    // C. TEMAS KONTROLÜ (8 Yön - Çapraz Dahil)
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (grid[r][c] === 1) {
                const neighbors = [
                    {r:r-1, c:c-1}, {r:r-1, c}, {r:r-1, c:c+1},
                    {r:r, c:c-1},               {r:r, c:c+1},
                    {r:r+1, c:c-1}, {r:r+1, c}, {r:r+1, c:c+1}
                ];
                for(let n of neighbors) {
                    if(n.r>=0 && n.r<size && n.c>=0 && n.c<size && grid[n.r][n.c] === 1) {
                        newErrors.touching.push(`${r}-${c}`);
                    }
                }
            }
        }
    }

    // D. TAMAMLANMA DURUMU
    const hasErrors = newErrors.rows.length > 0 || 
                      newErrors.cols.length > 0 || 
                      newErrors.regions.length > 0 || 
                      newErrors.touching.length > 0;
    
    // KURAL: Hata yok VE Kraliçe sayısı oyun boyutuna (size) eşit.
    const isComplete = !hasErrors && queenCount === size;

    // Konsola basarak kontrol edebilirsin (Metro terminalinde görünür)
    if (queenCount === size || hasErrors) {
        console.log(`Queen Status -> Count: ${queenCount}/${size}, Errors: ${hasErrors}, Complete: ${isComplete}`);
    }

    return { ...newErrors, isComplete };
};

// --- 3. KİMLİK ---
export const checkUserIdentity = async () => {
    try {
        let userId = await AsyncStorage.getItem('user_id');
        if (!userId) {
            userId = Crypto.randomUUID();
            await AsyncStorage.setItem('user_id', userId);
        }
        return userId;
    } catch (e) { return 'guest'; }
};