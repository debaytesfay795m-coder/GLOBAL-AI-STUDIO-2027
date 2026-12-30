export type NavSection =
  | "overview"
  | "files"
  | "simulator"
  | "setup"
  | "services"
  | "admin";

export interface BotFile {
  path: string;
  name: string;
  folder: string;
  sizeBytes: number;
  lines: number;
  stage: 1 | 2 | 3;
  group: string;
  description: string;
  language: string;
  content: string;
}

export interface GeneratedScript {
  title: string;
  hook: string;
  durationSeconds: number;
  scenes: Array<{
    number: number;
    heading: string;
    narration: string;
    visualPrompt: string;
  }>;
}
