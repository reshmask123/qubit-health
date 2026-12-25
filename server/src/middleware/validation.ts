import { z } from 'zod';
export const configSchema = z.object({
  datasetId: z.string().min(1).max(100),
  seed: z.number().int().min(0).max(2147483647).default(42),
  samples: z.number().int().min(40).max(300).default(120),
  testFraction: z.number().min(0.15).max(0.4).default(0.25),
  features: z.number().int().min(1).max(30).default(6),
  pca: z.number().int().min(0).max(6).default(0),
  qubits: z.number().int().min(4).max(6).default(4),
  layers: z.number().int().min(1).max(2).default(1),
  epochs: z.number().int().min(1).max(30).default(8),
  learningRate: z.number().min(0.001).max(0.2).default(0.03),
  noise: z.number().min(0).max(1).default(0),
  trees: z.number().int().min(5).max(60).default(20),
  models: z.array(z.enum(['logistic','svm','forest','boosting','quantum-kernel','vqc','hybrid'])).min(1).max(7)
    .refine(a => new Set(a).size === a.length, 'Choose each model once'),
});
export const simulationSchema = z.object({
  qubits: z.number().int().min(1).max(6),
  noise: z.number().min(0).max(1).default(0),
  gates: z.array(z.object({
    type: z.enum(['H','RY','RZ','CNOT']), target: z.number().int().min(0).max(5),
    control: z.number().int().min(0).max(5).optional(), angle: z.number().finite().min(-100).max(100).optional(),
  })).max(100),
});
