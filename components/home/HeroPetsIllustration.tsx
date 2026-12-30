/**
 * Editorial poster illustration for the homepage hero:
 * A dog and cat leaning happily over one shared ScanABowl blue bowl (#2F7397),
 * linking the hero artwork directly to the untouched ScanABowl logo.
 */
export function HeroPetsIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 390 310"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <ellipse cx="195" cy="288" rx="164" ry="10" fill="#12301F" opacity="0.45" />

      {/* Dog (left) */}
      <g>
        <path
          d="M36 186 C12 174, 10 132, 34 126 C52 122, 56 144, 44 156"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M38 184 C34 142, 62 114, 102 118 C138 122, 160 134, 166 168 C170 198, 162 232, 146 248 L146 280 C146 288, 126 288, 126 280 L124 252 L74 252 L70 280 C70 288, 50 288, 50 280 L50 244 C36 232, 34 208, 38 184 Z"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M74 252 L74 276 C74 283, 90 283, 90 276 L90 252"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M98 118 C90 88, 96 54, 110 56 C120 58, 124 76, 126 84 C136 80, 148 80, 158 84 C162 72, 170 54, 180 58 C192 64, 192 92, 184 114 C196 130, 192 162, 168 174 C140 186, 106 168, 98 140 Z"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M109 86 C108 74, 112 68, 117 75" stroke="#0B1F1B" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M174 86 C177 75, 175 69, 170 76" stroke="#0B1F1B" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="138" cy="120" r="4.5" fill="#0B1F1B" />
        <circle cx="168" cy="120" r="4.5" fill="#0B1F1B" />
        <ellipse cx="156" cy="134" rx="7" ry="5" fill="#0B1F1B" />
        <path d="M144 143 C148 150, 156 149, 156 142 C156 149, 164 150, 168 143" stroke="#0B1F1B" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M116 196 C128 204, 144 204, 154 196" stroke="#0B1F1B" strokeWidth="3.2" strokeLinecap="round" />
      </g>

      {/* Cat (right) */}
      <g>
        <path
          d="M332 272 C366 266, 376 226, 366 192 C361 176, 344 178, 347 194 C351 218, 344 244, 326 254"
          fill="#0B1F1B"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M254 166 C240 198, 240 248, 252 278 C258 286, 276 286, 280 278 L284 244 L290 278 C294 286, 318 286, 326 274 C338 250, 336 196, 318 166 Z"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M242 126 L238 78 L268 100 C278 96, 294 96, 304 100 L334 78 L330 126 C340 144, 330 174, 286 176 C242 174, 232 144, 242 126 Z"
          fill="#F7F4EA"
          stroke="#0B1F1B"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M334 78 L304 100 C312 118, 310 144, 322 158 C335 148, 338 134, 330 126 Z" fill="#0B1F1B" />
        <circle cx="264" cy="132" r="4.5" fill="#0B1F1B" />
        <path d="M300 132 C304 126, 312 126, 316 132" stroke="#F7F4EA" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M279 142 L289 142 L284 148 Z" fill="#0B1F1B" />
        <path d="M274 152 C278 156, 284 155, 284 150 C284 155, 290 156, 294 152" stroke="#0B1F1B" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M226 138 L244 141 M225 149 L244 149" stroke="#0B1F1B" strokeWidth="3" strokeLinecap="round" />
        <path d="M326 141 L344 138 M326 149 L345 149" stroke="#0B1F1B" strokeWidth="3" strokeLinecap="round" />
        <path d="M284 214 L284 274" stroke="#0B1F1B" strokeWidth="3.6" strokeLinecap="round" />
      </g>

      {/* Shared ScanABowl Blue Bowl */}
      <g transform="translate(148, 224)">
        <path d="M16 24 C22 6, 40 2, 54 8 C66 2, 82 8, 86 24 Z" fill="#A66B37" stroke="#0B1F1B" strokeWidth="4.2" strokeLinejoin="round" />
        <path d="M8 24 L94 24 L102 60 C102 65, 96 68, 90 68 L12 68 C6 68, 0 65, 0 60 Z" fill="#2F7397" stroke="#0B1F1B" strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="4" y="20" width="94" height="10" rx="5" fill="#3D89B1" stroke="#0B1F1B" strokeWidth="4.2" />
        <path d="M18 48 L36 48" stroke="#7FC1E3" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
