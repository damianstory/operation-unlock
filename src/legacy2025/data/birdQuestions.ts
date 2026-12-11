export interface BirdData {
  id: string;
  name: string;
  audioFile: string;
  isCorrectAnswer: boolean;
}

export interface BirdQuestion {
  bird: BirdData;
  options: BirdData[];
}

// Birds with audio files (correct answers)
const QUESTION_BIRDS: BirdData[] = [
  { id: 'cardinal', name: 'Cardinal', audioFile: '/audio/birds/cardinal.mp3', isCorrectAnswer: true },
  { id: 'chickadee', name: 'Chickadee', audioFile: '/audio/birds/chickadee.mp3', isCorrectAnswer: true },
  { id: 'common-loon', name: 'Common Loon', audioFile: '/audio/birds/common-loon.mp3', isCorrectAnswer: true },
  { id: 'white-throated-sparrow', name: 'White-throated Sparrow', audioFile: '/audio/birds/white-throated-sparrow.mp3', isCorrectAnswer: true },
  { id: 'red-winged-blackbird', name: 'Red-winged Blackbird', audioFile: '/audio/birds/red-winged-blackbird.mp3', isCorrectAnswer: true },
];

// Wrong answer options (no audio needed)
const DECOY_BIRDS: BirdData[] = [
  { id: 'blue-jay', name: 'Blue Jay', audioFile: '', isCorrectAnswer: false },
  { id: 'robin', name: 'Robin', audioFile: '', isCorrectAnswer: false },
  { id: 'mourning-dove', name: 'Mourning Dove', audioFile: '', isCorrectAnswer: false },
  { id: 'canada-goose', name: 'Canada Goose', audioFile: '', isCorrectAnswer: false },
  { id: 'crow', name: 'Crow', audioFile: '', isCorrectAnswer: false },
  { id: 'goldfinch', name: 'Goldfinch', audioFile: '', isCorrectAnswer: false },
  { id: 'great-horned-owl', name: 'Great Horned Owl', audioFile: '', isCorrectAnswer: false },
  { id: 'house-sparrow', name: 'House Sparrow', audioFile: '', isCorrectAnswer: false },
  { id: 'wood-thrush', name: 'Wood Thrush', audioFile: '', isCorrectAnswer: false },
  { id: 'eastern-bluebird', name: 'Eastern Bluebird', audioFile: '', isCorrectAnswer: false },
];

/**
 * Shuffle an array using Fisher-Yates algorithm
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Generate 3 random wrong options for a given correct bird
 */
function generateDecoyOptions(correctBird: BirdData): BirdData[] {
  // Filter out any decoy that might have the same name
  const availableDecoys = DECOY_BIRDS.filter(b => b.name !== correctBird.name);
  return shuffleArray(availableDecoys).slice(0, 3);
}

/**
 * Generate 5 randomized bird questions with 4 options each
 */
export function generateQuestions(): BirdQuestion[] {
  const shuffledBirds = shuffleArray(QUESTION_BIRDS);

  return shuffledBirds.map(bird => {
    const decoys = generateDecoyOptions(bird);
    const options = shuffleArray([bird, ...decoys]);
    return { bird, options };
  });
}

/**
 * Get all question birds (for reference)
 */
export function getQuestionBirds(): BirdData[] {
  return [...QUESTION_BIRDS];
}

/**
 * Total number of questions
 */
export const TOTAL_QUESTIONS = QUESTION_BIRDS.length;
