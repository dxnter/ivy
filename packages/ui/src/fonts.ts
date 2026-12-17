// The faces Ivy's tokens name, self-hosted, and fallbacks sized to match
// them so text does not move when they arrive. Import once at an app's root,
// beside tokens.css. fonts.css declares the Latin part of each face again,
// from the files this package exports as @dxnter/ui/fonts/*.woff2, so an app
// that preloads those preloads what the page uses.

import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/geist-mono";
import "./fonts.css";
