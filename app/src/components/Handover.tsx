import { PageSection } from '../pages/PageComponents';
import './Proof.css';

const items = [
  'The code, IP and documentation live in your repos and your Azure/Microsoft 365 tenant, and are yours once invoices are paid.',
  'Runbooks',
  'Architecture decision records',
  'A handover session',
];

const Handover = () => (
  <PageSection id="handover" kicker="Handover" title="What you can inspect after an engagement" className="handover">
    <ul className="handover-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </PageSection>
);

export default Handover;
