export type CategoryId = string;

export type DifficultyLevel = 'Dasar' | 'Menengah' | 'HOTS C4-C6';

export type AccentColor = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose';

export interface QuizCategory {
  id: CategoryId;
  code: string;
  title: string;
  subtitle: string;
  chapterRef: string;
  description: string;
  accentColor: AccentColor;
}

export interface QuizQuestion {
  id: string;
  categoryId: CategoryId;
  isOfficialHots?: boolean;
  officialNumber?: number;
  cognitiveLabel: string;
  difficulty: DifficultyLevel;
  prompt: string;
  options: string[];
  correctIndex: number;
  dalilRef: string;
  dalilText: string;
  explanation: string;
  analysisSteps: string[];
}

export interface StudySection {
  id: string;
  badgeLabel: string;
  title: string;
  kitabPages: string;
  summary: string;
  keyPoints: {
    heading: string;
    detail: string;
  }[];
  dalilHighlight: {
    source: string;
    quote: string;
    takeaway: string;
  };
}

export interface StudyDeck {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  sourceLabel: string;
  sourceFileName?: string;
  sourcePdfUrl?: string;
  referenceLabel: string;
  isBuiltIn: boolean;
  createdAt: string;
  categories: QuizCategory[];
  questions: QuizQuestion[];
  studyModules: StudySection[];
}
