/**
 * Content date and markdown hash of every indexable page, keyed by route path.
 * When a page's content changes, set `updated` to the change date (`YYYY-MM-DD`) and `sha256`
 * to the hash the failing test (contentDates.test.ts) prints.
 */
export const CONTENT_DATES: Record<string, { updated: string; sha256: string }> = {
  '/': {
    updated: '2026-12-26',
    sha256: '7a69cb5e4ce8d33c8267aa8182aa155ccf8dc9b536b8c35219c32c687ab69215',
  },
  '/services': {
    updated: '2026-12-12',
    sha256: 'a2da1cc7b42ebf5ed19a8343d296576955d01de4bba21fb846c172a71809cb9e',
  },
  '/pricing': {
    updated: '2026-12-26',
    sha256: '8ff7c4e697dd562b85a8b1169173a346ad917967abe514cd9e9bd5b335828cae',
  },
  '/work': {
    updated: '2026-12-26',
    sha256: '9721ed5f5d9df83b0ae07bd188ced01e2620a20f046b22ad40bd96951a5ee7db',
  },
  '/ai-strategy-roadmap': {
    updated: '2026-12-26',
    sha256: 'a71e14910df90782e37bb934cf4b2621befad50aa162014a96241b3d4edb20c4',
  },
  '/about': {
    updated: '2026-12-26',
    sha256: 'd2da67de60f0495dde99347c03c434d072d1b52fb03ece281282bd982e7a257d',
  },
  '/contact': {
    updated: '2026-12-27',
    sha256: '96f1cfdc10a61a2fd0ce9bf6cd6e14fd4da70cd5c181516399e5ea9283fa6c03',
  },
  '/azure-migration-modernization': {
    updated: '2026-12-26',
    sha256: 'f8cf467087e6f4ec3f4c08729ab7c8375160125d1e23b7aff06ffad1ccc9ef20',
  },
  '/microsoft-copilot-consulting': {
    updated: '2026-12-27',
    sha256: '05c1f4a3b93d03330e2b418d806b1ec5c1a175c5bbb83996dc4a85b5e4842e52',
  },
  '/ai-agent-development-azure': {
    updated: '2026-12-27',
    sha256: 'e8a7760ad80d520679b05959eaf8ddf653a954cd7adffe6b2cecd37f32248930',
  },
  '/dotnet-modernization': {
    updated: '2026-12-27',
    sha256: '182de049f675dcec1ebfd30f232e49e810ac0043dc40505450646e95240762db',
  },
  '/for-ministries': {
    updated: '2026-12-26',
    sha256: '739068e829d0278a3d75f596c8f76be0a921730762508044d03853505966c7ad',
  },
  '/azure-cost-optimization': {
    updated: '2026-12-27',
    sha256: 'cb1796c661b83352115088048da84470d88153173124a2f811d60f0e6c161525',
  },
  '/agent-kit': {
    updated: '2026-12-26',
    sha256: 'bbe3c1b675cc5158de79c0d0059b9b08e8c7b4ce2050639f5194170e3b504c04',
  },
  '/privacy': {
    updated: '2026-12-25',
    sha256: '1a41d3b6589eeb1cf06e2b7c6efbf6cae65cac7b3246ce7ab4634714332780ec',
  },
};
