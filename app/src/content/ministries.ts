export type Ministry = { id: string; name: string; url: string; scope: string };

export const MINISTRIES_KICKER = 'Ministry work';
export const MINISTRIES_HEADING = 'Ministries we have served';
export const MINISTRIES_INTRO =
  "A few of the ministries we have built for and supported. They are examples, not the limit: we bring the same embedded engineering to any ministry, from websites and apps to Microsoft 365, Azure and AI. Each name links to the ministry's own site.";
export const MINISTRIES_SCOPE_LABEL = 'What we did:';

export const ministries: Ministry[] = [
  { id: 'elijahnet', name: 'ElijahNet', url: 'https://elijahnet.net/', scope: 'Ebooks and back-end systems' },
  {
    id: 'word-of-messiah',
    name: 'Word of Messiah Ministries',
    url: 'https://wordofmessiah.org/',
    scope: "Ebooks, and a Microsoft 365 setup under Microsoft's nonprofit licensing",
  },
  { id: 'chavah', name: 'Chavah Messianic Radio', url: 'https://messianicradio.com/', scope: 'Web app development' },
];
