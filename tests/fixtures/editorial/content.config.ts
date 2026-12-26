import { defineCollection, reference } from 'astro:content';
import { parse } from 'node:path';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { publicEntries } from './platform/content/publicEntries';

function generateId({ entry }: { entry: string }) {
  const id = parse(entry).name;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`${entry}: use lowercase letters, digits and hyphens in the filename`);
  }
  return id;
}

const text = z.string().trim().min(1);
const instant = z.iso.datetime({ precision: 0 });
const { CONTENT_BUILD_TIME } = z.object({ CONTENT_BUILD_TIME: instant.optional() }).parse(process.env);
const buildTime = CONTENT_BUILD_TIME ? Date.parse(CONTENT_BUILD_TIME) : Date.now();
const articles = defineCollection({
  loader: publicEntries(
    glob({ base: './src/content/articles', pattern: '*.md', generateId }),
    ({ draft, published }) =>
      draft === false && typeof published === 'string' && Date.parse(published) <= buildTime,
  ),
  schema: z
    .object({
      title: text,
      summary: text,
      published: instant,
      updated: instant.optional(),
      draft: z.boolean().default(false),
      author: reference('authors'),
      topics: z.array(reference('topics')).min(1),
      // Recommendations may name unpublished articles, so they are optional IDs.
      related: z.array(text).default([]),
    })
    .refine(article => !article.updated || article.updated >= article.published, {
      path: ['updated'],
      error: 'updated cannot precede published',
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
