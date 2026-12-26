import { satteri, satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri';

// Sätteri emits these three declarations for aligned GFM cells. Products
// style the corresponding attributes in their external stylesheets.
const alignment = new Map([
  ['text-align: left', 'left'],
  ['text-align: center', 'center'],
  ['text-align: right', 'right'],
]);

export const documentMarkdown = satteri({
  hastPlugins: [
    // Let Astro resolve repeated headings before namespacing them. Its final
    // heading pass reads the resulting IDs back into the table of contents.
    satteriHeadingIdsPlugin(),
    {
      name: 'document-markdown',
      element: {
        filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'td', 'img'],
        visit(node, ctx) {
          const { tagName, properties } = node;
          if (tagName === 'th' || tagName === 'td') {
            if (tagName === 'th') ctx.setProperty(node, 'scope', 'col');
            const align = typeof properties.style === 'string' && alignment.get(properties.style);
            if (align) {
              ctx.setProperty(node, 'style', null);
              ctx.setProperty(node, 'dataAlign', align);
            }
            return;
          }
          if (tagName === 'img') {
            const src = String(properties.src);
            if (!ctx.data.astro?.localImagePaths.has(decodeURI(src))) {
              throw new Error(
                `${ctx.fileURL?.pathname}: use a relative image path like ./photo.png instead of ${src} so Astro can infer dimensions.`,
              );
            }
            return;
          }
          if (tagName === 'h1') {
            throw new Error(
              `${ctx.fileURL?.pathname}: the layout owns the H1. Use ## for “${ctx.textContent(node)}”.`,
            );
          }
          // Keep the generated label referenced by footnote links intact.
          const parent = ctx.parent(node);
          if (parent.type === 'element' && parent.properties.dataFootnotes) return;
          ctx.setProperty(node, 'id', `section-${properties.id}`);
          ctx.setProperty(node, 'tabIndex', -1);
        },
      },
    },
  ],
});
