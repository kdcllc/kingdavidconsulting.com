import { buildSite, parseBuildArgs } from '../src/build';

try {
  const options = parseBuildArgs(process.argv.slice(2));
  await buildSite(options);
  console.log(`blog build: wrote ${options.out}`);
} catch (error) {
  console.error(`blog build: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
