/** A loose note and the finished brief, framing the headline. */
export function HeroArt() {
  return (
    <>
      <svg className="hero-art notes" aria-hidden="true" viewBox="0 0 220 260" fill="none">
        <defs>
          <linearGradient id="paper" x2=".4" y2="1">
            <stop stopColor="#fff5be" />
            <stop offset="1" stopColor="#ffdc83" />
          </linearGradient>
        </defs>
        <g transform="rotate(-12 97 109)" className="paper-shadow">
          <path d="M32 44H158V146L133 170H32Z" fill="url(#paper)" stroke="#ffce6d" />
          <path d="M158 146L133 170V146Z" fill="#e7af46" />
          <path d="M69 36L131 32L129 56L67 60Z" fill="#ffd49e" fillOpacity=".8" stroke="#e9ad69" strokeOpacity=".4"/>
          <g stroke="#b37c31" strokeWidth="3" strokeLinecap="round">
            <path d="M51 78q25 -4 58 -1M52 97q12 -3 17 0t17 -1q7 -3 12 0t33 -2M52 113q14 -4 29 -1t32 -1M52 130q16 -3 31 0t14 -2" />
          </g>
        </g>
        <g stroke="#9681ec" strokeWidth="2.6" strokeLinecap="round">
          <path d="m10 55 12 1M18 31l11 10M40 19l3 12" />
          <path d="M79 192c5 35 57 52 80 32s-10-35-15-9 36 37 66 14" strokeDasharray="5 7"/>
          <path d="m197 226 16 1-5 15" strokeLinejoin="round"/>
        </g>
      </svg>
      <svg className="hero-art brief" aria-hidden="true" viewBox="0 0 220 260" fill="none">
        <g transform="rotate(11 121 112)" className="paper-shadow">
          <rect x="62" y="46" width="121" height="146" rx="11" fill="#c7b9fa" transform="rotate(7 122 119)" />
          <rect x="49" y="39" width="121" height="146" rx="11" fill="#fff" stroke="#ddd5ff" strokeWidth="2"/>
          <path d="M69 65h47" stroke="#8563f3" strokeWidth="8" strokeLinecap="round"/>
          <path d="M69 86h79M69 98h54M92 124h49M92 147h31" stroke="#d1c6ff" strokeWidth="5" strokeLinecap="round"/>
          <path d="m68 123 5 5 9-11m-14 29 5 5 9-11" stroke="#8563f3" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
        <g className="paper-shadow">
          <circle cx="165" cy="182" r="29" fill="#64dbbb" stroke="white" strokeWidth="4"/>
          <path d="m153 182 8 8 16-17" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
        <path fill="#a68cff" d="M38 20q2 18 16 20-14 2-16 20-2-18-16-20 14-2 16-20M66 3q1 11 10 12-9 1-10 12-1-11-10-12Q65 14 66 3M198 77q1 11 10 12-9 1-10 12-1-11-10-12 9-1 10-12"/>
      </svg>
    </>
  );
}
