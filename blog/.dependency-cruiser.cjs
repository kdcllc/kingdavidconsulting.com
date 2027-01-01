/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies make modules hard to reason about and test.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'blog-to-api-shared-only',
      severity: 'error',
      comment: 'design/adr/0001-architecture.md: the blog may import only api/src/shared from the api package.',
      from: { path: '^(src|scripts)/' },
      to: { path: '^\\.\\./api/', pathNot: '^\\.\\./api/src/shared/' },
    },
    {
      name: 'blog-not-to-app',
      severity: 'error',
      comment: 'design/adr/0001-architecture.md: the blog and the app are separate interfaces; share only api/src/shared.',
      from: { path: '^(src|scripts)/' },
      to: { path: '^\\.\\./app/' },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: 'Every import must resolve.',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
