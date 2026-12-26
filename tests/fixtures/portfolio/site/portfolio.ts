import { type CollectionEntry, getCollection } from 'astro:content';

function required<T extends { id: string }>(
  project: CollectionEntry<'projects'>,
  field: 'services' | 'specialists',
  entries: T[],
) {
  return project.data[field].map(({ id }) => {
    const entry = entries.find(candidate => candidate.id === id);
    if (!entry) throw new Error(`${project.filePath}: ${field} references missing "${id}"`);
    return entry;
  });
}

export async function portfolio() {
  const services = await getCollection('services');
  const specialists = await getCollection('specialists');
  const projects = await getCollection('projects', ({ data }) => !data.draft);
  services.sort((a, b) => a.id.localeCompare(b.id));
  projects.sort((a, b) => a.id.localeCompare(b.id));

  return {
    services,
    projects: projects.map(project => ({
      project,
      services: required(project, 'services', services),
      specialists: required(project, 'specialists', specialists),
    })),
  };
}
