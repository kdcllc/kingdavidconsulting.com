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
      name: 'shared-not-to-lib',
      severity: 'error',
      comment: 'src/shared is the contract shared with the app; it must not depend on lib, mcp or the entry point.',
      from: { path: '^src/shared' },
      to: { path: ['^src/(lib|mcp)', '^src/index\\.ts$'] },
    },
    {
      name: 'lib-sdk-types-only',
      severity: 'error',
      comment: 'src/lib may only use Azure SDK types; runtime SDK access belongs in the entry points.',
      from: { path: '^src/lib' },
      to: { path: '@azure/', dependencyTypesNot: ['type-only'] },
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
