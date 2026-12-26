import { defineCollection, reference } from 'astro:content';
import { parse } from 'node:path';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

function generateId({ entry }: { entry: string }) {
  const id = parse(entry).name;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`${entry}: use lowercase letters, digits and hyphens in the filename`);
  }
  return id;
}

const text = z.string().trim().min(1);
const instant = z.iso.datetime({ precision: 0 });
const articles = defineCollection({
  loader: glob({ base: './src/content/articles', pattern: '*.md', generateId }),
  schema: z
    .object({
      title: text,
      summary: text,
      published: instant,
      updated: instant.optional(),
      draft: z.boolean().default(false),
      author: reference('authors'),
      topics: z.array(reference('topics')).min(1),
      related: z.array(reference('articles')).default([]),
    })
    .refine(article => !article.updated || article.updated >= article.published, {
      path: ['updated'],
      message: 'updated cannot precede published',
    }),
});

const authors = defineCollection({
  loader: glob({ base: './src/content/authors', pattern: '*.json', generateId }),
  schema: z.object({ name: text, bio: text }),
});

const topics = defineCollection({
  loader: glob({ base: './src/content/topics', pattern: '*.json', generateId }),
  schema: z.object({ name: text, description: text }),
});

export const collections = { articles, authors, topics };
