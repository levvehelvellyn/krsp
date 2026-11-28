/* ═══════════════════════════════════════════════
   Krivtsova.SPB — Optimized JavaScript
   ═══════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
    const t = (source, values) => I18n.t(source, values);

    /* ─── SHARED HEADER ON BOTH PAGES ─── */
    const header = document.querySelector('.header, .gallery-header');
    const nav = header.querySelector('nav');
    const menuButton = header.querySelector('.burger');
    const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 50);
    window.addEventListener('scroll', updateHeader, { passive: true });
    window.addEventListener('pageshow', updateHeader);
    updateHeader();

    /* ─── EXPANDABLE BIO ─── */
    const aboutToggle = document.querySelector('.about-toggle');
    const aboutMore = document.getElementById('aboutMore');

    if (aboutToggle && aboutMore) {
        aboutMore.inert = true;
        const aboutToggleText = aboutToggle.querySelector('span');

        aboutToggle.addEventListener('click', () => {
            const willOpen = aboutToggle.getAttribute('aria-expanded') !== 'true';

            aboutToggle.setAttribute('aria-expanded', String(willOpen));
            aboutMore.setAttribute('aria-hidden', String(!willOpen));
            aboutMore.classList.toggle('is-open', willOpen);
            aboutMore.inert = !willOpen;
            aboutToggleText.textContent = t(willOpen ? 'Свернуть' : 'Подробнее…');
        });
    }

    /* ─── MOBILE MENU ─── */
    function setMenuOpen(open) {
        nav.classList.toggle('active', open);
        menuButton.setAttribute('aria-expanded', String(open));
    }
    menuButton.addEventListener('click', () => setMenuOpen(!nav.classList.contains('active')));
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
    document.addEventListener('click', event => {
        if (!nav.contains(event.target) && !menuButton.contains(event.target)) setMenuOpen(false);
    });
    window.addEventListener('pagehide', () => setMenuOpen(false));

    /* ─── POSTER PREVIEW ON HOVER ─── */
    const preview = document.getElementById('posterPreview');
    const previewImg = preview?.querySelector('img');
    let hoveredPoster = null;

    function hidePosterPreview() {
        preview.style.opacity = '0';
        preview.style.transform = 'scale(0.92)';
    }
    previewImg?.addEventListener('load', () => {
        if (hoveredPoster && previewImg.naturalWidth) {
            preview.style.opacity = '1';
            preview.style.transform = 'scale(1)';
        }
    });
    previewImg?.addEventListener('error', hidePosterPreview);

    // Only enable on non-touch devices
    const isTouch = window.matchMedia('(pointer: coarse)').matches;

    // Hover preview for desktop
    if (!isTouch && preview) {
        document.querySelectorAll('.ex-card[data-poster]').forEach(card => {
            card.addEventListener('mouseenter', () => {
                const poster = card.dataset.poster;
                if (!poster) return;
                hoveredPoster = card;
                hidePosterPreview();
                previewImg.src = poster;
                if (previewImg.complete && previewImg.naturalWidth) preview.style.opacity = '1';
            });

            card.addEventListener('mouseleave', () => {
                hoveredPoster = null;
                hidePosterPreview();
            });

            card.addEventListener('mousemove', e => {
                const offset = 30;
                let x = e.clientX + offset;
                let y = e.clientY + offset;

                const previewRect = preview.getBoundingClientRect();
                const screenW = window.innerWidth;
                const screenH = window.innerHeight;

                if (x + previewRect.width > screenW - 20) {
                    x = e.clientX - previewRect.width - offset;
                }
                if (y + previewRect.height > screenH - 20) {
                    y = screenH - previewRect.height - 20;
                }
                if (y < 10) y = 10;

                const rotate = (e.clientX / screenW - 0.5) * 4;
                preview.style.left = x + 'px';
                preview.style.top = y + 'px';
                preview.style.transform = `scale(1) rotate(${rotate}deg)`;
            });
        });
    }

    /* ─── PHOTO VIEWER AND INLINE ZOOM ─── */
    const viewer = PhotoTools.createViewer(document.getElementById('lightbox'));
    const mainPhotos = Array.from(document.querySelectorAll('.gallery-item img'));
    const mainPhotoGroup = document.querySelector('.gallery-grid');

    function makePhotoButton(img, open) {
        img.tabIndex = 0;
        img.setAttribute('role', 'button');
        img.setAttribute('aria-label', t('Открыть фото: {title}', { title: img.alt }));
        img.draggable = false;
        img.addEventListener('click', open);
        img.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open(event);
            }
        });
    }

    document.querySelectorAll('.gallery-item, .about-image').forEach(surface => {
        const img = surface.querySelector('img');
        PhotoTools.attachGestures(surface, () => img);
        makePhotoButton(img, () => {
            if (!img.naturalWidth) return;
            const isMainPhoto = mainPhotos.includes(img);
            if (isMainPhoto) mainPhotos.forEach(photo => { photo.loading = 'eager'; });
            viewer.open(
                () => isMainPhoto ? mainPhotos.filter(photo => photo.naturalWidth > 0) : [img],
                img, isMainPhoto ? mainPhotoGroup : surface, null, img
            );
        });
    });
    mainPhotos.forEach(img => img.addEventListener('load', () => viewer.sync(mainPhotoGroup)));

    document.querySelectorAll('.ex-card[data-poster]').forEach(card => {
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        const updateLabel = () => card.setAttribute('aria-label', t('Открыть афишу: {title}', { title: card.querySelector('.ex-card-title').textContent }));
        updateLabel();
        window.addEventListener('languagechange', updateLabel);
        card.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                card.click();
            }
        });
        card.addEventListener('click', () => {
            const poster = card.dataset.poster;
            if (!poster) return;
            const item = { src: new URL(poster, document.baseURI).href, alt: card.querySelector('.ex-card-title').textContent };
            viewer.open(() => [item], item, card);
        });
    });

    document.addEventListener('keydown', event => {
        if (viewer.isOpen()) return;
        if (event.key === 'Escape' && nav.classList.contains('active')) {
            setMenuOpen(false);
            menuButton.focus();
        }
    });

    /* ─── COLLAPSIBLE WORK DESCRIPTIONS ─── */
    document.querySelectorAll('.work-desc').forEach((description, index) => {
        const paragraphs = Array.from(description.querySelectorAll('p:not(.work-year)'));
        if (!paragraphs.length) return;
        const details = document.createElement('div');
        details.className = 'work-details';
        details.id = `work-details-${index + 1}`;
        const inner = document.createElement('div');
        inner.className = 'work-details-inner';
        inner.append(...paragraphs);
        details.append(inner);
        description.append(details);
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'work-details-toggle';
        const moreLabel = description.classList.contains('series-description') ? 'Подробнее о серии' : 'Подробнее о работе';
        const updateLabel = () => {
            toggle.textContent = t(toggle.getAttribute('aria-expanded') === 'true' ? 'Свернуть описание' : moreLabel);
        };
        updateLabel();
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', details.id);
        toggle.hidden = true;
        description.append(toggle);
        toggle.addEventListener('click', () => {
            const expanded = toggle.getAttribute('aria-expanded') !== 'true';
            toggle.setAttribute('aria-expanded', String(expanded));
            updateLabel();
            details.classList.toggle('is-expanded', expanded);
        });
        const measure = () => {
            const limit = parseFloat(getComputedStyle(description).getPropertyValue('--description-preview-height'));
            const overflowing = inner.scrollHeight > limit + 1;
            details.classList.toggle('has-overflow', overflowing);
            toggle.hidden = !overflowing;
        };
        new ResizeObserver(measure).observe(inner);
        window.addEventListener('languagechange', () => { updateLabel(); measure(); });
        measure();
    });

    /* ─── CAROUSELS ─── */
    function initCarousels() {
        document.querySelectorAll('.carousel-container').forEach(container => {
            if (container.dataset.initialized === 'true') return;
            container.dataset.initialized = 'true';

            const track = container.querySelector('.carousel-track');
            const allImages = Array.from(track.querySelectorAll('img'));
            const prevBtn = container.querySelector('.carousel-btn.prev');
            const nextBtn = container.querySelector('.carousel-btn.next');
            const dotsContainer = container.querySelector('.carousel-dots');
            let pendingCount = allImages.length;

            const emptyState = document.createElement('div');
            emptyState.className = 'carousel-empty';
            emptyState.hidden = true;
            emptyState.setAttribute('role', 'status');

            const emptyMark = document.createElement('span');
            emptyMark.className = 'carousel-empty-mark';
            emptyMark.setAttribute('aria-hidden', 'true');
            emptyMark.textContent = '◇';

            const emptyText = document.createElement('span');
            emptyText.className = 'carousel-empty-text';
            emptyText.textContent = t('Фото ещё не добавлено');

            emptyState.append(emptyMark, emptyText);
            container.appendChild(emptyState);

            let currentIndex = 0;
            let slides = [];
            let renderedSlideCount = -1;
            let rebuildQueued = false;
            const gestures = PhotoTools.attachGestures(container, () => slides[currentIndex], {
                onSwipe: direction => goTo((currentIndex + direction + slides.length) % slides.length)
            });

            function update() {
                track.style.transform = `translateX(-${currentIndex * 100}%)`;
                slides.forEach((img, index) => {
                    img.classList.toggle('is-current', index === currentIndex);
                    img.tabIndex = index === currentIndex ? 0 : -1;
                    img.setAttribute('aria-hidden', String(index !== currentIndex));
                });
                dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, i) => {
                    dot.classList.toggle('active', i === currentIndex);
                    dot.setAttribute('aria-pressed', String(i === currentIndex));
                });
            }

            function goTo(index) {
                if (!slides.length) return;
                gestures.reset();
                currentIndex = Math.max(0, Math.min(index, slides.length - 1));
                update();
            }

            function next() {
                if (slides.length <= 1) return;
                goTo((currentIndex + 1) % slides.length);
            }

            function prev() {
                if (slides.length <= 1) return;
                goTo((currentIndex - 1 + slides.length) % slides.length);
            }

            function rebuildCarousel() {
                const currentImage = slides[currentIndex];
                slides = allImages.filter(img => !img.classList.contains('is-pending') && !img.classList.contains('is-missing'));
                const countChanged = slides.length !== renderedSlideCount;
                if (countChanged) {
                    dotsContainer.replaceChildren();
                    renderedSlideCount = slides.length;
                }

                if (!slides.length) {
                    currentIndex = 0;
                    track.style.display = 'none';
                    prevBtn.style.display = 'none';
                    nextBtn.style.display = 'none';
                    dotsContainer.style.display = 'none';
                    emptyText.textContent = t(pendingCount ? 'Загрузка фото…' : 'Фото ещё не добавлено');
                    emptyState.hidden = false;
                    return;
                }

                track.style.display = 'flex';
                emptyState.hidden = true;
                currentIndex = Math.max(0, slides.indexOf(currentImage));

                const hasMultipleSlides = slides.length > 1;
                if (hasMultipleSlides && countChanged) {
                    slides.forEach((_, i) => {
                        const dot = document.createElement('button');
                        dot.type = 'button';
                        dot.classList.add('carousel-dot');
                        dot.setAttribute('aria-label', t('Слайд {number}', { number: i + 1 }));
                        dot.addEventListener('click', () => goTo(i));
                        dotsContainer.appendChild(dot);
                    });
                }

                prevBtn.style.display = hasMultipleSlides ? 'flex' : 'none';
                nextBtn.style.display = hasMultipleSlides ? 'flex' : 'none';
                dotsContainer.style.display = hasMultipleSlides ? 'flex' : 'none';
                update();
                viewer.sync(container);
            }

            allImages.forEach(img => {
                makePhotoButton(img, event => {
                    if (img.classList.contains('is-pending') || img.classList.contains('is-missing')) return;
                    event.stopPropagation();
                    viewer.open(() => slides, img, container, item => goTo(slides.indexOf(item)), img);
                });
                img.tabIndex = -1;
                img.setAttribute('aria-hidden', 'true');
            });

            prevBtn.addEventListener('click', prev);
            nextBtn.addEventListener('click', next);

            rebuildCarousel();

            window.addEventListener('languagechange', () => {
                emptyText.textContent = t(pendingCount ? 'Загрузка фото…' : 'Фото ещё не добавлено');
                dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, index) => {
                    dot.setAttribute('aria-label', t('Слайд {number}', { number: index + 1 }));
                });
            });

            // Each carousel has ten numbered slots. Only photos that actually load
            // become slides, so the dots always match the files in its folder.
            function loadPhotos() {
                allImages.forEach(img => {
                    const settle = loaded => {
                        if (img.dataset.settled === 'true') return;
                        img.dataset.settled = 'true';
                        img.classList.remove('is-pending');
                        img.classList.toggle('is-missing', !loaded);
                        pendingCount -= 1;
                        if (!rebuildQueued) {
                            rebuildQueued = true;
                            requestAnimationFrame(() => {
                                rebuildQueued = false;
                                rebuildCarousel();
                            });
                        }
                    };

                    img.addEventListener('load', () => settle(true), { once: true });
                    img.addEventListener('error', () => settle(false), { once: true });
                    img.src = img.dataset.src;
                    if (img.complete) settle(img.naturalWidth > 0);
                });
            }

            if ('IntersectionObserver' in window) {
                const photoObserver = new IntersectionObserver(entries => {
                    if (entries.some(entry => entry.isIntersecting)) {
                        photoObserver.disconnect();
                        loadPhotos();
                    }
                }, { rootMargin: '300px 0px' });
                photoObserver.observe(container);
            } else {
                loadPhotos();
            }

        });
    }

    initCarousels();

    window.addEventListener('languagechange', () => {
        if (aboutToggle) aboutToggle.querySelector('span').textContent = t(aboutToggle.getAttribute('aria-expanded') === 'true' ? 'Свернуть' : 'Подробнее…');
        document.querySelectorAll('img[role="button"]').forEach(img => {
            img.setAttribute('aria-label', t('Открыть фото: {title}', { title: img.alt }));
        });
    });

    /* ─── SMOOTH SCROLL FOR ANCHOR LINKS ─── */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                const headerOffset = header.classList.contains('gallery-header') ? 90 : 80;
                const elementPosition = target.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.scrollY - headerOffset;
                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

});
