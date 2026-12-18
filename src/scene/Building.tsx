// The static cutaway building, drawn once. Copied from prototype.html.
import { memo } from 'preact/compat';

function BuildingSvg({ win }: { win: string }) {
  return (
    <>
      <path d="M4 44h392v10H4z" fill="#1a2145" />
      <path d="M60 44V28h16v16M320 44l8-18 8 18" fill="none" stroke="#1a2145" stroke-width="4" />
      {/* bedroom */}
      <rect x="10" y="54" width="176" height="96" fill="#7f90ea" />
      <path d="M10 138h176v12H10z" fill="#4a5bb8" />
      <rect x="112" y="68" width="44" height="36" fill="#1a2145" />
      <rect x="115" y="71" width="38" height="30" fill={win} />
      <path d="M22 100h8v46h-8zM26 126h78v14H26zM98 126h6v20h-6z" fill="#8a4b2f" />
      <rect x="30" y="117" width="72" height="11" rx="4" fill="#fff" />
      <rect x="32" y="110" width="20" height="10" rx="5" fill="#dfe5ff" />
      <path d="M160 146v-34h18v34z" fill="#8a4b2f" />
      <circle cx="163" cy="129" r="1.5" fill="#ffc933" />
      {/* bathroom */}
      <rect x="214" y="54" width="176" height="96" fill="#8fdcd5" />
      <path d="M214 138h176v12H214z" fill="#46a39c" />
      <path d="M214 96h176" stroke="#fff" stroke-width="2" />
      <path d="M262 106h20v16h-20z" fill="#fff" />
      <path d="M256 122h28c0 10-6 12-8 24h-12c0-12-8-14-8-24z" fill="#f4f8ff" />
      <rect x="300" y="72" width="22" height="26" rx="11" fill="#e8fbff" stroke="#46a39c" stroke-width="2" />
      <path d="M298 114h26l-4 10h-18zM309 124h5v22h-5z" fill="#fff" />
      <path d="M340 60v84M340 144h48M374 66h10v80" fill="none" stroke="#fff" stroke-width="3" />
      <path d="M364 66h14l-3 7h-8z" fill="#1a2145" />
      <rect x="341" y="62" width="46" height="82" fill="#fff" opacity=".25" />
      {/* kitchen */}
      <rect x="10" y="156" width="176" height="96" fill="#ffd24d" />
      <path d="M10 240h176v12H10z" fill="#c98a1b" />
      <rect x="16" y="178" width="28" height="68" rx="3" fill="#f4f8ff" />
      <path d="M16 202h28M40 186v10M40 208v14" stroke="#8b94bd" stroke-width="2" />
      <path d="M48 214h54v32H48z" fill="#e4593f" />
      <path d="M46 210h58v5H46z" fill="#1a2145" />
      <rect x="54" y="222" width="20" height="16" rx="2" fill="#1a2145" />
      <path d="M60 200h18v10H60zM78 203h8" fill="#8b94bd" stroke="#8b94bd" stroke-width="2" />
      <path d="M48 166h54v18H48z" fill="#e4593f" />
      <path d="M126 220h48v5h-48zM130 225h4v21h-4zM166 225h4v21h-4z" fill="#8a4b2f" />
      <path d="M148 212h9v8h-9z" fill="#fff" />
      <path d="M150 156v14M140 178l10-9 10 9z" stroke="#1a2145" fill="#1a2145" stroke-width="2" />
      {/* living room */}
      <rect x="214" y="156" width="176" height="96" fill="#f58b6c" />
      <path d="M214 240h176v12H214z" fill="#b54f36" />
      <rect x="250" y="166" width="40" height="24" fill="#fff" />
      <path d="M254 187l10-12 8 8 6-5 8 9z" fill="#3d55c9" />
      <path d="M240 210q0-6 6-6h52q6 0 6 6v30h-64z" fill="#2c3d96" />
      <path d="M234 220h12v24h-12zM298 220h12v24h-12zM246 226h52v14h-52z" fill="#3d55c9" />
      <path d="M336 216h50v5h-50zM340 221h4v25h-4zM380 221h4v25h-4z" fill="#8a4b2f" />
      <rect x="356" y="192" width="28" height="20" rx="2" fill="#1a2145" />
      <path d="M368 212h5v4h-5z" fill="#1a2145" />
      {/* lift shaft */}
      <path d="M186 54h28v296h-28z" fill="#2c3563" />
      <path d="M200 54v296" stroke="#4d5894" />
      <path d="M4 150h392v6H4zM4 252h392v6H4zM4 54h6v296H4z" fill="#1a2145" />
      <path d="M390 54h6v198h-6z" fill="#1a2145" />
      {/* office */}
      <rect x="10" y="258" width="176" height="92" fill="#cfd6ee" />
      <path d="M10 340h176v10H10z" fill="#7d87b3" />
      <path d="M76 316h74v5H76zM80 321h5v23h-5zM142 321h5v23h-5z" fill="#1a2145" />
      <rect x="104" y="290" width="34" height="23" rx="2" fill="#1a2145" />
      <rect x="106" y="292" width="30" height="18" fill="#fff" />
      <path d="M109 305l6-5 6 3 9-8" fill="none" stroke="#d9361f" stroke-width="2" />
      <path d="M118 313h6v4h-6z" fill="#1a2145" />
      <rect x="16" y="288" width="26" height="56" fill="#7d87b3" />
      <path d="M18 304h22M18 322h22" stroke="#cfd6ee" stroke-width="2" />
      <rect x="56" y="266" width="32" height="20" fill="#fff" />
      <path d="M60 282v-5M66 282v-9M72 282v-7M78 282v-12" stroke="#3d55c9" stroke-width="3" />
      {/* tavern */}
      <rect x="214" y="258" width="88" height="92" fill="#fff" />
      <path d="M214 340h88v10h-88z" fill="#8b94bd" />
      <path d="M214 258h88v16q-7 8-14.600 0-7 8-14.600 0-7 8-14.600 0-7 8-14.600 0-7 8-14.600 0-7 8-15 0z" fill="#3d55c9" />
      <path d="M256 318h40v4h-40zM274 322h4v22h-4z" fill="#3d55c9" />
      <path d="M264 308h7v10h-7z" fill="#ffc933" />
      <path d="M280 314h12l-3 4h-6z" fill="#d9361f" />
      {/* park */}
      <path d="M302 258h94v92h-94z" fill={win} />
      <path d="M302 340h98v16h-98z" fill="#4c9a52" />
      <path d="M380 344v-34h6v34z" fill="#8a4b2f" />
      <circle cx="383" cy="298" r="20" fill="#4c9a52" />
      <circle cx="376" cy="292" r="10" fill="#6ab86c" />
      <path d="M308 328h26v4h-26zM311 332h3v12h-3zM328 332h3v12h-3zM308 318h26v4h-26z" fill="#8a4b2f" />
      <path d="M0 350h302v6H0z" fill="#1a2145" />
    </>
  );
}

/** Re-renders only when the window colour (sky) changes. */
export const Building = memo(BuildingSvg);
