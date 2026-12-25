import { createContext, useContext } from 'react';
export type ResearchContext = {
  datasets: any[]; experiments: any[]; selected: any;
  select: (id: string) => Promise<void>; refresh: () => Promise<void>;
  error: string; setError: (s: string) => void;
};
export const Research = createContext<ResearchContext>(null!);
export const useResearch = () => useContext(Research);
