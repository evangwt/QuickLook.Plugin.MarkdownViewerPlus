async page => {
    const origin = 'https://markdown.quicklook.invalid';
    let source, sample;
    const resources = [], errors = [], results = {};
    const observe = e => errors.push(e.message);
    page.on('pageerror', observe);
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) {
            errors.push(url.origin);
            return route.abort();
        }
        const path = url.pathname;
        resources.push(path);
        if (path === '/source') {
            return route.fulfill(source === undefined
                ? { path: '../../test-samples/' + sample, contentType: 'text/plain; charset=utf-8' }
                : { body: source, contentType: 'text/plain; charset=utf-8' });
        }
        const asset = path === '/' ? '/templates/preview.html' : path;
        return route.fulfill({ path: '../../Resources' + asset });
    });
    const check = (value, message) => { if (!value) errors.push(sample + ' ' + message); };
    async function preview(name, text) {
        sample = name;
        source = text;
        resources.length = 0;
        await page.goto(origin + '/?' + name.split('.').pop());
        await page.waitForSelector('#content[data-ready]', { state: 'attached', timeout: 10000 });
        const data = await page.evaluate(() => ({
            engines: [...document.querySelectorAll('[data-engine]')].map(el => el.dataset.engine),
            images: [...document.querySelectorAll('.diagram')].map(el => el.naturalWidth),
            failures: [...document.querySelectorAll('.diagram-error')].map(el => el.textContent),
            math: document.querySelectorAll('mjx-container > svg').length,
            highlight: document.querySelectorAll('.hljs-keyword').length,
            overflow: document.body.scrollWidth > innerWidth
        }));
        results[name] = data;
        check(!data.overflow, 'page overflows');
        check(data.images.every(w => w > 0), 'undecodable diagram');
        return data;
    }
    try {
        await page.setViewportSize({ width: 960, height: 750 });
        await page.emulateMedia({ colorScheme: 'light' });
        const small = await preview('small.md');
        check(small.highlight > 0, 'missing code colors');
        check(!resources.some(path => /mermaid|mathjax|wasm/.test(path)), 'unnecessary script');
        const charts = await preview('mermaid.md');
        check(charts.engines.join() === [
            'xmermaid', 'xmermaid', 'xmermaid', 'mermaid', 'mermaid',
            'mermaid', 'mermaid', 'mermaid', 'mermaid', 'xmermaid'
        ].join(), 'diagram coverage');
        check(charts.images[1] >= 340, 'clipped sequence participants');
        check(resources.filter(p => p.endsWith('.wasm')).length === 1, 'WASM load count');
        await page.screenshot({path: 'mermaid.png', fullPage: true});
        const math = await preview('mathjax.md');
        await page.screenshot({path: 'math.png', fullPage: true});
        math.messages = await page.locator('[data-mml-node="merror"]').allTextContents();
        check(math.math === 9 && await page.locator('mjx-merror,[data-mml-node="merror"]').count() === 0, 'formulas');
        const mmd = await preview('flow.mmd');
        check(mmd.engines[0] === 'xmermaid', 'standalone .mmd');
        check(await page.locator('#ql-outline').isHidden(), 'standalone sidebar');
        const mm = await preview('test.mermaid', 'sequenceDiagram\nA->>B: message');
        check(mm.engines[0] === 'xmermaid', 'standalone .mermaid');
        await preview('text.mmd', '# 标题\n\n普通文档\n\n## 标题');
        check(await page.locator('#标题-1').count() === 1, 'MultiMarkdown or duplicate heading');
        const invalid = await preview('invalid.md', [
            '~~~mermaid', 'flowchart LR', 'A[broken', '~~~', '',
            '~~~mermaid', 'flowchart TD', 'A-->B', '~~~', '',
            '~~~mermaid', 'graph TD', 'A-->B', 'click A "javascript:alert(1)"', '~~~',
            '', '<script>document.title = "oops"</script>', '', '**after**'
        ].join('\n'));
        check(invalid.failures.length === 2 && invalid.engines.length === 1, 'isolated errors');
        check(invalid.failures[0]?.includes('第 2 行'), 'missing diagnostic range');
        check(await page.locator('pre:visible').count() === 2, 'missing source');
        check(await page.title() !== 'oops' && await page.locator('main strong').textContent() === 'after', 'HTML handling');
        await page.screenshot({path: 'invalid.png'});
        const blocked = await preview('blocked.md', '~~~mermaid\ngraph TD\nA-->B\nclick A "javascript:alert(1)"\n~~~');
        check(blocked.failures.length === 1 && !resources.includes('/js/mermaid.min.js'), 'unsafe fallback');
        check(await page.locator('#ql-outline').isHidden(), 'no headings');
        const v11 = await preview('xmermaid-v11.md', [
            '~~~kanban', 'Todo[待办]', '  task[查看文档]', '~~~', '',
            '~~~quadrantChart', '  x-axis 低 --> 高', '  y-axis 低 --> 高', '  quadrant-1 立即发布', '  文档: [0.8, 0.7]', '~~~', '',
            '~~~architecture-beta', '  service api(server)[API]', '~~~', '',
            '~~~packet-beta', '  title 数据包', '  0-15: "源端口"', '~~~', '',
            '~~~sankey-beta', '  A,B,1', '~~~', '',
            '~~~xychart-beta', '  x-axis [a, b]', '  y-axis 0 --> 10', '  bar [1, 2]', '~~~'
        ].join('\n'));
        check(v11.engines.length === 6 && v11.engines.every(e => e === 'xmermaid') && v11.failures.length === 0, 'xmermaid 1.1 aliases: ' + JSON.stringify(v11));
        const v1Sample = await preview('xmermaid.md');
        check(v1Sample.engines.length === 8 && v1Sample.engines.every(e => e === 'xmermaid') && v1Sample.failures.length === 0, 'xmermaid 1.1 sample: ' + JSON.stringify(v1Sample));
        const side = page.locator('#ql-sections');
        const toggle = page.locator('#ql-outline button');
        await page.setViewportSize({width: 1000, height: 600});
        await preview('long.md', Array.from({length: 36}, (_, i) =>
            '## ' + (i < 2 ? '重复标题' : '章节 ' + i) + '\n\n' + '段落内容\n\n'.repeat(15)).join('\n'));
        check(await side.isVisible() && await side.locator('a').count() === 36, 'automatic outline');
        check(await page.locator('main nav').count() === 0, 'unrequested inline TOC');
        await side.locator('a').nth(1).click();
        await page.waitForSelector('#ql-sections a[href="#重复标题-1"][aria-current]');
        check(await page.locator('#重复标题-1').evaluate(el => Math.abs(el.getBoundingClientRect().top) < 40), 'duplicate target');
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForSelector('#ql-sections a:last-child[aria-current]');
        check(await side.evaluate(el => el.scrollTop > 0 && el.getBoundingClientRect().top < 80), 'scroll tracking');
        await page.screenshot({path: 'sidebar-bottom.png'});
        await toggle.click();
        check(await side.isHidden(), 'collapse');
        await toggle.click();
        check(await side.isVisible(), 'expand');
        for (const theme of ['light','dark']) {
            await page.emulateMedia({ colorScheme: theme });
            await page.setViewportSize({width: theme === 'dark' ? 440 : 960, height: 750});
            const mix = await preview('preview.md');
            check(mix.engines.join() === 'xmermaid,xmermaid' && mix.math === 1 && mix.highlight > 0, 'mixed document');
            check(await page.locator('main nav a').count() === 3 && await page.locator('input:checked').count() === 1, 'TOC/tasks');
            check(await side.locator('a').count() === 3 && await side.isVisible() === (theme === 'light'), 'sidebar layout');
            await page.screenshot({path: theme + '.png', fullPage: true});
            if (theme === 'dark') {
                await toggle.click();
                await page.screenshot({path: 'sidebar-narrow.png'});
            }
            await side.locator('a').last().click();
            check(await side.isHidden() === (theme === 'dark'), 'dismiss narrow sidebar');
            await page.waitForFunction(() => decodeURIComponent(location.hash) === '#接口' && scrollY > 0);
            await page.locator('main nav a').first().click();
            await page.waitForFunction(() => decodeURIComponent(location.hash) === '#发布流程');
            const first = page.locator('[data-engine]').first();
            await first.hover();
            await first.getByText('源码', { exact: true }).click();
            check(await first.locator('pre').isVisible(), 'source toggle');
            await first.getByText('图表', { exact: true }).click();
            await first.locator('.diagram').click();
            check(await first.locator('.original').count() === 1, 'size toggle');
        }
    } finally {
        page.off('pageerror', observe);
        await page.unrouteAll();
    }
    if (errors.length) throw new Error(JSON.stringify({errors, results}));
    return results;
}
