/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'adr-0001-no-circular',
      severity: 'error',
      comment: 'design/adr/0001-architecture.md, section "Allowed dependencies": no circular imports anywhere.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'adr-0001-blog-to-api-shared-only',
      severity: 'error',
      comment:
        'design/adr/0001-architecture.md, section "Allowed dependencies": the blog may import only api/src/shared from the api package.',
      from: { path: '^(src|scripts)/' },
      to: { path: '^\\.\\./api/', pathNot: '^\\.\\./api/src/shared/' },
    },
    {
      name: 'adr-0001-blog-not-to-app',
      severity: 'error',
      comment:
        'design/adr/0001-architecture.md, section "Allowed dependencies": the blog and the app are separate interfaces; share only api/src/shared.',
      from: { path: '^(src|scripts)/' },
      to: { path: '^\\.\\./app/' },
    },
    {
      name: 'adr-0001-not-to-unresolvable',
      severity: 'error',
      comment: 'design/adr/0001-architecture.md, section "Allowed dependencies": every import resolves.',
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
