(() => {
    'use strict';

    const content = document.getElementById('content');
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const scripts = new Map();
    let sdkPromise;
    function initXmermaidWasm(lib) {
        // 1.1 loads WASM during support detection, before render options are read.
        const url = new URL('./js/xmermaid/xmermaid_wasm_bg.wasm', location.href);
        return lib.initWasm({ wasmUrl: url, fetch: target => fetch(target) });
    }
    function sdk() {
        return sdkPromise ||= import('./xmermaid/xmermaid.esm.js')
            .then(async lib => (await initXmermaidWasm(lib), lib));
    }

    function loadScript(url) {
        if (!scripts.has(url)) {
            scripts.set(url, new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = url;
                script.onload = resolve;
                script.onerror = () => reject(new Error('无法加载 ' + url));
                document.head.append(script);
            }));
        }
        return scripts.get(url);
    }

    // Keep Markdown escapes, emphasis and smart punctuation out of TeX.
    function mathRule(state, silent) {
        const { src, pos } = state;
        const pair = src.slice(pos, pos + 2);
        const open = ['$$', '\\(', '\\['].includes(pair) ? pair : src[pos];
        if (open !== '$' && open.length !== 2) return false;
        const start = pos + open.length;
        if (open === '$' && /\s/.test(src[start])) return false;
        const close = open === '\\(' ? '\\)' : open === '\\[' ? '\\]' : open;
        let end = start;
        while (end < state.posMax) {
            if (src.startsWith(close, end)) break;
            if (open === '$' && src[end] === '\n') return false;
            end += src[end] === '\\' ? 2 : 1;
        }
        if (end === start || end + close.length > state.posMax) return false;
        if (open === '$' && (/\s/.test(src[end - 1]) || /\d/.test(src[end + 1]))) return false;
        if (!silent) {
            const token = state.push('tex', 'span', 0);
            token.content = src.slice(pos, end + close.length);
        }
        state.pos = end + close.length;
        return true;
    }

    function markdown(source) {
        const md = markdownit({ html: true, linkify: true });
        md.inline.ruler.before('escape', 'tex', mathRule);
        md.renderer.rules.tex = (tokens, i) =>
            '<span class="tex">' + md.utils.escapeHtml(tokens[i].content) + '</span>';
        for (const name of ['th_open', 'td_open']) {
            md.renderer.rules[name] = (tokens, i, options, env, renderer) => {
                const token = tokens[i];
                const style = token.attrGet('style');
                if (style) token.attrSet('align', style.replace('text-align:', ''));
                return renderer.renderToken(tokens, i, options);
            };
        }
        const fragment = DOMPurify.sanitize(md.render(source), {
            RETURN_DOM_FRAGMENT: true,
            ALLOWED_TAGS: ('h1 h2 h3 h4 h5 h6 p a b strong em i del s u sub sup kbd mark ins small ' +
                'ul ol li dl dt dd br hr pre code div span blockquote img figure figcaption ' +
                'table thead tbody tfoot tr th td caption details summary').split(' '),
            ALLOWED_ATTR: 'href title src alt width height align class start colspan rowspan open dir'.split(' '),
            ALLOW_DATA_ATTR: false
        });
        for (const img of fragment.querySelectorAll('img')) {
            const src = img.getAttribute('src') || '';
            if (!src || /^(?:[a-z][\w+.-]*:|[\\/])/i.test(src) && !/^data:image\//i.test(src)) {
                img.replaceWith(document.createTextNode(img.alt));
            }
        }
        content.replaceChildren(fragment);
        for (const li of content.querySelectorAll('li')) {
            const first = li.querySelector(':scope > p:first-child') || li;
            const text = first.firstChild;
            const match = text?.nodeType === Node.TEXT_NODE && text.data.match(/^\[([ xX])\]\s+/);
            if (!match) continue;
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.checked = match[1] !== ' ';
            box.disabled = true;
            text.deleteData(0, match[0].length);
            first.prepend(box);
            li.classList.add('task-list-item');
        }
        const headings = content.querySelectorAll('h1,h2,h3,h4,h5,h6');
        if (!headings.length) return;
        const toc = document.createElement('nav');
        toc.setAttribute('aria-label', '正文目录');
        for (const heading of headings) {
            const slug = heading.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, '')
                .replace(/\s+/g, '-') || 'section';
            let id = slug;
            for (let i = 1; document.getElementById(id); i++) id = slug + '-' + i;
            heading.id = id;
            const link = document.createElement('a');
            link.className = 'anchor';
            link.href = '#' + id;
            link.setAttribute('aria-label', '跳转到本节');
            heading.append(link);

            const item = document.createElement('a');
            item.href = '#' + id;
            item.textContent = heading.textContent.trim() || heading.querySelector('img')?.alt || id;
            item.style.setProperty('--depth', Number(heading.tagName[1]) - 1);
            toc.append(item);
        }
        for (const p of content.querySelectorAll('p')) {
            if (/^\[toc\]$/i.test(p.textContent.trim()) && !p.children.length) p.replaceWith(toc.cloneNode(true));
        }
        const sections = document.getElementById('ql-sections');
        sections.append(...toc.childNodes);
        setupOutline(headings, sections);
    }

    function setupOutline(headings, sections) {
        const outline = document.getElementById('ql-outline');
        const toggle = outline.querySelector('button');
        const narrow = matchMedia('(max-width: 640px)');
        const links = [...sections.children];
        let active, scheduled = false;

        function update() {
            scheduled = false;
            if (sections.hidden) return;
            // Read current positions so reflow from images, diagrams and formulas is reflected.
            let lo = 0, hi = headings.length;
            while (lo < hi) {
                const mid = (lo + hi) >>> 1;
                if (headings[mid].getBoundingClientRect().top <= 40) lo = mid + 1;
                else hi = mid;
            }
            let index = Math.max(0, lo - 1);
            if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) {
                // Several anchors near the bottom can share the same scroll position.
                const target = content.querySelector(':target');
                const selected = target ? Array.prototype.indexOf.call(headings, target) : -1;
                if (selected >= index) index = selected;
                else if (scrollY > 0) index = headings.length - 1;
            }
            const current = links[index];
            if (current === active) return;
            active?.removeAttribute('aria-current');
            current.setAttribute('aria-current', 'location');
            active = current;
            const top = current.offsetTop;
            const bottom = top + current.offsetHeight;
            if (top < sections.scrollTop || bottom > sections.scrollTop + sections.clientHeight) {
                sections.scrollTop = top - sections.clientHeight / 3;
            }
        }

        function schedule() {
            if (!scheduled) requestAnimationFrame(update);
            scheduled = true;
        }

        function expand(open) {
            sections.hidden = !open;
            toggle.setAttribute('aria-expanded', String(open));
            toggle.title = open ? '收起目录' : '展开目录';
            toggle.setAttribute('aria-label', toggle.title);
            if (open) schedule();
        }

        outline.hidden = false;
        expand(!narrow.matches);
        toggle.onclick = () => expand(sections.hidden);
        narrow.onchange = () => expand(!narrow.matches);
        document.addEventListener('click', event => {
            if (narrow.matches && !sections.hidden &&
                (!outline.contains(event.target) || event.target.closest('#ql-sections a'))) expand(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && narrow.matches && !sections.hidden) {
                expand(false);
                toggle.focus();
            }
        });
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('hashchange', schedule);
        new ResizeObserver(schedule).observe(content);
    }

    function button(text, action) {
        const element = document.createElement('button');
        element.type = 'button';
        element.textContent = text;
        element.addEventListener('click', action);
        return element;
    }

    function codeFrame(code) {
        const pre = code.parentElement;
        const frame = document.createElement('div');
        frame.className = 'code-frame';
        pre.replaceWith(frame);
        const tools = document.createElement('div');
        tools.className = 'tools';
        const copy = button('复制', async () => {
            try {
                await navigator.clipboard.writeText(code.textContent);
                copy.textContent = '已复制';
            } catch {
                copy.textContent = '复制失败';
            }
            setTimeout(() => { copy.textContent = '复制'; }, 1500);
        });
        tools.append(copy);
        frame.append(tools, pre);
        return { frame, tools, pre };
    }

    const headers = {
        mermaid: '', mmd: '', graph: 'graph', flow: 'flowchart', flowchart: 'flowchart',
        sequence: 'sequenceDiagram', sequencediagram: 'sequenceDiagram',
        class: 'classDiagram', classdiagram: 'classDiagram',
        state: 'stateDiagram-v2', statediagram: 'stateDiagram', 'statediagram-v2': 'stateDiagram-v2',
        er: 'erDiagram', erdiagram: 'erDiagram', gitgraph: 'gitGraph', journey: 'journey',
        gantt: 'gantt', pie: 'pie', timeline: 'timeline', mindmap: 'mindmap',
        quadrant: 'quadrantChart', quadrantchart: 'quadrantChart',
        requirement: 'requirementDiagram', requirementdiagram: 'requirementDiagram',
        c4: 'C4Context', c4context: 'C4Context', c4container: 'C4Container',
        c4component: 'C4Component', c4dynamic: 'C4Dynamic', c4deployment: 'C4Deployment',
        zenuml: 'zenuml', sankey: 'sankey-beta', 'sankey-beta': 'sankey-beta',
        xychart: 'xychart-beta', 'xychart-beta': 'xychart-beta',
        block: 'block-beta', 'block-beta': 'block-beta',
        packet: 'packet-beta', 'packet-beta': 'packet-beta', kanban: 'kanban',
        architecture: 'architecture-beta', 'architecture-beta': 'architecture-beta',
        radar: 'radar-beta', 'radar-beta': 'radar-beta',
        usecase: 'usecase-beta', 'usecase-beta': 'usecase-beta',
        railroad: 'railroad-ebnf-beta', 'railroad-ebnf': 'railroad-ebnf-beta',
        'railroad-ebnf-beta': 'railroad-ebnf-beta', 'railroad-abnf': 'railroad-abnf-beta',
        'railroad-abnf-beta': 'railroad-abnf-beta', 'railroad-peg': 'railroad-peg-beta',
        'railroad-peg-beta': 'railroad-peg-beta'
    };

    function diagramSource(lib, text, lang) {
        const header = headers[lang];
        if (!header || lib.detectDiagramType(text) !== 'unknown') return text;
        if (header === 'graph' || header === 'flowchart') {
            return header + (/^\s*(?:LR|RL|TB|TD|BT)\b/.test(text) ? ' ' : ' TD\n') + text;
        }
        return header + '\n' + text;
    }

    function fitSvg(svg, scratch) {
        // The last participant or a long label can extend beyond the SDK's viewBox.
        scratch.append(svg);
        const box = svg.getBBox();
        const view = svg.viewBox.baseVal;
        const x = Math.min(0, box.x - 12);
        const y = Math.min(0, box.y - 12);
        const width = Math.max(view.width, box.x + box.width + 12) - x;
        const height = Math.max(view.height, box.y + box.height + 12) - y;
        svg.setAttribute('viewBox', [x, y, width, height].join(' '));
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
    }

    async function renderSvg(lib, source, index) {
        const scratch = document.createElement('div');
        scratch.className = 'scratch';
        document.body.append(scratch);
        try {
            const preset = dark ? lib.DARK_THEME : lib.LIGHT_THEME;
            const theme = {
                ...preset, colors: { ...preset.colors, background: dark ? '#0d1117' : '#ffffff' }
            };
            const renderer = new lib.XMermaid({ container: scratch, theme });
            const options = { theme, securityLevel: 'strict' };
            let primary, failure;
            try {
                const { svg, diagramType } = await renderer.renderToSVGElement(source, options);
                fitSvg(svg, scratch);
                primary = { svg, engine: 'xmermaid' };
                // Prefer Mermaid.js for these families when it can give a richer layout; xmermaid remains the fallback.
                if (!['gitgraph', 'timeline', 'class', 'gantt', 'er', 'state'].includes(diagramType)) return primary;
            } catch (error) {
                if (error.diagnostics?.some(item => item.code.startsWith('security_blocked_'))) throw error;
                failure = error;
            }
            try {
                scratch.replaceChildren();
                await loadScript('/js/mermaid.min.js');
                mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
                    theme: dark ? 'dark' : 'default', flowchart: { htmlLabels: false } });
                const result = await mermaid.render('fallback-' + index, source, scratch);
                const svg = new DOMParser().parseFromString(result.svg, 'image/svg+xml').querySelector('svg');
                if (!svg) throw new Error('无效的 SVG');
                return { svg, engine: 'mermaid' };
            } catch (error) {
                if (primary) return primary;
                throw failure || error;
            }
        } finally {
            scratch.remove();
        }
    }

    async function renderDiagram(code, lang, index, ui) {
        const { frame, tools, pre } = ui;
        try {
            const lib = await sdk();
            const source = diagramSource(lib, code.textContent, lang);
            const { svg, engine } = await renderSvg(lib, source, index);
            const image = new Image();
            image.alt = 'Mermaid 图表';
            image.className = 'diagram';
            image.title = '切换原始大小';
            const bounds = svg.viewBox.baseVal;
            if (bounds.width > 0) image.width = Math.ceil(bounds.width);
            // An image isolates SVG styles, links and repeated marker IDs from the preview.
            const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            try {
                image.src = url;
                await image.decode();
            } finally {
                URL.revokeObjectURL(url);
            }
            frame.dataset.engine = engine;
            const canvas = document.createElement('div');
            canvas.className = 'diagram-view';
            image.onclick = () => image.classList.toggle('original');
            canvas.append(image);
            frame.append(canvas);
            pre.hidden = true;
            const toggle = button('源码', () => {
                pre.hidden = !pre.hidden;
                canvas.hidden = !pre.hidden;
                toggle.textContent = pre.hidden ? '源码' : '图表';
            });
            tools.prepend(toggle);
        } catch (error) {
            const notice = document.createElement('div');
            notice.className = 'diagram-error';
            const diagnostic = error.diagnostics?.find(item => item.severity === 'error');
            const range = diagnostic?.range;
            notice.textContent = '图表无法渲染' + (range ? '（第 ' + range.startLine + ' 行，第 ' +
                range.startColumn + ' 列）' : '') + ' · ' + (diagnostic?.message || error.message).slice(0, 220);
            frame.prepend(notice);
        }
    }

    async function renderMath() {
        const expressions = content.querySelectorAll('.tex');
        if (!expressions.length) return;
        await loadScript('/js/mathjax-config.js');
        await loadScript('/js/mathjax/tex-mml-svg.js');
        await MathJax.startup.promise;
        await MathJax.typesetPromise([...expressions]);
    }

    async function preview() {
        const response = await fetch('/source');
        if (!response.ok) throw new Error('读取文档失败');
        const source = await response.text();
        const extension = location.search.slice(1);
        const bare = extension === 'mermaid' || (extension === 'mmd' &&
            (await sdk()).detectDiagramType(source) !== 'unknown');
        if (bare) {
            const code = document.createElement('code');
            code.className = 'language-mermaid';
            code.textContent = source;
            const pre = document.createElement('pre');
            pre.append(code);
            content.append(pre);
        } else {
            markdown(source);
        }

        const diagrams = [];
        const tasks = [renderMath()];
        for (const code of content.querySelectorAll('pre > code')) {
            const lang = code.className.match(/\blanguage-(\S+)/)?.[1].toLowerCase() || '';
            const ui = codeFrame(code);
            if (Object.hasOwn(headers, lang)) {
                diagrams.push({ code, lang, ui });
            } else if (lang && lang !== 'text' && lang !== 'plaintext') {
                tasks.push(loadScript('/js/highlight.min.js').then(() => {
                    if (hljs.getLanguage(lang)) hljs.highlightElement(code);
                }));
            }
        }
        tasks.push((async () => {
            for (const [i, { code, lang, ui }] of diagrams.entries()) {
                await renderDiagram(code, lang, i, ui);
            }
        })());
        for (const result of await Promise.allSettled(tasks)) {
            if (result.status === 'rejected') console.warn(result.reason);
        }
    }

    preview().catch(error => {
        content.textContent = '无法预览文档。' + error.message;
    }).finally(() => { content.dataset.ready = 'true'; });
})();
