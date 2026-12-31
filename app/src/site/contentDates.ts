/**
 * Content date and markdown hash of every indexable page, keyed by route path.
 * When a page's content changes, set `updated` to the change date (`YYYY-MM-DD`) and `sha256`
 * to the hash the failing test (contentDates.test.ts) prints.
 */
export const CONTENT_DATES: Record<string, { updated: string; sha256: string }> = {
  '/': {
    updated: '2026-12-30',
    sha256: '56c3818a92240516962af9b5c8b3d8d74097823b05143ae7a14bd8baed11abb3',
  },
  '/services': {
    updated: '2026-12-30',
    sha256: '623ee94a92dcd70f6cd871f71ec3936cf8417acd32c335d536fae628c0d572fd',
  },
  '/pricing': {
    updated: '2026-12-30',
    sha256: '83c7bd0b69521b47045c80ea73c12744378744d2e4fea566d2dfe7f522e42ba0',
  },
  '/work': {
    updated: '2026-12-30',
    sha256: 'c9d37f17b80a31abf76ef72aa361ebbd30fc704b453f7a2fe64dc3876f70b600',
  },
  '/ai-strategy-roadmap': {
    updated: '2026-12-30',
    sha256: '699b847fba8e4a3f0004c8a21055715bb16d0328c01daecb187f5612322b0c8d',
  },
  '/about': {
    updated: '2026-12-30',
    sha256: '8652f336b33940f7464d158aeaafaf2d94869f5b94718e09033c69f9f396b445',
  },
  '/contact': {
    updated: '2026-12-30',
    sha256: '4ec9a5e32601b1111ab3fc06bc3aa038291d5873150c9549b15a68591f53585d',
  },
  '/azure-migration-modernization': {
    updated: '2026-12-30',
    sha256: 'b955c21590e2bf9b7e4b7febd2c4042a1562e7b4afd6d73b9caed00c85b34710',
  },
  '/microsoft-copilot-consulting': {
    updated: '2026-12-30',
    sha256: 'd7f67b109585f98d478f116f121e980a8f743f70fc00f6e9c8c1039b607518e7',
  },
  '/ai-agent-development-azure': {
    updated: '2026-12-30',
    sha256: 'bda07fe9ec23e0111c3c9d49945400d1fed89f937b9bb5124e182994e2d2ee8c',
  },
  '/dotnet-modernization': {
    updated: '2026-12-30',
    sha256: '11282ee406b418f8f63900019b16f6dda902773b2f85ad84a4e4736b9b910163',
  },
  '/for-ministries': {
    updated: '2026-12-30',
    sha256: 'fdc185b0433fa9d0cc7c3a7b97e12309ef15fd27a9b2a447bea8a627e2bebc25',
  },
  '/azure-cost-optimization': {
    updated: '2026-12-30',
    sha256: 'aa8dead024e419b3a3343b8138535970f1dd8f353c08e8a3a016d190040d8d7c',
  },
  '/agent-kit': {
    updated: '2026-12-30',
    sha256: '96bf025f9af3ad53f6eb3169e510db778650fe7851d29522f6454f25e83e6984',
  },
  '/forward-deployed-engineer': {
    updated: '2026-12-30',
    sha256: '7809c5b160b0fb8f830ba409b9422e183204ad2a3eac731fffa36c9939a60fde',
  },
  '/fde-vs-staff-augmentation': {
    updated: '2026-12-30',
    sha256: 'c60f61729f214350b4d0f6336b1a6102adb861ad94592fe5be9615fae05915bd',
  },
  '/sample-deliverables': {
    updated: '2026-12-30',
    sha256: '12b3790824f4f94eccc903907d9ece49861f720a64fc7ca1d0b391ccb992c8ee',
  },
  '/for-microsoft-partners': {
    updated: '2026-12-30',
    sha256: '221b14f5dc6daa73c3e0ea98d2f134eef2336d0e77a4e02ef8d5498b429451a7',
  },
  '/privacy': {
    updated: '2026-12-31',
    sha256: 'eb139f92432bb606017874051c62e1af7d7b19b6f095ff0bc95ec15eaa69a122',
  },
};
