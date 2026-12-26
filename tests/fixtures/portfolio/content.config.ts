import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const page = { title: text, description: text, alt: text };
const folder = ({ entry }: { entry: string }) => entry.slice(0, -'/index.md'.length);

const services = defineCollection({
  loader: glob({ base: './src/content/services', pattern: '*/index.md', generateId: folder }),
  schema: ({ image }) => z.object({ ...page, cover: image() }),
});

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '*/index.md', generateId: folder }),
  schema: ({ image }) =>
    z.object({
      ...page,
      cover: image(),
      services: z.array(reference('services')).min(1),
      specialists: z.array(reference('specialists')).min(1),
      draft: z.boolean().default(false),
    }),
});

const specialists = defineCollection({
  loader: glob({
    base: './src/content/specialists',
    pattern: '*.json',
    generateId: ({ entry }) => entry.slice(0, -'.json'.length),
  }),
  schema: z.object({ name: text, role: text }),
});

export const collections = { services, projects, specialists };
