import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		tags: z.array(z.string()).default([]),
	}),
});

// Extra detail for the projects listed in consts.ts, matched by file name to `slug`.
const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/[^_]*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			stack: z.array(z.string()).default([]),
			liveUrl: z.url().optional(),
			// Show every screenshot at full page width instead of in two columns.
			fullWidthMedia: z.boolean().default(false),
			media: z
				.array(
					z.union([
						z.object({ image: image(), alt: z.string(), caption: z.string().optional() }),
						z.object({
							video: z.string(),
							title: z.string(),
							poster: image().optional(),
							caption: z.string().optional(),
						}),
						z.object({ youtube: z.string(), title: z.string(), caption: z.string().optional() }),
					]),
				)
				.default([]),
		}),
});

export const collections = { blog, projects };
