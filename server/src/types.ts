export type Dataset = {
  id: string; name: string; version: string; source: string; license: string;
  features: string[]; X: (number | null)[][]; y: number[]; labels: string[];
};
export type ModelName = 'logistic' | 'svm' | 'forest' | 'boosting' | 'quantum-kernel' | 'vqc' | 'hybrid';
export type Config = {
  datasetId: string; seed: number; samples: number; testFraction: number;
  features: number; pca: number; qubits: number; layers: number; epochs: number;
  learningRate: number; noise: number; trees: number; models: ModelName[];
};
export interface Predictor {
  predict(X: number[][]): number[];
  predictAtNoise?(X: number[][], noise: number): number[];
  details: Record<string, unknown>;
}
export type Gate = { type: 'H' | 'RY' | 'RZ' | 'CNOT'; target: number; control?: number; angle?: number };
