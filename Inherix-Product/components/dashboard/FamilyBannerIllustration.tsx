import React from "react";

export function FamilyBannerIllustration({ className = "h-32 w-auto" }: { className?: string }) {
  return (
    <div className="relative flex items-center justify-end select-none pointer-events-none">
      <svg
        viewBox="0 0 340 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
      >
        {/* Soft Background Leaf/Foliage Accent Vectors */}
        <g opacity="0.65">
          <path d="M10 130 C 5 95, 20 65, 45 45 C 30 75, 40 105, 10 130 Z" fill="#D0E3FF" />
          <path d="M40 45 C 60 25, 82 35, 76 62 C 60 50, 48 70, 40 45 Z" fill="#BFD9FF" />
          <path d="M5 85 C -8 72, 0 45, 22 35 C 16 58, 28 74, 5 85 Z" fill="#DCEBFF" />
          
          <path d="M330 135 C 340 105, 325 75, 338 50 C 322 75, 312 105, 330 135 Z" fill="#D0E3FF" />
          <path d="M310 95 C 295 78, 302 52, 328 48 C 316 68, 320 85, 310 95 Z" fill="#DCEBFF" />
        </g>

        {/* 1. Mother (Back Left) */}
        <g id="mother">
          {/* Hair back */}
          <path d="M82 40 C 65 38, 58 75, 62 105 L 98 105 C 102 75, 95 38, 82 40 Z" fill="#3D2314" />
          {/* Body / Clothing (Warm Amber/Yellow) */}
          <path d="M55 140 L 55 102 C 55 88, 68 80, 82 80 C 96 80, 109 88, 109 102 L 109 140 Z" fill="#F59E0B" />
          {/* Neck */}
          <rect x="77" y="70" width="10" height="15" rx="3" fill="#FCD34D" />
          {/* Head / Face */}
          <ellipse cx="82" cy="56" rx="16" ry="18" fill="#FCD34D" />
          {/* Hair front */}
          <path d="M66 52 C 66 36, 98 36, 98 52 C 92 42, 72 42, 66 52 Z" fill="#3D2314" />
          <path d="M64 48 C 60 60, 68 76, 70 82 C 73 72, 69 55, 64 48 Z" fill="#3D2314" />
          <path d="M100 48 C 104 60, 96 76, 94 82 C 91 72, 95 55, 100 48 Z" fill="#3D2314" />
          {/* Face Features */}
          <circle cx="76" cy="56" r="2" fill="#1E293B" />
          <circle cx="88" cy="56" r="2" fill="#1E293B" />
          <path d="M78 63 Q 82 67 86 63" stroke="#9A3412" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </g>

        {/* 2. Father (Back Right) */}
        <g id="father">
          {/* Body / Clothing (Royal Blue) */}
          <path d="M125 140 L 125 86 C 125 72, 140 64, 158 64 C 176 64, 191 72, 191 86 L 191 140 Z" fill="#2563EB" />
          {/* Neck */}
          <rect x="152" y="52" width="12" height="16" rx="4" fill="#FED7AA" />
          {/* Head / Face */}
          <ellipse cx="158" cy="38" rx="18" ry="20" fill="#FED7AA" />
          {/* Hair */}
          <path d="M138 36 C 138 18, 178 18, 178 36 C 168 24, 148 24, 138 36 Z" fill="#1E1B4B" />
          {/* Face Features */}
          <circle cx="150" cy="38" r="2" fill="#0F172A" />
          <circle cx="166" cy="38" r="2" fill="#0F172A" />
          <path d="M151 46 Q 158 51 165 46" stroke="#C2410C" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </g>

        {/* 3. Son 1 (Front Left - Cyan Shirt) */}
        <g id="son1">
          <path d="M28 140 L 28 108 C 28 98, 38 92, 52 92 C 66 92, 76 98, 76 108 L 76 140 Z" fill="#06B6D4" />
          <rect x="47" y="84" width="10" height="12" fill="#FED7AA" />
          <ellipse cx="52" cy="72" rx="14" ry="15" fill="#FED7AA" />
          <path d="M37 70 C 37 56, 67 56, 67 70 C 59 60, 45 60, 37 70 Z" fill="#1E1B4B" />
          <circle cx="47" cy="72" r="1.8" fill="#0F172A" />
          <circle cx="57" cy="72" r="1.8" fill="#0F172A" />
          <path d="M48 78 Q 52 82 56 78" stroke="#C2410C" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>

        {/* 4. Son 2 (Front Center - Bright Yellow Shirt) */}
        <g id="son2">
          <path d="M88 140 L 88 110 C 88 100, 99 94, 113 94 C 127 94, 138 100, 138 110 L 138 140 Z" fill="#EAB308" />
          <rect x="108" y="86" width="10" height="12" fill="#FDE68A" />
          <ellipse cx="113" cy="74" rx="14" ry="15" fill="#FDE68A" />
          <path d="M98 72 C 98 58, 128 58, 128 72 C 120 62, 106 62, 98 72 Z" fill="#451A03" />
          <circle cx="108" cy="74" r="1.8" fill="#0F172A" />
          <circle cx="118" cy="74" r="1.8" fill="#0F172A" />
          <path d="M109 80 Q 113 84 117 80" stroke="#9A3412" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>

        {/* 5. Daughter (Front Right - Red Shirt) */}
        <g id="daughter">
          <path d="M152 140 L 152 112 C 152 102, 163 96, 176 96 C 189 96, 200 102, 200 112 L 200 140 Z" fill="#EF4444" />
          <rect x="171" y="88" width="10" height="12" fill="#FED7AA" />
          <ellipse cx="176" cy="76" rx="14" ry="15" fill="#FED7AA" />
          <path d="M161 74 C 161 58, 191 58, 191 74 C 185 63, 167 63, 161 74 Z" fill="#3D2314" />
          <circle cx="159" cy="80" r="5" fill="#3D2314" />
          <circle cx="193" cy="80" r="5" fill="#3D2314" />
          <circle cx="171" cy="76" r="1.8" fill="#0F172A" />
          <circle cx="181" cy="76" r="1.8" fill="#0F172A" />
          <path d="M172 82 Q 176 86 180 82" stroke="#9A3412" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>

        {/* 6. Solid Blue Shield Badge with White Checkmark (Right Side) */}
        <g id="shield_badge" transform="translate(225, 20)">
          {/* Shield Outer Container */}
          <path
            d="M36 0 C 54 0, 72 7, 72 27 C 72 60, 43 88, 36 94 C 29 88, 0 60, 0 27 C 0 7, 18 0, 36 0 Z"
            fill="#2563EB"
          />
          {/* Shield Inner Gradient Layer */}
          <path
            d="M36 4 C 51 4, 66 10, 66 27 C 66 56, 40 81, 36 86 C 32 81, 6 56, 6 27 C 6 10, 21 4, 36 4 Z"
            fill="#3B82F6"
            opacity="0.3"
          />
          {/* Bold White Checkmark */}
          <path
            d="M22 45 L 31 54 L 50 34"
            stroke="#FFFFFF"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
