# Jordon Byers — portfolio

A static portfolio site built with Astro and deployed to GitHub Pages.

## Local development

Requires Node.js 22.23.4 or newer.

```sh
npm ci
npm run dev
```

Create a production build with `npm run build`; preview it with `npm run preview`.

## Content

- Pages are in `src/pages/`.
- Blog posts are Markdown files in `src/content/blog/` with `title`, `description`, `date`, and optional `tags` frontmatter. The blog is currently hidden; see `SHOW_BLOG` in `src/consts.ts`.
- Project cards and repository links are defined in `src/consts.ts`.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`. GitHub Pages must use **GitHub Actions** as its build and deployment source.
