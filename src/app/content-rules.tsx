import { LegalDocument, SupportLink } from '../components/legal-document';
import { contentRuleDetails, contentRules } from '../domain/content-rules';

export default function ContentRules() {
  return <LegalDocument title="Content rules" sections={[...contentRules, ...contentRuleDetails]}>
    <SupportLink subject="Habit Cash safety report or appeal" />
  </LegalDocument>;
}
