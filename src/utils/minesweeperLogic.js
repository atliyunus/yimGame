import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const RULES = {
    BASE_POINTS: 1000,
    TARGET_TIME: 120, // 2 dakika
};

// --- PUANLAMA ---
export const calculateMinesweeperScore = (timeSeconds, isWin) => {
    if (!isWin) return 0;
    
    let score = RULES.BASE_POINTS;
    if (timeSeconds < RULES.TARGET_TIME) {
        score += (RULES.TARGET_TIME - timeSeconds) * 3;
    } else {
        const penalty = (timeSeconds - RULES.TARGET_TIME);
        score -= Math.min(penalty, 500);
    }
    return Math.floor(Math.max(0, score));
};

// --- FLOOD FILL (Otomatik Açılma) ---
// Eğer boş bir kareye tıklanırsa etrafındakileri de açar
export const revealCells = (grid, r, c) => {
    const size = grid.length;
    // Sınır ve durum kontrolü
    if (r < 0 || r >= size || c < 0 || c >= size || grid[r][c].isOpen || grid[r][c].isFlagged) {
        return grid;
    }

    // Hücreyi aç
    grid[r][c].isOpen = true;

    // Eğer mayınsa patlar (Bu kontrol UI tarafında yapılır ama burada da dursun)
    if (grid[r][c].isMine) return grid;

    // Eğer sayı varsa sadece kendisi açılır, durur.
    if (grid[r][c].count > 0) return grid;

    // Eğer boşsa (0), komşulara yayıl
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            if (i !== 0 || j !== 0) {
                revealCells(grid, r + i, c + j);
            }
        }
    }
    return grid;
};

// --- KAZANMA KONTROLÜ ---
export const checkMinesweeperWin = (grid, mineCount) => {
    let closedNonMines = 0;
    const size = grid.length;

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            // Eğer mayın değilse ve hala kapalıysa oyun bitmemiştir
            if (!grid[r][c].isMine && !grid[r][c].isOpen) {
                closedNonMines++;
            }
            // Eğer açılmış bir mayın varsa oyun kaybedilmiştir (Bu kontrol click anında yapılır)
        }
    }

    // Eğer tüm güvenli hücreler açıldıysa kazanıldı
    return closedNonMines === 0;
};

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