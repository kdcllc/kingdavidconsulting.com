// @vitest-environment node
// Gap guards for goal backlog-followups-jan-2027: tasks 03 (legend gap, minimatch override), 06 (data reader role, one RG lookup).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(resolve(import.meta.dirname, rel), 'utf8');
const json = <T>(rel: string) => JSON.parse(read(rel)) as T;

describe('map legend', () => {
  it('leaves at least 0.5rem after the last swatch', () => {
    const rule = /\.admin-legend__swatch--last\s*\{([^}]*)\}/.exec(read('../admin/admin.css'))?.[1] ?? '';
    expect(Number(/margin-right:\s*([\d.]+)rem/.exec(rule)?.[1] ?? 0)).toBeGreaterThanOrEqual(0.5);
  });
});

describe('patched minimatch', () => {
  it('locks minimatch inside the range the locked glob asks for', () => {
    const lock = json<{ packages: Record<string, { version: string; dependencies?: Record<string, string> }> }>('../../package-lock.json');
    const range = lock.packages['node_modules/glob']?.dependencies?.minimatch ?? '';
    expect(range).toMatch(/^\^\d+\.\d+\.\d+$/);
    const floor = range.slice(1);
    const override = json<{ overrides: { minimatch: string } }>('../../package.json').overrides.minimatch;
    const locked = lock.packages['node_modules/minimatch']?.version ?? '';
    for (const version of [override, locked]) {
      expect(version.split('.')[0]).toBe(floor.split('.')[0]);
      expect(version.localeCompare(floor, undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('analytics data reader role', () => {
  type Resource = { type: string; condition?: string; scope?: string; properties: { roleDefinitionId: string; principalId: string } };
  const template = json<{
    parameters: Record<string, { defaultValue?: unknown }>;
    variables: Record<string, unknown>;
    resources: Resource[] | Record<string, Resource>;
  }>('../../../infra/main.json');
  const assignments = Object.values(template.resources).filter((r) => r.type === 'Microsoft.Authorization/roleAssignments');

  it('creates one conditional Storage Table Data Reader assignment on the storage account, and none by default', () => {
    expect(template.parameters.dataReaderPrincipalId?.defaultValue).toBe('');
    expect(template.variables.storageTableDataReaderRoleId).toBe('76199698-9eea-4c19-bc75-cec21354c6b6');
    expect(assignments).toHaveLength(1);
    const [assignment] = assignments as [Resource];
    expect(assignment.condition).toBe("[not(empty(parameters('dataReaderPrincipalId')))]");
    expect(assignment.scope).toContain('Microsoft.Storage/storageAccounts');
    expect(assignment.properties.roleDefinitionId).toContain("variables('storageTableDataReaderRoleId')");
    expect(assignment.properties.principalId).toBe("[parameters('dataReaderPrincipalId')]");
  });

  it('takes the principal from azd, empty unless set', () => {
    const { parameters } = json<{ parameters: Record<string, { value: string }> }>('../../../infra/main.parameters.json');
    expect(parameters.dataReaderPrincipalId?.value).toBe('${AZURE_DATA_READER_PRINCIPAL_ID=}');
  });
});

describe('deploy workflow: resource group lookup', () => {
  const workflow = read('../../../.github/workflows/deploy.yml');

  it('looks the group up once and hands it to the connector and blog steps', () => {
    expect(workflow.match(/--query "\[0\]\.resourceGroup"/g)).toHaveLength(1);
    const consumers = workflow.split(/\n {6}- name: /).filter((step) => step.includes('RG: ${{ steps.resource_group.outputs.rg }}'));
    expect(consumers.map((step) => step.split('\n')[0])).toEqual([
      expect.stringMatching(/connector/i),
      'Get the blog deployment token',
      "Deploy the lead connector's code",
    ]);
  });
});
