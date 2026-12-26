export interface Note {
  id: string;
  title: string;
  paragraphs: string[];
}

export const visit: Note = {
  id: 'visit',
  title: 'The site visit',
  paragraphs: [
    'We walk the garden with you. Show us where you sit, where water collects and which plants you want to keep.',
    'We measure the beds, check the soil and mark the areas that get afternoon shade. If you have photos from a different season, bring them along.',
    'At the kitchen table, we sketch two planting options. Pick one to take home, or combine the parts you like best.',
    'Within a week you’ll get a planting plan, a shopping list with quantities and a care calendar for the first year.',
    'If a plant is hard to find locally, send us the nursery list. We’ll suggest a substitute that suits the same spot.',
  ],
};

export const price: Note = {
  id: 'price',
  title: 'Garden planning fees',
  paragraphs: ['A garden visit costs £180. The plan is included. You buy plants directly from the nursery.'],
};
