import { seededRandom, setSeed } from './seededRandom';

// 6x6 Şablonlar (1: Güneş, 2: Ay)
const TEMPLATES = [
  [
    [1, 2, 1, 2, 1, 2], [2, 1, 2, 1, 2, 1], [1, 1, 2, 2, 1, 2],
    [2, 2, 1, 1, 2, 1], [1, 2, 1, 2, 2, 1], [2, 1, 2, 1, 1, 2]
  ],
  [
    [2, 1, 1, 2, 1, 2], [1, 2, 2, 1, 2, 1], [2, 1, 1, 2, 2, 1],
    [1, 2, 2, 1, 1, 2], [2, 1, 2, 2, 1, 1], [1, 2, 1, 1, 2, 2]
  ],
  [
    [1, 2, 2, 1, 2, 1], [2, 1, 1, 2, 1, 2], [1, 2, 2, 1, 1, 2],
    [2, 1, 1, 2, 2, 1], [1, 2, 2, 1, 2, 1], [2, 1, 1, 2, 1, 2]
  ]
];

export const generateTango = (difficulty, dateSeed) => {
  try {
    if (dateSeed) setSeed(dateSeed);

    const templateIndex = Math.floor(seededRandom() * TEMPLATES.length);
    // Şablonun kopyasını al
    const solvedBoard = JSON.parse(JSON.stringify(TEMPLATES[templateIndex]));
    const puzzleBoard = JSON.parse(JSON.stringify(solvedBoard));
    
    let cellsToRemove = difficulty === 'ZOR' ? 24 : difficulty === 'ORTA' ? 18 : 14;
    let attempts = 0;

    while (cellsToRemove > 0 && attempts < 200) {
      const r = Math.floor(seededRandom() * 6);
      const c = Math.floor(seededRandom() * 6);
      
      if (puzzleBoard[r][c] !== 0) {
        puzzleBoard[r][c] = 0;
        cellsToRemove--;
      }
      attempts++;
    }

    return { puzzle: puzzleBoard, solved: solvedBoard };
  } catch (error) {
    console.error("Generator Error:", error);
    // Hata olursa varsayılan ilk şablonu dön (Çökmemesi için)
    return { 
        puzzle: JSON.parse(JSON.stringify(TEMPLATES[0])), 
        solved: JSON.parse(JSON.stringify(TEMPLATES[0])) 
    };
  }
};