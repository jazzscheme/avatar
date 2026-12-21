import React from "react";

export function AvatarGlobeIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      className={className}
      fill="none"
    >
      <defs>
        <radialGradient id="headerPlanetSphere" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="25%" stopColor="#38bdf8" />
          <stop offset="60%" stopColor="#0284c7" />
          <stop offset="85%" stopColor="#0369a1" />
          <stop offset="100%" stopColor="#0c2340" />
        </radialGradient>

        <radialGradient id="headerAtmosphereRim" cx="50%" cy="50%" r="50%">
          <stop offset="85%" stopColor="#38bdf8" stopOpacity="0" />
          <stop offset="96%" stopColor="#38bdf8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.9" />
        </radialGradient>

        <linearGradient id="headerLandGreen1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>

        <linearGradient id="headerLandGreen2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="60%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>

        <linearGradient id="headerCloudWhite" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="50%" stopColor="#e0f2fe" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
        </linearGradient>

        <radialGradient id="headerNightShadow" cx="80%" cy="75%" r="70%">
          <stop offset="0%" stopColor="#020617" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#020617" stopOpacity="0.55" />
          <stop offset="85%" stopColor="#020617" stopOpacity="0.8" />
        </radialGradient>

        <clipPath id="headerGlobeClip">
          <circle cx="128" cy="128" r="118" />
        </clipPath>
      </defs>

      {/* Atmospheric Halo Glow */}
      <circle cx="128" cy="128" r="126" fill="#38bdf8" opacity="0.25" />
      <circle cx="128" cy="128" r="122" fill="#7dd3fc" opacity="0.35" />

      {/* Planet Sphere Ocean Base (Full bleed) */}
      <circle cx="128" cy="128" r="118" fill="url(#headerPlanetSphere)" />

      {/* Clipped Continents, Weather Systems, Shadow */}
      <g clipPath="url(#headerGlobeClip)">
        <g transform="translate(128 128) scale(1.25) translate(-128 -128)">
          {/* NW Continent */}
          <path
            d="M 85 46 C 95 50, 115 58, 120 72 C 124 82, 110 92, 102 96 C 92 100, 80 88, 72 98 C 65 106, 70 120, 62 132 C 54 144, 42 140, 38 130 C 34 116, 40 98, 48 84 C 56 68, 72 44, 85 46 Z"
            fill="url(#headerLandGreen1)"
            opacity="0.9"
          />

          {/* East Continent */}
          <path
            d="M 134 92 C 152 86, 178 88, 192 102 C 204 114, 202 134, 190 146 C 180 156, 168 152, 160 166 C 152 180, 142 195, 130 198 C 120 200, 122 182, 128 170 C 134 156, 144 146, 140 134 C 136 122, 120 114, 124 102 C 126 96, 130 93, 134 92 Z"
            fill="url(#headerLandGreen2)"
            opacity="0.88"
          />

          {/* SW Land */}
          <path
            d="M 75 165 C 86 168, 96 178, 92 190 C 88 200, 74 204, 68 196 C 62 188, 64 172, 75 165 Z"
            fill="url(#headerLandGreen1)"
            opacity="0.85"
          />

          {/* Swirling Clouds */}
          <path
            d="M 40 76 C 70 65, 110 82, 145 68 C 175 56, 195 62, 218 78 C 192 72, 165 78, 138 84 C 105 92, 72 82, 40 76 Z"
            fill="url(#headerCloudWhite)"
          />
          <path
            d="M 50 128 C 75 120, 105 136, 135 126 C 165 116, 190 132, 215 138 C 185 142, 155 134, 125 144 C 95 154, 70 140, 50 128 Z"
            fill="url(#headerCloudWhite)"
          />
          <path
            d="M 80 188 C 110 180, 140 186, 170 178 C 192 172, 204 182, 210 194 C 190 192, 168 194, 146 198 C 120 202, 98 196, 80 188 Z"
            fill="url(#headerCloudWhite)"
          />
        </g>

        {/* Specular Glint */}
        <ellipse
          cx="95"
          cy="75"
          rx="55"
          ry="32"
          transform="rotate(-25 95 75)"
          fill="#ffffff"
          opacity="0.16"
        />

        {/* Planetary Shadow Curve */}
        <circle cx="128" cy="128" r="118" fill="url(#headerNightShadow)" />

        {/* Atmosphere Rim */}
        <circle cx="128" cy="128" r="118" fill="url(#headerAtmosphereRim)" />
      </g>

      <circle
        cx="128"
        cy="128"
        r="118"
        fill="none"
        stroke="#bae6fd"
        strokeWidth="1.6"
        opacity="0.75"
      />
    </svg>
  );
}
