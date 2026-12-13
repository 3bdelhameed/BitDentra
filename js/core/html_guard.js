/* html_guard.js — safety net against code hidden inside names / notes.
 *
 * Every screen should already escape the text it shows. This guard is the second
 * line of defence: any element added to the page later is cleaned before the
 * browser can run something from it:
 *   - event attributes the system never uses on dynamic content (onerror, onload,
 *     onfocus, onanimationstart, ontoggle …) are removed from every element;
 *   - images / media / svg keep only onclick (the x-ray viewer uses it);
 *   - script / iframe / object / embed / base / meta tags added by text are removed;
 *   - javascript: links are disabled.
 * The page's own static HTML (index.html) is not touched.
 */
(function () {
    'use strict';
    if (window.__bdHtmlGuard) return;
    window.__bdHtmlGuard = true;

    // handlers the system itself uses in dynamically generated HTML
    const ALLOWED = new Set(['onclick', 'onchange', 'oninput', 'onkeydown', 'onkeyup', 'onsubmit',
        'onmouseover', 'onmouseout', 'onmouseenter', 'onmouseleave', 'ondblclick']);
    const MEDIA = new Set(['IMG', 'VIDEO', 'AUDIO', 'SOURCE', 'TRACK', 'PICTURE', 'IMAGE', 'MATH']);
    const DROP = new Set(['SCRIPT', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'BASE', 'META', 'APPLET']);
    const SVG_NS = 'http://www.w3.org/2000/svg';

    function cleanEl(el) {
        const tag = (el.tagName || '').toUpperCase();
        if (DROP.has(tag)) {
            // keep scripts the app itself adds (they have a src on this site or a library CDN)
            if (tag === 'SCRIPT' && el.src) return;
            el.remove();
            return;
        }
        const isMedia = MEDIA.has(tag) || el.namespaceURI === SVG_NS;
        for (const attr of Array.from(el.attributes || [])) {
            const name = attr.name.toLowerCase();
            if (name.startsWith('on')) {
                let ok = isMedia ? name === 'onclick' : ALLOWED.has(name);
                // search boxes use onfocus; allow it only on inputs that can't grab focus by themselves
                if (!ok && name === 'onfocus' && (tag === 'INPUT' || tag === 'TEXTAREA') && !el.hasAttribute('autofocus')) ok = true;
                if (!ok) el.removeAttribute(attr.name);
            } else if ((name === 'href' || name === 'src' || name === 'xlink:href' || name === 'action' || name === 'formaction')
                && /^\s*javascript:/i.test(attr.value)) {
                el.removeAttribute(attr.name);
            }
        }
    }

    function cleanTree(node) {
        if (!node || node.nodeType !== 1) return;
        cleanEl(node);
        if (node.querySelectorAll) node.querySelectorAll('*').forEach(cleanEl);
    }

    function start() {
        const mo = new MutationObserver(muts => {
            for (const m of muts) {
                if (m.type === 'childList') m.addedNodes.forEach(cleanTree);
                else if (m.type === 'attributes' && m.attributeName && /^on/i.test(m.attributeName)) cleanEl(m.target);
            }
        });
        mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    start();
})();
