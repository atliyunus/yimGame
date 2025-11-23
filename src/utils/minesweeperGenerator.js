import { seededRandom, setSeed } from './seededRandom';

const GRID_SIZE = 9; // 9x9 Grid
const MINES_COUNT = 12; // Toplam Mayın Sayısı

export const generateMinesweeper = (cycleID) => {
    if (cycleID) setSeed(cycleID);
    else setSeed(Date.now());

    // 1. Boş Grid Oluştur
    // Her hücre: { isMine, isOpen, isFlagged, count }
    let grid = Array(GRID_SIZE).fill().map(() => 
        Array(GRID_SIZE).fill().map(() => ({
            isMine: false,
            isOpen: false,
            isFlagged: false,
            count: 0
        }))
    );

    // 2. Mayınları Yerleştir
    let minesPlaced = 0;
    while (minesPlaced < MINES_COUNT) {
        const r = Math.floor(seededRandom() * GRID_SIZE);
        const c = Math.floor(seededRandom() * GRID_SIZE);

        if (!grid[r][c].isMine) {
            grid[r][c].isMine = true;
            minesPlaced++;
        }
    }

    // 3. Komşu Sayılarını Hesapla
    for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
            if (grid[r][c].isMine) continue;

            let mines = 0;
            // 8 Komşuya Bak
            for (let i = -1; i <= 1; i++) {
                for (let j = -1; j <= 1; j++) {
                    const nr = r + i;
                    const nc = c + j;
                    if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                        if (grid[nr][nc].isMine) mines++;
                    }
                }
            }
            grid[r][c].count = mines;
        }
    }

    return { grid, size: GRID_SIZE, mineCount: MINES_COUNT };
};