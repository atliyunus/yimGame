import { seededRandom, setSeed } from './seededRandom';

const BLANK_BOARD = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];

const shuffle = (array) => array.sort(() => seededRandom() - 0.5);

const isSafe = (board, row, col, num) => {
  for (let x = 0; x < 9; x++) if (board[row][x] === num) return false;
  for (let x = 0; x < 9; x++) if (board[x][col] === num) return false;
  const startRow = row - (row % 3);
  const startCol = col - (col % 3);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if (board[i + startRow][j + startCol] === num) return false;
  return true;
};

const solveSudoku = (board) => {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (let num of nums) {
          if (isSafe(board, row, col, num)) {
            board[row][col] = num;
            if (solveSudoku(board)) return true;
            board[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
};

const removeNumbers = (board, difficulty) => {
  // seededRandom kullanarak hep aynı yerleri silmesini sağlıyoruz
  let attempts = difficulty === 'ZOR' ? 55 : difficulty === 'ORTA' ? 40 : 30;
  while (attempts > 0) {
    let row = Math.floor(seededRandom() * 9);
    let col = Math.floor(seededRandom() * 9);
    while (board[row][col] === 0) {
      row = Math.floor(seededRandom() * 9);
      col = Math.floor(seededRandom() * 9);
    }
    board[row][col] = 0;
    attempts--;
  }
  return board;
};

// dateSeed parametresi eklendi
export const generateSudoku = (difficulty, dateSeed) => {
  
  // Önce tarihi verip rastgeleliği kilitliyoruz
  if (dateSeed) {
    setSeed(dateSeed);
  }

  const fullBoard = JSON.parse(JSON.stringify(BLANK_BOARD));
  solveSudoku(fullBoard);
  
  const puzzleBoard = JSON.parse(JSON.stringify(fullBoard));
  removeNumbers(puzzleBoard, difficulty);

  return { puzzle: puzzleBoard, solved: fullBoard };
};