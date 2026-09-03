(() => {
    'use strict';

    const KEY = 'agentic-loop.workspace-size.v2';
    const clamp = (value, minimum, maximum) =>
        Math.min(maximum, Math.max(minimum, value));

    function start() {
        const workbench = document.querySelector('.exact-workbench');
        const left = workbench?.querySelector('.exact-left-workbench');
        const shell = left?.querySelector('.structure-discovery-preview-shell');
        const structure = shell?.querySelector('.structure-section');
        const preview = shell?.querySelector('#previewPanel');
        const data = workbench?.querySelector('.exact-data-host');

        if (!workbench || !left || !shell || !structure || !preview || !data
            || workbench.dataset.resizeReady === 'true') return false;

        workbench.dataset.resizeReady = 'true';
        workbench.classList.add('workspace-resizable');
        shell.classList.add('workspace-inner-resizable');

        let saved = {};
        try {
            localStorage.removeItem('agentic-loop.workspace-panels.v1');
            saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
        } catch { /* Preferences are optional. */ }

        const state = {
            outer: Number.isFinite(saved.outer) ? saved.outer : 55,
            inner: Number.isFinite(saved.inner) ? saved.inner : 43,
            minimized: new Set(Array.isArray(saved.minimized) ? saved.minimized : []),
        };
        const definitions = [
            ['structure', 'Discovered Structure', structure, '.section-header'],
            ['preview', 'Page Preview', preview, '.structure-preview-header'],
            ['data', 'Scrapable Data Preview', data, '.scrape-plan-preview-header'],
        ];
        const dock = document.createElement('div');
        dock.className = 'workspace-minimized-dock';
        const backdrop = document.createElement('div');
        backdrop.className = 'workspace-resize-backdrop';
        backdrop.innerHTML = '<span>✦</span><strong>Workspace panels are minimized</strong><small>Restore a panel below.</small>';
        const outerHandle = makeHandle('outer', 'Resize page panels and data preview');
        const innerHandle = makeHandle('inner', 'Resize structure and page preview');

        workbench.prepend(backdrop);
        workbench.append(outerHandle, dock);
        shell.append(innerHandle);

        function makeHandle(kind, label) {
            const handle = document.createElement('div');
            handle.className = `workspace-resize-handle workspace-resize-${kind}`;
            handle.tabIndex = 0;
            handle.setAttribute('role', 'separator');
            handle.setAttribute('aria-label', label);
            return handle;
        }

        function save() {
            try {
                localStorage.setItem(KEY, JSON.stringify({
                    outer: state.outer,
                    inner: state.inner,
                    minimized: [...state.minimized],
                }));
            } catch { /* Preferences are optional. */ }
        }

        function update() {
            const showStructure = !state.minimized.has('structure');
            const showPreview = !state.minimized.has('preview');
            const showData = !state.minimized.has('data');
            const showLeft = showStructure || showPreview;

            structure.classList.toggle('workspace-panel-minimized', !showStructure);
            preview.classList.toggle('workspace-panel-minimized', !showPreview);
            data.classList.toggle('workspace-panel-minimized', !showData);
            left.classList.toggle('workspace-panel-minimized', !showLeft);
            workbench.style.setProperty('--workspace-outer', `${state.outer}%`);
            shell.style.setProperty('--workspace-inner', `${state.inner}%`);
            workbench.dataset.leftVisible = String(showLeft);
            workbench.dataset.dataVisible = String(showData);
            shell.dataset.structureVisible = String(showStructure);
            shell.dataset.previewVisible = String(showPreview);
            outerHandle.hidden = !(showLeft && showData);
            innerHandle.hidden = !(showStructure && showPreview);
            workbench.classList.toggle('workspace-all-minimized', !showLeft && !showData);
        }

        for (const [id, title, element, headerSelector] of definitions) {
            const header = element.querySelector(headerSelector);
            if (!header) continue;
            const minimize = document.createElement('button');
            minimize.type = 'button';
            minimize.className = 'workspace-minimize-button';
            minimize.textContent = '−';
            minimize.title = `Minimize ${title}`;
            minimize.setAttribute('aria-label', `Minimize ${title}`);
            const restore = document.createElement('button');
            restore.type = 'button';
            restore.className = 'workspace-restore-button';
            restore.textContent = title;
            restore.hidden = !state.minimized.has(id);
            minimize.addEventListener('click', () => {
                state.minimized.add(id); restore.hidden = false; update(); save();
            });
            restore.addEventListener('click', () => {
                state.minimized.delete(id); restore.hidden = true; update(); save();
            });
            header.append(minimize);
            dock.append(restore);
        }

        function enableResize(handle, container, property) {
            handle.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                event.preventDefault();
                handle.setPointerCapture(event.pointerId);
                handle.classList.add('active');
                document.body.classList.add('workspace-is-resizing');
                const move = next => {
                    const bounds = container.getBoundingClientRect();
                    state[property] = clamp(
                        ((next.clientX - bounds.left) / bounds.width) * 100,
                        24, 76,
                    );
                    update();
                };
                const stop = () => {
                    handle.classList.remove('active');
                    document.body.classList.remove('workspace-is-resizing');
                    handle.removeEventListener('pointermove', move);
                    handle.removeEventListener('pointerup', stop);
                    handle.removeEventListener('pointercancel', stop);
                    save();
                };
                handle.addEventListener('pointermove', move);
                handle.addEventListener('pointerup', stop);
                handle.addEventListener('pointercancel', stop);
            });
        }

        enableResize(outerHandle, workbench, 'outer');
        enableResize(innerHandle, shell, 'inner');
        update();
        return true;
    }

    if (!start()) {
        const observer = new MutationObserver(() => {
            if (start()) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }
})();
