// The head script that marks a page with what only the browser knows. It
// lives apart from the components, with no imports, so a Vite config or a
// server can read it without StyleX: `@dxnter/ui/platform-script`.

/** Apple's platforms as navigator names them: "macOS" and "iOS" from
 * userAgentData, "MacIntel", "iPhone" and "iPad" from platform, and
 * "Mac OS X" in a user agent. */
export const applePattern = "mac|iphone|ipad|ipod|^ios$";

/**
 * A script for the page's head that marks the document with what only the
 * browser knows, before it paints. `data-ivy-platform` is `"apple"` on Apple
 * devices and `"other"` elsewhere: ShortcutKeys reads it, so a page rendered
 * on a server shows ⌘ or Ctrl from its first frame and never swaps one for
 * the other. `data-ivy-share` is set where the browser can open a share
 * sheet: CopyField reads it, so its Share button is there from the first
 * frame or not at all. Render it inline, as `<script
 * dangerouslySetInnerHTML={{ __html: platformScript }} />`, before the body,
 * or import it from `@dxnter/ui/platform-script` to write it into an
 * `index.html`.
 */
export const platformScript = `try{var n=navigator,d=document.documentElement,p=(n.userAgentData&&n.userAgentData.platform)||n.platform||n.userAgent;d.setAttribute("data-ivy-platform",/${applePattern}/i.test(p)?"apple":"other");if(typeof n.share=="function")d.setAttribute("data-ivy-share","")}catch(e){}`;
