import { getCollection } from 'astro:content';

export async function journal() {
  const [entries, authors, topics] = await Promise.all([
    getCollection('articles'),
    getCollection('authors'),
    getCollection('topics'),
  ]);

  const now = Date.now();
  const published = entries
    .filter(({ data }) => !data.draft && Date.parse(data.published) <= now)
    .sort((a, b) => Date.parse(b.data.published) - Date.parse(a.data.published) || (a.id < b.id ? -1 : 1));

  const articles = published.map(entry => {
    const { author, topics: subjects, related } = entry.data;
    const writer = authors.find(item => item.id === author.id);
    if (!writer) throw new Error(`${entry.id}: missing author "${author.id}"`);
    return {
      entry,
      author: writer,
      topics: subjects.map(({ id }) => {
        const topic = topics.find(item => item.id === id);
        if (!topic) throw new Error(`${entry.id}: missing topics entry "${id}"`);
        return topic;
      }),
      related: related.flatMap(({ id }) => published.filter(item => item.id === id)),
    };
  });

  return { articles, authors, topics };
}

export type Article = Awaited<ReturnType<typeof journal>>['articles'][number];
