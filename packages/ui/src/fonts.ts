// D-122: every face the apps use, served from the app itself (Fontsource, SIL
// OFL). No page asks Google or any other font service, so no font service
// sees who opens Tendline and none needs listing as a vendor.
//
// Each app imports this once, in its root layout. A browser downloads a face
// only when the page uses it, so the agency faces cost nothing elsewhere.
// One import per weight the styles use. A face added here goes on
// BUNDLED_FONTS in @tendline/contracts too.

// Tendline's own faces (--font-sans and --font-mono in tendline.css).
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";

// Faces agencies picked (tenants/<slug>/branding).
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/500.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
