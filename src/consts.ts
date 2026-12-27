// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Jordon Byers';
export const SITE_DESCRIPTION =
	'Jordon Byers is a full-stack software developer building useful software for complex workflows.';

export const PROJECTS = [
	{
		title: 'PriorAuth',
		category: 'Healthcare · .NET · React',
		description:
			'A full-stack prior authorization portal modeling the workflow between prescriber offices and payers, built with .NET Minimal API, React, Azure, and FHIR R5.',
		url: 'https://github.com/jordon-byers/prior-auth-portal',
	},
	{
		title: 'Care Gap',
		category: 'Healthcare data · FHIR · Google Cloud',
		description:
			'A FHIR care gap analysis pipeline designed to mirror a modern enterprise healthcare analytics platform on Google Cloud.',
		url: 'https://github.com/jordon-byers/fhir-care-gap-pipeline',
	},
	{
		title: 'CVx Mantine',
		category: 'Collaboration · React · TypeScript',
		description:
			'The React and Mantine front end for a collaborative value exchange platform, with role-based approvals, milestone tracking, and token budgets, backed by a .NET 8 Web API.',
		url: 'https://github.com/jordon-byers/CVxMantineUI',
	},
	{
		title: 'Bike eStore',
		category: 'E-commerce · ASP.NET Core · EF Core',
		description:
			'A bike storefront built with ASP.NET Core MVC, Entity Framework Core, and Identity, with a cart that carries over at login and a checkout flow with simulated payments.',
		url: 'https://github.com/jordon-byers/BikeEstore',
	},
] as const;
