import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const kb = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/kb' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    cardDescription: z.string().optional(),
    category: z.enum(['project', 'usage', 'mechanics']),
    order: z.number().default(10),
    readingTime: z.string().default('3 мин'),
  }),
});

export const collections = { kb };
