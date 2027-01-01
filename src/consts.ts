// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Jordon Byers';
export const SITE_DESCRIPTION =
	'Jordon Byers is a full-stack software developer building useful software for complex workflows.';

// The blog is hidden for now. To bring it back, set this to true and rename
// src/pages/_blog to blog and src/pages/_rss.xml.js to rss.xml.js.
export const SHOW_BLOG: boolean = false;

// Each project gets a page at /projects/<slug>/. Add details, screenshots and videos
// in src/content/projects/<slug>.md (copy _template.md to start).
export const PROJECTS = [
	{
		title: 'Prior Auth',
		slug: 'prior-auth',
		category: 'Healthcare · .NET · React',
		description:
			'A prior authorization portal where an event-driven Azure backend checks each request against the rule for its treatment, and clinical reviewers decide the ones that need a person. Built with .NET and React.',
		url: 'https://github.com/jordon-byers/prior-auth-portal',
	},
	{
		title: 'Care Gap',
		slug: 'care-gap',
		category: 'Healthcare data · FHIR · Google Cloud',
		description:
			'A FHIR care gap analysis pipeline designed to mirror a modern enterprise healthcare analytics platform on Google Cloud.',
		url: 'https://github.com/jordon-byers/fhir-care-gap-pipeline',
	},
	{
		title: 'Collaborative Value Exchange',
		slug: 'collaborative-value-exchange',
		category: 'Collaboration · React · TypeScript',
		description:
			'A platform for running shared projects, with role-based approvals, milestone tracking, and token budgets. Built with React and Mantine, backed by a .NET 8 Web API.',
		url: 'https://github.com/jordon-byers/CVxMantineUI',
	},
	{
		title: 'Bike eStore',
		slug: 'bike-estore',
		category: 'E-commerce · ASP.NET Core · EF Core',
		description:
			'A bike storefront built with ASP.NET Core MVC, Entity Framework Core, and Identity, with a cart that carries over at login and a checkout flow with simulated payments.',
		url: 'https://github.com/jordon-byers/BikeEstore',
	},
] as const;
