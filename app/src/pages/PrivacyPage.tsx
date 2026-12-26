import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { PRIVACY_CONTACT_LINK_TEXT, PRIVACY_SECTIONS, PRIVACY_UPDATED } from '../content/privacy';

const CONTACT_PATH = '/contact?topic=privacy';

const withContactLinks = (paragraph: string) =>
  paragraph.split(PRIVACY_CONTACT_LINK_TEXT).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <Link to={CONTACT_PATH}>{PRIVACY_CONTACT_LINK_TEXT}</Link>}
      {part}
    </Fragment>
  ));

export const PrivacyPage = () => (
  <section className="page-hero">
    <div className="container">
      <div className="page-hero-content">
        <h1 className="page-hero-title">Privacy Notice</h1>
        <p>
          Last updated <time dateTime={PRIVACY_UPDATED}>{PRIVACY_UPDATED}</time>
        </p>
        {PRIVACY_SECTIONS.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{withContactLinks(paragraph)}</p>
            ))}
          </section>
        ))}
        <p>
          <Link to={CONTACT_PATH}>Use the contact form</Link>
        </p>
      </div>
    </div>
  </section>
);
