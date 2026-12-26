import type { Loader } from 'astro/loaders';

// Filtering getCollection() is too late. Even unrendered entries can register
// images with the bundler. Let Astro load and validate each source as usual.
export function publicEntries(loader: Loader, include: (data: Record<string, unknown>) => boolean): Loader {
  return {
    ...loader,
    async load(context) {
      const { store } = context;
      // glob skips unchanged files on a warm build, even if the build time changed.
      store.clear();
      await loader.load({
        ...context,
        store: {
          ...store,
          set(entry) {
            if (include(entry.data)) return store.set(entry);
            store.delete(entry.id);
            return false;
          },
        },
      });
    },
  };
}
