import { Link } from 'react-router-dom';
import RelatedPosts from '../components/RelatedPosts';
import WaitlistForm from '../components/WaitlistForm';
import {
  AGENT_KIT_FAQS,
  AGENT_KIT_FORM_INTRO,
  AGENT_KIT_HERO,
  AGENT_KIT_MINISTRY,
  AGENT_KIT_NEXT_STEPS,
  AGENT_KIT_OFFERS,
  AGENT_KIT_PROOF,
  AGENT_KIT_SECTIONS,
} from '../content/agentKit';
import { SKILLS_REPO_URL } from '../content/company';
import { PageSection } from './PageComponents';
import './AgentKitPage.css';

export const AgentKitPage = () => (
  <>
    <div className="page-hero agent-kit">
      <div className="container agent-kit__grid">
        <section className="agent-kit__hero page-hero-content">
          <h1 className="page-hero-title">{AGENT_KIT_HERO.headline}</h1>
          <p className="page-hero-description">{AGENT_KIT_HERO.subhead}</p>
          <div className="hero-actions">
            <a className="cta-button" href="#waitlist">
              {AGENT_KIT_HERO.cta}
            </a>
          </div>
        </section>

        <section className="agent-kit__proof" aria-label="Proof">
          <ul role="list">
            {AGENT_KIT_PROOF.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="agent-kit__offers">
          <h2>What you get</h2>
          {AGENT_KIT_OFFERS.map((offer) => (
            <article key={offer.title} className="agent-kit__card">
              <h3>{offer.title}</h3>
              <p>{offer.outcome}</p>
              <p className="agent-kit__price">{offer.price}</p>
            </article>
          ))}
        </section>

        <section id="waitlist" className="agent-kit__form">
          <h2>{AGENT_KIT_FORM_INTRO.heading}</h2>
          <p>{AGENT_KIT_FORM_INTRO.note}</p>
          <WaitlistForm />
        </section>

        <section className="agent-kit__ministry">
          <p>
            <Link to="/for-ministries">{AGENT_KIT_MINISTRY}</Link>
          </p>
        </section>

        <section className="agent-kit__next">
          <h2>What happens next</h2>
          <p>{AGENT_KIT_NEXT_STEPS}</p>
        </section>
      </div>
    </div>
    {AGENT_KIT_SECTIONS.map((section) => (
      <PageSection key={section.id} id={section.id} kicker="agent-kit" title={section.heading}>
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </PageSection>
    ))}
    <PageSection id="agent-kit-faq" kicker="FAQ" title="Questions about agent-kit">
      {AGENT_KIT_FAQS.map((faq) => (
        <div key={faq.question}>
          <h3>{faq.question}</h3>
          <p>{faq.answer}</p>
        </div>
      ))}
      <p className="section-description">
        Read the source in the <a href={SKILLS_REPO_URL}>kdcllc/skills repository on GitHub</a>, or see <Link to="/work">our work</Link>.
      </p>
    </PageSection>
    <RelatedPosts path="/agent-kit" />
  </>
);
