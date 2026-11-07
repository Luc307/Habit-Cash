import { privacyNotice } from '../domain/privacy-notice';
import { LegalDocument, SupportLink } from '../components/legal-document';

export default function Privacy() {
  return <LegalDocument title="Privacy policy" sections={privacyNotice}><SupportLink subject="2027 Tracker privacy request" /></LegalDocument>;
}
