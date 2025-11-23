import { seededRandom, setSeed } from './seededRandom';

// --- RENK PALETİ ---
export const TILE_COLORS = {
    2: { bg: '#EEE4DA', text: '#776E65' },
    4: { bg: '#EDE0C8', text: '#776E65' },
    8: { bg: '#F2B179', text: '#F9F6F2' },
    16: { bg: '#F59563', text: '#F9F6F2' },
    32: { bg: '#F67C5F', text: '#F9F6F2' },
    64: { bg: '#F65E3B', text: '#F9F6F2' },
    128: { bg: '#EDCF72', text: '#F9F6F2' },
    256: { bg: '#EDCC61', text: '#F9F6F2' },
    512: { bg: '#EDC850', text: '#F9F6F2' },
    1024: { bg: '#EDC53F', text: '#F9F6F2' },
    2048: { bg: '#EDC22E', text: '#F9F6F2' }, // HEDEF RENGİ
    SUPER: { bg: '#3C3A32', text: '#F9F6F2' }
};

// --- OYUN BAŞLATMA ---
export const generateMerge = (cycleID) => {
    if (cycleID) setSeed(cycleID);
    else setSeed(Date.now());

    let board = Array(4).fill().map(() => Array(4).fill(0));
    board = addRandomTile(board);
    board = addRandomTile(board);

    return { board, score: 0 };
};

// --- RASTGELE TAŞ EKLEME ---
export const addRandomTile = (board) => {
    let available = [];
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (board[r][c] === 0) available.push({ r, c });
        }
    }
    if (available.length > 0) {
        const spot = available[Math.floor(seededRandom() * available.length)];
        const value = seededRandom() < 0.9 ? 2 : 4;
        board[spot.r][spot.c] = value;
    }
    return board;
};

// --- PUAN HESAPLAMA (YENİ) ---
export const calculateFinalMergeScore = (currentScore, timeSeconds, isWin) => {
    if (!isWin) return currentScore; // Kaybettiyse sadece topladığı puan

    // Hedef Süre: 5 dakika (300 saniye)
    const TARGET_TIME = 300;
    let timeBonus = 0;

    if (timeSeconds < TARGET_TIME) {
        // Her saniye için 5 puan bonus
        timeBonus = (TARGET_TIME - timeSeconds) * 5;
    }

    // 2048'e ulaşma ödülü: 2000 Puan
    return currentScore + 2000 + timeBonus;
};

// --- HAREKET MANTIĞI ---
export const moveBoard = (board, direction) => {
    let newBoard = JSON.parse(JSON.stringify(board));
    let scoreAdd = 0;
    let moved = false;
    const size = 4;

    if (direction === 'RIGHT') newBoard = rotateBoard(newBoard, 2);
    else if (direction === 'UP') newBoard = rotateBoard(newBoard, 3);
    else if (direction === 'DOWN') newBoard = rotateBoard(newBoard, 1);

    for (let r = 0; r < size; r++) {
        let row = newBoard[r].filter(val => val !== 0);
        let newRow = [];
        let skip = false;

        for (let i = 0; i < row.length; i++) {
            if (skip) { skip = false; continue; }
            if (i < row.length - 1 && row[i] === row[i + 1]) {
                const mergedVal = row[i] * 2;
                newRow.push(mergedVal);
                scoreAdd += mergedVal;
                skip = true;
            } else {
                newRow.push(row[i]);
            }
        }
        while (newRow.length < size) newRow.push(0);
        if (JSON.stringify(newBoard[r]) !== JSON.stringify(newRow)) moved = true;
        newBoard[r] = newRow;
    }

    if (direction === 'RIGHT') newBoard = rotateBoard(newBoard, 2);
    else if (direction === 'UP') newBoard = rotateBoard(newBoard, 1);
    else if (direction === 'DOWN') newBoard = rotateBoard(newBoard, 3);

    return { board: newBoard, score: scoreAdd, moved };
};

const rotateBoard = (board, count = 1) => {
    let newBoard = board;
    for (let c = 0; c < count; c++) {
        newBoard = newBoard[0].map((val, index) => newBoard.map(row => row[index]).reverse());
    }
    return newBoard;
};

// --- OYUN BİTTİ Mİ? ---
export const checkGameOver = (board) => {
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            if (board[r][c] === 0) return false;
            if (c < 3 && board[r][c] === board[r][c+1]) return false;
            if (r < 3 && board[r][c] === board[r+1][c]) return false;
        }
    }
    return true;
};