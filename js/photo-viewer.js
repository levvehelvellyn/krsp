/* Shared photo gestures for cards and the full-screen viewer. */
(() => {
    function attachGestures(surface, getImage, { onSwipe, onZoom = () => {} } = {}) {
        let image = null;
        let scale = 1;
        let x = 0;
        let y = 0;
        let start = null;
        let pinch = null;
        let hadMultipleTouches = false;
        let suppressClickUntil = 0;
        let mouse = null;
        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        const suppressClick = () => { suppressClickUntil = performance.now() + 450; };
        surface.classList.add('photo-surface');

        function paint() {
            if (!image) return;
            if (scale <= 1.01) {
                scale = 1;
                x = y = 0;
                image.style.removeProperty('transform');
            } else {
                x = clamp(x, -image.clientWidth * (scale - 1) / 2, image.clientWidth * (scale - 1) / 2);
                y = clamp(y, -image.clientHeight * (scale - 1) / 2, image.clientHeight * (scale - 1) / 2);
                image.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
            }
            surface.classList.toggle('is-zoomed', scale > 1.01);
            onZoom(scale);
        }

        function reset() {
            if (image) image.style.removeProperty('transform');
            image = null;
            scale = 1;
            x = y = 0;
            start = pinch = mouse = null;
            surface.classList.remove('is-zoomed');
            onZoom(scale);
        }

        function selectImage() {
            const nextImage = getImage();
            if (!nextImage || !nextImage.naturalWidth || nextImage.hidden) return false;
            if (nextImage !== image) {
                reset();
                image = nextImage;
            }
            return true;
        }

        function center() {
            const rect = image.getBoundingClientRect();
            return { x: rect.left + rect.width / 2 - x, y: rect.top + rect.height / 2 - y };
        }

        function zoomTo(value, clientX, clientY) {
            if (!selectImage()) return;
            const origin = center();
            const px = (clientX ?? origin.x) - origin.x;
            const py = (clientY ?? origin.y) - origin.y;
            const nextScale = clamp(value, 1, 4);
            const ratio = nextScale / scale;
            x = px - (px - x) * ratio;
            y = py - (py - y) * ratio;
            scale = nextScale;
            paint();
        }

        function beginPinch(touches) {
            const a = touches[0];
            const b = touches[1];
            const origin = center();
            const midX = (a.clientX + b.clientX) / 2;
            const midY = (a.clientY + b.clientY) / 2;
            pinch = {
                distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
                scale, origin,
                contentX: (midX - origin.x - x) / scale,
                contentY: (midY - origin.y - y) / scale
            };
            hadMultipleTouches = true;
            suppressClick();
        }

        surface.addEventListener('touchstart', event => {
            if (event.target.closest('button') || !selectImage()) return;
            if (event.touches.length >= 2) {
                event.preventDefault();
                beginPinch(event.touches);
            } else {
                const touch = event.touches[0];
                hadMultipleTouches = false;
                start = { clientX: touch.clientX, clientY: touch.clientY, x, y, panning: scale > 1.01 };
                if (start.panning) event.preventDefault();
            }
        }, { passive: false });

        surface.addEventListener('touchmove', event => {
            if (!image || (!start && !pinch)) return;
            if (event.touches.length >= 2) {
                event.preventDefault();
                if (!pinch) beginPinch(event.touches);
                const a = event.touches[0];
                const b = event.touches[1];
                scale = clamp(pinch.scale * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.distance, 1, 4);
                x = (a.clientX + b.clientX) / 2 - pinch.origin.x - pinch.contentX * scale;
                y = (a.clientY + b.clientY) / 2 - pinch.origin.y - pinch.contentY * scale;
                paint();
                suppressClick();
            } else if (start) {
                const dx = event.touches[0].clientX - start.clientX;
                const dy = event.touches[0].clientY - start.clientY;
                if (start.panning) {
                    event.preventDefault();
                    x = start.x + dx;
                    y = start.y + dy;
                    paint();
                    if (Math.hypot(dx, dy) > 5) suppressClick();
                } else if (onSwipe && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    event.preventDefault();
                    suppressClick();
                }
            }
        }, { passive: false });

        surface.addEventListener('touchend', event => {
            if (!start && !pinch) return;
            if (event.touches.length >= 2) {
                beginPinch(event.touches);
                return;
            }
            if (event.touches.length === 1 && hadMultipleTouches) {
                const touch = event.touches[0];
                pinch = null;
                start = { clientX: touch.clientX, clientY: touch.clientY, x, y, panning: true };
                return;
            }
            if (event.touches.length) return;
            if (hadMultipleTouches) suppressClick();
            if (start && !start.panning && !hadMultipleTouches && onSwipe) {
                const touch = event.changedTouches[0];
                const dx = touch.clientX - start.clientX;
                const dy = touch.clientY - start.clientY;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                    suppressClick();
                    onSwipe(dx < 0 ? 1 : -1);
                }
            }
            start = pinch = null;
            hadMultipleTouches = false;
        });

        surface.addEventListener('touchcancel', () => {
            start = pinch = null;
            hadMultipleTouches = false;
            suppressClick();
        });

        surface.addEventListener('pointerdown', event => {
            if (event.pointerType !== 'mouse' || event.button !== 0 || scale <= 1.01 || event.target.closest('button')) return;
            mouse = { clientX: event.clientX, clientY: event.clientY, x, y };
            surface.setPointerCapture(event.pointerId);
            event.preventDefault();
        });
        surface.addEventListener('pointermove', event => {
            if (!mouse) return;
            const dx = event.clientX - mouse.clientX;
            const dy = event.clientY - mouse.clientY;
            x = mouse.x + dx;
            y = mouse.y + dy;
            paint();
            if (Math.hypot(dx, dy) > 5) suppressClick();
        });
        const endMouse = () => { mouse = null; };
        surface.addEventListener('pointerup', endMouse);
        surface.addEventListener('pointercancel', endMouse);
        surface.addEventListener('lostpointercapture', endMouse);
        surface.addEventListener('dragstart', event => event.preventDefault());
        surface.addEventListener('click', event => {
            if (!event.target.closest('button') && performance.now() < suppressClickUntil) {
                event.preventDefault();
                event.stopPropagation();
            }
        }, true);
        window.addEventListener('resize', reset);

        return { reset, zoomTo, zoomBy: factor => zoomTo(scale * factor), getScale: () => scale };
    }

    function createViewer(dialog) {
        const t = source => I18n.t(source);
        const stage = dialog.querySelector('.lightbox-stage');
        const image = stage.querySelector('img');
        const status = dialog.querySelector('.lightbox-status');
        const previous = dialog.querySelector('.lightbox-prev');
        const next = dialog.querySelector('.lightbox-next');
        const counter = dialog.querySelector('.lightbox-counter');
        const resetButton = dialog.querySelector('.zoom-reset');
        const zoomIn = dialog.querySelector('.zoom-in');
        const zoomOut = dialog.querySelector('.zoom-out');
        let state = null;
        const gestures = attachGestures(stage, () => image, {
            onSwipe: direction => step(direction),
            onZoom: scale => {
                resetButton.textContent = `${Math.round(scale * 100)}%`;
                zoomOut.disabled = scale <= 1.01;
                zoomIn.disabled = scale >= 3.99;
            }
        });

        function render() {
            if (!state) return;
            const items = state.getItems();
            if (!items.length) return;
            state.index = Math.max(0, Math.min(state.index, items.length - 1));
            const item = items[state.index];
            const src = item.src;
            const changed = src !== state.src;
            state.src = src;
            image.alt = item.alt || t('Фотография работы');
            if (changed) {
                gestures.reset();
                image.hidden = false;
                status.hidden = true;
                image.src = src;
                state.onSelect?.(item);
            }
            previous.hidden = next.hidden = items.length <= 1;
            counter.textContent = `${state.index + 1} / ${items.length} · ${item.alt || t('Фотография работы')}`;
        }

        function step(direction) {
            if (!state) return;
            const count = state.getItems().length;
            if (count < 2) return;
            state.index = (state.index + direction + count) % count;
            render();
        }

        function close() { if (dialog.open) dialog.close(); }
        image.addEventListener('error', () => {
            image.hidden = true;
            status.textContent = t('Не удалось загрузить фото');
            status.hidden = false;
        });
        image.addEventListener('load', () => {
            image.hidden = false;
            status.hidden = true;
        });
        previous.addEventListener('click', () => step(-1));
        next.addEventListener('click', () => step(1));
        dialog.querySelector('.lightbox-close').addEventListener('click', close);
        zoomIn.addEventListener('click', () => gestures.zoomBy(1.5));
        zoomOut.addEventListener('click', () => gestures.zoomBy(1 / 1.5));
        resetButton.addEventListener('click', gestures.reset);
        stage.addEventListener('dblclick', event => gestures.zoomTo(gestures.getScale() > 1 ? 1 : 2, event.clientX, event.clientY));
        stage.addEventListener('wheel', event => {
            event.preventDefault();
            gestures.zoomTo(gestures.getScale() * Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY);
        }, { passive: false });
        dialog.addEventListener('click', event => { if (event.target === dialog || event.target === stage) close(); });
        dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
        dialog.addEventListener('close', () => {
            gestures.reset();
            document.body.classList.remove('viewer-locked');
            state?.trigger?.focus({ preventScroll: true });
            state = null;
        });
        window.addEventListener('languagechange', () => {
            if (!status.hidden) status.textContent = t('Не удалось загрузить фото');
            render();
        });
        dialog.addEventListener('keydown', event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                step(event.key === 'ArrowLeft' ? -1 : 1);
            } else if (event.key === '+' || event.key === '=') {
                event.preventDefault();
                gestures.zoomBy(1.5);
            } else if (event.key === '-') {
                event.preventDefault();
                gestures.zoomBy(1 / 1.5);
            } else if (event.key === '0') {
                event.preventDefault();
                gestures.reset();
            }
        });

        return {
            open(getItems, item, source, onSelect, trigger = document.activeElement) {
                const items = getItems();
                if (!items.length) return;
                state = { getItems, index: Math.max(0, items.indexOf(item)), source, onSelect, trigger, src: null };
                render();
                document.body.classList.add('viewer-locked');
                if (!dialog.open) dialog.showModal();
                dialog.querySelector('.lightbox-close').focus();
            },
            sync(source) {
                if (!state || state.source !== source) return;
                const index = state.getItems().findIndex(item => item.src === state.src);
                state.index = Math.max(0, index);
                render();
            },
            close,
            isOpen: () => dialog.open
        };
    }

    window.PhotoTools = { attachGestures, createViewer };
})();
