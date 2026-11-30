import { Link } from 'react-router-dom'
import { LastUpdated, PolicyPage } from '../components/PolicySections.jsx'
import { PolicyDocument, PolicySkeleton, usePolicy } from '../components/PolicyContent.jsx'

function TermsAndConditions() {
  const terms = usePolicy('terms')

  return (
    <PolicyPage
      kicker="Legal & Governance Charter"
      title="Terms & Conditions"
      subtitle="The rules for posting, accepting and completing tasks on Seva Mein in Mangaluru."
      aside={
        <Link to="/privacy-policy" className="self-start text-xs font-bold text-[#0F5257] hover:underline">
          Read the Privacy Policy →
        </Link>
      }
    >
      <div className="grid gap-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        {terms.status === 'loading' ? <PolicySkeleton count={3} /> : <PolicyDocument text={terms.text} idPrefix="terms" />}
        <LastUpdated date={terms.updatedAt} />
      </div>
    </PolicyPage>
  )
}

export default TermsAndConditions
