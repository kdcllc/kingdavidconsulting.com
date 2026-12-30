export function renderTitle(headHtml: string): string;

export function composePage(template: string, headTags: string, html: string): string;

export function assertTemplate(template: string): void;

export function addModulePreload(html: string, assets: string[], moduleName: string): string;

export function routeHtmlFile(dist: string, routePath: string): string;

export function llmsFullText(header: string, markdownDocs: string[]): string;
