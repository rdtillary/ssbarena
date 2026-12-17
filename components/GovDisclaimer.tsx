const SOURCES = [
  ['UPSC (NDA & CDS)', 'https://upsc.gov.in'],
  ['Indian Army (SSB)', 'https://joinindianarmy.nic.in'],
  ['Indian Navy', 'https://www.joinindiannavy.gov.in'],
  ['Indian Air Force (AFCAT)', 'https://afcat.cdac.in'],
];

/** Not-a-government-app notice and the official sources, for the footer and policy pages. */
export function GovDisclaimer({ className = '' }: { className?: string }) {
  return (
    <div className={`space-y-2 leading-relaxed ${className}`}>
      <p>
        <b>Disclaimer:</b> SSB Arena is an independent educational practice app and is NOT affiliated with, endorsed
        by, or representing the Government of India, Ministry of Defence, UPSC, Indian Army, Indian Navy, Indian Air
        Force, or any Services Selection Board (SSB).
      </p>
      <p>
        <b>Sources of Government Information:</b> All exam names, schedules, eligibility details, and public
        references are sourced solely for educational practice from official government portals:
      </p>
      <ul className="list-disc pl-5">
        {SOURCES.map(([name, url]) => (
          <li key={url}>
            {name}:{' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="underline break-all hover:text-amber-400">
              {url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
