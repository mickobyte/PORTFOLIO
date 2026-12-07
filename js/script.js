/**
 * MICKO JAMES AMOLO | Interactive Portfolio Script
 * Features: Dark/Light Mode, Audio Player, Carousel & Lightbox,
 * Filter Tabs, Typewriter Effect, ScrollSpy, Toast Alerts, Resume Modal
 */

document.addEventListener('DOMContentLoaded', () => {
    // ==========================================
    // 1. Theme Management (Dark / Light Mode)
    // ==========================================
    const themeToggleBtns = document.querySelectorAll('.theme-toggle-btn');
    const savedTheme = localStorage.getItem('micko_theme') || 'dark';

    const applyTheme = (theme) => {
        if (theme === 'light') {
            document.body.classList.add('light-mode');
            themeToggleBtns.forEach(btn => {
                btn.innerHTML = '🌙';
                btn.setAttribute('title', 'Switch to Dark Mode');
            });
        } else {
            document.body.classList.remove('light-mode');
            themeToggleBtns.forEach(btn => {
                btn.innerHTML = '💡';
                btn.setAttribute('title', 'Switch to Light Mode');
            });
        }
        localStorage.setItem('micko_theme', theme);
    };

    applyTheme(savedTheme);

    themeToggleBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const isLight = document.body.classList.contains('light-mode');
            applyTheme(isLight ? 'dark' : 'light');
            showToast(isLight ? '🌙 Dark Mode activated' : '☀️ Light Mode activated');
        });
    });

    // ==========================================
    // 2. Mobile Navigation Drawer
    // ==========================================
    const menuToggleBtn = document.querySelector('.menu-toggle-btn');
    const mobileDrawer = document.querySelector('.mobile-nav-drawer');
    const mobileOverlay = document.querySelector('.mobile-nav-overlay');
    const mobileCloseBtn = document.querySelector('.mobile-drawer-close');
    const mobileLinks = document.querySelectorAll('.mobile-nav-link');

    const toggleMobileMenu = (open) => {
        if (open) {
            mobileDrawer.classList.add('open');
            mobileOverlay.classList.add('open');
            document.body.style.overflow = 'hidden';
        } else {
            mobileDrawer.classList.remove('open');
            mobileOverlay.classList.remove('open');
            document.body.style.overflow = '';
        }
    };

    if (menuToggleBtn) {
        menuToggleBtn.addEventListener('click', () => toggleMobileMenu(true));
    }
    if (mobileCloseBtn) {
        mobileCloseBtn.addEventListener('click', () => toggleMobileMenu(false));
    }
    if (mobileOverlay) {
        mobileOverlay.addEventListener('click', () => toggleMobileMenu(false));
    }
    mobileLinks.forEach(link => {
        link.addEventListener('click', () => toggleMobileMenu(false));
    });

    // ==========================================
    // 3. ScrollSpy & Sticky Header
    // ==========================================
    const header = document.querySelector('.site-header');
    const backToTopBtn = document.querySelector('.back-to-top');
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        const scrollY = window.scrollY;

        // Sticky Header Blur
        if (scrollY > 40) {
            header?.classList.add('scrolled');
        } else {
            header?.classList.remove('scrolled');
        }

        // Back to Top Button
        if (scrollY > 400) {
            backToTopBtn?.classList.add('visible');
        } else {
            backToTopBtn?.classList.remove('visible');
        }

        // Active Nav Link Spy
        sections.forEach(current => {
            const sectionHeight = current.offsetHeight;
            const sectionTop = current.offsetTop - 120;
            const sectionId = current.getAttribute('id');

            if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
                navLinks.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${sectionId}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    });

    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // ==========================================
    // 4. Typewriter Tagline Effect
    // ==========================================
    const typewriterElement = document.querySelector('.typewriter-text');
    if (typewriterElement) {
        const roles = [
            'IT Sophomore @ DSSC',
            'Digital Artist & Illustrator',
            'Graphic & PubMat Designer',
            'C# & Web Developer',
            'Creative Problem Solver'
        ];
        let roleIndex = 0;
        let charIndex = 0;
        let isDeleting = false;
        let typingSpeed = 100;

        const type = () => {
            const currentRole = roles[roleIndex];
            if (isDeleting) {
                typewriterElement.textContent = currentRole.substring(0, charIndex - 1);
                charIndex--;
                typingSpeed = 50;
            } else {
                typewriterElement.textContent = currentRole.substring(0, charIndex + 1);
                charIndex++;
                typingSpeed = 100;
            }

            if (!isDeleting && charIndex === currentRole.length) {
                isDeleting = true;
                typingSpeed = 1800; // Pause at end of text
            } else if (isDeleting && charIndex === 0) {
                isDeleting = false;
                roleIndex = (roleIndex + 1) % roles.length;
                typingSpeed = 400;
            }

            setTimeout(type, typingSpeed);
        };

        type();
    }

    // ==========================================
    // 5. Interactive Spotify Playlist Widget
    // ==========================================
    const audioWidget = document.getElementById('spotifyAudioWidget');
    const spotifyDrawer = document.getElementById('spotifyDrawer');
    const spotifyEmbedBody = document.getElementById('spotifyEmbedBody');
    const spotifyExternalLink = document.getElementById('spotifyExternalLink');
    const spotifyDrawerClose = document.getElementById('spotifyDrawerClose');
    const spotifyShuffleBtn = document.getElementById('spotifyShuffleBtn');
    const spotifyLoopBtn = document.getElementById('spotifyLoopBtn');
    const spotifyNotesToggle = document.getElementById('spotifyNotesToggle');
    const musicNotesLayer = document.getElementById('musicNotesLayer');
    const audioPlayBtns = document.querySelectorAll('#spotifyToggleBtn, .audio-toggle-btn');
    let isSpotifyOpen = false;
    let hasActivatedSpotify = false;
    let notesEnabled = true;
    let loopEnabled = false;
    let shuffleEnabled = false;
    let spotifyController = null;
    let isCdMode = true;
    let isWidgetHovered = false;
    let cdIdleTimer = null;

    // Cursor-Reactive Floating Music Notes Engine (Spawns from Playlist)
    const noteSymbols = ['♪', '♫', '♩', '♬'];
    const noteColors = ['var(--accent-yellow)', 'var(--accent-pink)', 'var(--accent-cyan)'];
    const activeNotes = [];
    let notesRafId = null;
    let lastNoteSpawn = 0;
    const pointerPos = { x: -9999, y: -9999 };

    window.addEventListener('mousemove', (e) => {
        pointerPos.x = e.clientX;
        pointerPos.y = e.clientY;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        const touch = e.touches?.[0];
        if (touch) {
            pointerPos.x = touch.clientX;
            pointerPos.y = touch.clientY;
        }
    }, { passive: true });

    const spawnMusicNote = () => {
        if (!musicNotesLayer || activeNotes.length >= 14) return;
        const el = document.createElement('span');
        el.className = 'floating-music-note';
        el.textContent = noteSymbols[Math.floor(Math.random() * noteSymbols.length)];
        el.style.color = noteColors[Math.floor(Math.random() * noteColors.length)];
        const size = 22 + Math.random() * 14;
        el.style.fontSize = `${size}px`;

        // Spawn directly from the Spotify playlist drawer (if open) or bottom pill
        const originEl = (isSpotifyOpen && spotifyDrawer) ? spotifyDrawer : audioWidget;
        const rect = originEl?.getBoundingClientRect();
        const startX = rect
            ? rect.left + 20 + Math.random() * Math.max(40, rect.width - 40)
            : window.innerWidth - 140;
        const startY = rect
            ? rect.top + 12 + Math.random() * 24
            : window.innerHeight - 60;

        musicNotesLayer.appendChild(el);
        activeNotes.push({
            el,
            x: startX,
            y: startY,
            vx: -(0.35 + Math.random() * 1.15), // Drift gently leftward/outward across screen
            vy: -(0.85 + Math.random() * 0.85),
            swayPhase: Math.random() * Math.PI * 2,
            swaySpeed: 0.025 + Math.random() * 0.02,
            baseOpacity: 0.78 + Math.random() * 0.2,
            rot: (Math.random() - 0.5) * 26
        });
    };

    const clearMusicNotes = () => {
        if (notesRafId) {
            cancelAnimationFrame(notesRafId);
            notesRafId = null;
        }
        while (activeNotes.length) {
            const n = activeNotes.pop();
            n.el.remove();
        }
    };

    const tickMusicNotes = (timestamp) => {
        if (!hasActivatedSpotify || !notesEnabled) {
            clearMusicNotes();
            return;
        }

        if (timestamp - lastNoteSpawn > 600) {
            spawnMusicNote();
            lastNoteSpawn = timestamp;
        }

        const repelRadius = 100;

        for (let i = activeNotes.length - 1; i >= 0; i--) {
            const n = activeNotes[i];
            n.swayPhase += n.swaySpeed;

            // Gentle cursor repulsion when touched/approached
            const dx = n.x - pointerPos.x;
            const dy = n.y - pointerPos.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < repelRadius) {
                const force = (1 - dist / repelRadius) * 3.2;
                n.vx += (dx / dist) * force;
                n.vy += (dy / dist) * force * 0.75;
            }

            // Smooth damping back toward gentle drift
            n.vx = n.vx * 0.96 + (-0.35) * 0.04;
            n.vy = n.vy * 0.96 + (-1.05) * 0.04;

            n.x += n.vx + Math.sin(n.swayPhase) * 0.55;
            n.y += n.vy;

            const fadeTop = Math.min(1, Math.max(0, n.y / 120));
            const opacity = (n.baseOpacity * fadeTop).toFixed(2);
            n.el.style.opacity = opacity;
            n.el.style.transform = `translate3d(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px, 0) rotate(${(n.rot + Math.sin(n.swayPhase) * 10).toFixed(1)}deg)`;

            if (n.y < -40 || n.x < -60 || n.x > window.innerWidth + 60) {
                n.el.remove();
                activeNotes.splice(i, 1);
            }
        }

        notesRafId = requestAnimationFrame(tickMusicNotes);
    };

    const syncNotesLoop = () => {
        if (hasActivatedSpotify && notesEnabled) {
            if (!notesRafId) {
                spawnMusicNote();
                spawnMusicNote();
                lastNoteSpawn = performance.now();
                notesRafId = requestAnimationFrame(tickMusicNotes);
            }
        } else {
            clearMusicNotes();
        }
    };

    const parseSpotifyEmbedUrl = (rawUrl) => {
        const clean = (rawUrl || '').trim();
        if (!clean) return null;
        // Support playlist, album, track, or artist URLs/URIs
        const urlMatch = clean.match(/open\.spotify\.com\/(playlist|album|track|artist)\/([a-zA-Z0-9]+)/);
        const uriMatch = clean.match(/spotify:(playlist|album|track|artist):([a-zA-Z0-9]+)/);
        const match = urlMatch || uriMatch;
        if (!match) return null;
        const [, type, id] = match;
        return {
            embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
            openUrl: `https://open.spotify.com/${type}/${id}`
        };
    };

    const setSpotifyPlaylistUrl = (rawUrl) => {
        if (!audioWidget || !spotifyEmbedBody) return;
        audioWidget.setAttribute('data-spotify-url', rawUrl || '');
        const parsed = parseSpotifyEmbedUrl(rawUrl);

        if (!parsed) {
            if (spotifyExternalLink) spotifyExternalLink.href = 'https://open.spotify.com/';
            spotifyEmbedBody.innerHTML = `
                <div class="spotify-empty-notice">
                    <p>No Spotify playlist connected yet.</p>
                    <p class="spotify-empty-sub">Log in to <strong>Owner Studio → Profile &amp; Text</strong> and paste your Spotify Playlist URL.</p>
                </div>
            `;
            return;
        }

        if (spotifyExternalLink) spotifyExternalLink.href = parsed.openUrl;
        spotifyEmbedBody.innerHTML = `<div id="spotifyEmbedMount"></div>`;
        const mountEl = document.getElementById('spotifyEmbedMount');

        const renderFallbackIframe = () => {
            spotifyEmbedBody.innerHTML = `
                <iframe
                    src="${parsed.embedUrl}"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    title="Micko's Spotify Playlist">
                </iframe>
            `;
        };

        const initSpotifyController = (IFrameAPI) => {
            if (!mountEl || !IFrameAPI?.createController) {
                renderFallbackIframe();
                return;
            }
            const spotifyUri = parsed.openUrl
                .replace('https://open.spotify.com/', 'spotify:')
                .replace('/', ':');
            IFrameAPI.createController(mountEl, { uri: spotifyUri, height: 210 }, (controller) => {
                spotifyController = controller;
                controller.addListener('playback_update', (e) => {
                    const data = e?.data;
                    if (!data) return;
                    if (loopEnabled && data.duration > 0 && data.position >= data.duration - 400 && data.isPaused) {
                        controller.restart();
                    }
                });
            });
        };

        if (window.SpotifyIframeApi) {
            initSpotifyController(window.SpotifyIframeApi);
        } else {
            renderFallbackIframe();
            window.onSpotifyIframeApiReady = (IFrameAPI) => {
                window.SpotifyIframeApi = IFrameAPI;
            };
            if (!document.getElementById('spotifyIframeApiScript')) {
                const s = document.createElement('script');
                s.id = 'spotifyIframeApiScript';
                s.src = 'https://open.spotify.com/embed/iframe-api/v1';
                s.async = true;
                document.body.appendChild(s);
            }
        }
    };

    spotifyLoopBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        loopEnabled = !loopEnabled;
        spotifyLoopBtn.classList.toggle('active', loopEnabled);
        showToast(loopEnabled ? '🔁 Loop Track ON' : '🔁 Loop Track OFF');
    });

    spotifyShuffleBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        shuffleEnabled = !shuffleEnabled;
        spotifyShuffleBtn.classList.toggle('active', shuffleEnabled);
        showToast(shuffleEnabled
            ? '🔀 Spotify embed plays in order — tap ↗ to shuffle in Spotify'
            : '🔀 Shuffle indicator OFF');
    });

    const setCdMode = (active) => {
        isCdMode = active;
        audioWidget?.classList.toggle('is-cd-mode', active);
    };

    const isUserUsingSpotifyDrawer = () => {
        if (isWidgetHovered) return true;
        const activeEl = document.activeElement;
        return Boolean(activeEl && spotifyDrawer?.contains(activeEl));
    };

    const resetCdIdleTimer = () => {
        if (cdIdleTimer) {
            clearTimeout(cdIdleTimer);
            cdIdleTimer = null;
        }
        if (isCdMode || isUserUsingSpotifyDrawer()) return;

        cdIdleTimer = setTimeout(() => {
            if (isUserUsingSpotifyDrawer()) {
                resetCdIdleTimer();
                return;
            }
            if (isSpotifyOpen) {
                isSpotifyOpen = false;
                spotifyDrawer?.classList.add('is-minimized');
            }
            setCdMode(true);
        }, 5000);
    };

    const toggleSpotifyDrawer = (forceState) => {
        if (isCdMode) {
            setCdMode(false);
            resetCdIdleTimer();
            return;
        }
        isSpotifyOpen = typeof forceState === 'boolean' ? forceState : !isSpotifyOpen;
        if (isSpotifyOpen) hasActivatedSpotify = true;
        if (spotifyDrawer) {
            spotifyDrawer.classList.toggle('is-minimized', !isSpotifyOpen);
        }
        audioWidget?.classList.toggle('playing', hasActivatedSpotify);
        syncNotesLoop();
        resetCdIdleTimer();
    };

    audioWidget?.addEventListener('mouseenter', () => {
        isWidgetHovered = true;
        if (cdIdleTimer) {
            clearTimeout(cdIdleTimer);
            cdIdleTimer = null;
        }
    });

    audioWidget?.addEventListener('mouseleave', () => {
        isWidgetHovered = false;
        if (!isCdMode) resetCdIdleTimer();
    });

    // When clicking/tapping anywhere outside the Spotify widget, resume 5s countdown
    document.addEventListener('pointerdown', (e) => {
        if (!audioWidget?.contains(e.target) && !isCdMode) {
            isWidgetHovered = false;
            resetCdIdleTimer();
        }
    }, { passive: true });

    spotifyNotesToggle?.addEventListener('click', (e) => {
        e.stopPropagation();
        notesEnabled = !notesEnabled;
        spotifyNotesToggle.classList.toggle('active', notesEnabled);
        syncNotesLoop();
        showToast(notesEnabled ? '♪ Floating music notes ON' : '♪ Floating music notes OFF');
    });

    setSpotifyPlaylistUrl(audioWidget?.getAttribute('data-spotify-url') || '');

    audioPlayBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSpotifyDrawer();
        });
    });

    audioWidget?.addEventListener('click', (e) => {
        if (e.target.closest('.spotify-drawer')) return;
        toggleSpotifyDrawer();
    });

    spotifyDrawerClose?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSpotifyDrawer(false);
    });

    // ==========================================
    // 6. Project Category Filter
    // ==========================================
    const projectFilterBtns = document.querySelectorAll('.project-filter-btn');
    const projectsGrid = document.querySelector('.projects-grid');

    const refreshProjectCounts = () => {
        const allCards = document.querySelectorAll('.projects-grid .project-card');
        const allBtn = document.querySelector('.project-filter-btn[data-filter="all"]');
        if (allBtn) allBtn.textContent = `All Systems (${allCards.length})`;
    };

    projectFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            projectFilterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filterValue = btn.getAttribute('data-filter');

            document.querySelectorAll('.projects-grid .project-card').forEach(card => {
                const category = card.getAttribute('data-category');
                if (filterValue === 'all' || category === filterValue) {
                    card.style.display = 'flex';
                    setTimeout(() => {
                        card.style.opacity = '1';
                        card.style.transform = 'translateY(0)';
                    }, 50);
                } else {
                    card.style.opacity = '0';
                    card.style.transform = 'translateY(20px)';
                    setTimeout(() => {
                        card.style.display = 'none';
                    }, 300);
                }
            });
        });
    });

    // ==========================================
    // 6B. Project Card Click -> Website or Preview Modal
    // ==========================================
    const projectShowcaseData = {
        pulsodsph: {
            badge: 'SYSTEM #01 // DESKTOP APP',
            title: 'PulsoDSPH — Electronic Health Records Management System',
            subtitle: 'Davao del Sur Provincial Hospital • C# (.NET 8) + MySQL 8.0',
            description:
                'A centralized Electronic Health Records (EHR) desktop system built for Davao del Sur Provincial Hospital. Streamlines patient record management, role-based Administrator and Super Admin access, hospital department tracking, certifications, and real-time database health monitoring.',
            features: [
                'Dual-role login portal (Administrator & Super Admin)',
                'Super Administrator dashboard with live patient, record & department metrics',
                'System Settings monitor for MySQL 8.0.41 connection pool & .NET 8.0.27 runtime',
                'Recent activity audit trail, certifications, analytics & report exports'
            ],
            tech: ['C# (.NET 8.0)', 'Windows Forms', 'MySQL 8.0.41', 'XAMPP'],
            screenshots: [
                {
                    src: 'images/projects/pulsodsph/login.jpg',
                    label: 'Login Portal',
                    caption: 'PulsoDSPH Login Portal — Administrator & Super Admin authentication'
                },
                {
                    src: 'images/projects/pulsodsph/dashboard.jpg',
                    label: 'Admin Dashboard',
                    caption: 'Super Administrator Dashboard — Key metrics, recent activity & hospital departments'
                },
                {
                    src: 'images/projects/pulsodsph/settings.jpg',
                    label: 'System Settings',
                    caption: 'System Settings — Live MySQL database connection, .NET runtime & database statistics'
                }
            ]
        }
    };

    const projectModal = document.getElementById('projectModal');
    const projectModalBadge = document.getElementById('projectModalBadge');
    const projectModalTitle = document.getElementById('projectModalTitle');
    const projectModalBody = document.getElementById('projectModalBody');
    const projectModalClose = document.getElementById('projectModalClose');
    let currentProjectScreenshots = [];
    let currentProjectSlideIndex = 0;

    const escapeHtml = (str) => String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const updateProjectGallerySlide = (index) => {
        if (!currentProjectScreenshots.length) return;
        currentProjectSlideIndex = (index + currentProjectScreenshots.length) % currentProjectScreenshots.length;
        const slide = currentProjectScreenshots[currentProjectSlideIndex];

        const mainImg = projectModalBody?.querySelector('.project-gallery-main-img');
        const captionText = projectModalBody?.querySelector('.project-gallery-caption-text');
        const counterText = projectModalBody?.querySelector('.project-gallery-counter');
        const thumbBtns = projectModalBody?.querySelectorAll('.project-thumb-btn');

        if (mainImg) {
            mainImg.src = slide.src;
            mainImg.alt = slide.caption;
        }
        if (captionText) captionText.textContent = slide.caption;
        if (counterText) counterText.textContent = `${currentProjectSlideIndex + 1} / ${currentProjectScreenshots.length}`;
        thumbBtns?.forEach((btn, idx) => {
            btn.classList.toggle('active', idx === currentProjectSlideIndex);
        });
    };

    const openProjectModal = (card) => {
        if (!projectModal || !projectModalBody) return;
        const projectId = card.getAttribute('data-project-id');
        const cardTitle = card.querySelector('.project-title')?.textContent?.trim() || 'System Project';
        const cardBadge = card.querySelector('.proj-badge-top')?.textContent?.trim() || 'SYSTEM';
        const data = projectShowcaseData[projectId];

        if (!data) {
            currentProjectScreenshots = [];
            if (projectModalBadge) projectModalBadge.textContent = cardBadge;
            if (projectModalTitle) projectModalTitle.textContent = cardTitle;
            projectModalBody.innerHTML = `
                <div class="project-empty-state">
                    <div class="project-empty-icon">📂</div>
                    <h4 class="project-empty-title">No Additional Info Yet</h4>
                    <p class="project-empty-text">
                        Screenshots, live preview links, and detailed documentation for <strong>${escapeHtml(cardTitle)}</strong> have not been added yet. Check back soon!
                    </p>
                </div>
            `;
        } else {
            currentProjectScreenshots = data.screenshots || [];
            currentProjectSlideIndex = 0;
            if (projectModalBadge) projectModalBadge.textContent = data.badge;
            if (projectModalTitle) projectModalTitle.textContent = data.title;

            const galleryHtml = currentProjectScreenshots.length ? `
                <div class="project-gallery-stage">
                    <div class="project-gallery-img-wrap">
                        <img src="${escapeHtml(currentProjectScreenshots[0].src)}" alt="${escapeHtml(currentProjectScreenshots[0].caption)}" class="project-gallery-main-img">
                    </div>
                    ${currentProjectScreenshots.length > 1 ? `
                        <button type="button" class="project-gallery-nav project-gallery-prev" aria-label="Previous screenshot">‹</button>
                        <button type="button" class="project-gallery-nav project-gallery-next" aria-label="Next screenshot">›</button>
                    ` : ''}
                    <div class="project-gallery-caption-bar">
                        <span class="project-gallery-caption-text">${escapeHtml(currentProjectScreenshots[0].caption)}</span>
                        <span class="project-gallery-counter">1 / ${currentProjectScreenshots.length}</span>
                    </div>
                </div>
                ${currentProjectScreenshots.length > 1 ? `
                    <div class="project-gallery-thumbs">
                        ${currentProjectScreenshots.map((shot, idx) => `
                            <button type="button" class="project-thumb-btn ${idx === 0 ? 'active' : ''}" data-slide-index="${idx}">
                                <img src="${escapeHtml(shot.src)}" alt="${escapeHtml(shot.label)}">
                                <span class="project-thumb-label">${escapeHtml(shot.label)}</span>
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
            ` : '';

            projectModalBody.innerHTML = `
                <div class="project-modal-split">
                    <div class="project-modal-media">
                        ${galleryHtml}
                    </div>
                    <div class="project-modal-info">
                        <span class="project-modal-subtitle">${escapeHtml(data.subtitle)}</span>
                        <p class="project-modal-desc">${escapeHtml(data.description)}</p>
                        ${data.features?.length ? `
                            <ul class="project-modal-features">
                                ${data.features.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                            </ul>
                        ` : ''}
                        ${data.tech?.length ? `
                            <div class="project-tech-stack">
                                ${data.tech.map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            projectModalBody.querySelector('.project-gallery-prev')?.addEventListener('click', () => {
                updateProjectGallerySlide(currentProjectSlideIndex - 1);
            });
            projectModalBody.querySelector('.project-gallery-next')?.addEventListener('click', () => {
                updateProjectGallerySlide(currentProjectSlideIndex + 1);
            });
            projectModalBody.querySelectorAll('.project-thumb-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const idx = Number(btn.getAttribute('data-slide-index'));
                    updateProjectGallerySlide(idx);
                });
            });
        }

        projectModal.classList.add('active');
        projectModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    };

    const closeProjectModal = () => {
        if (!projectModal) return;
        projectModal.classList.remove('active');
        projectModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    };

    const handleProjectCardActivate = (card) => {
        const category = card.getAttribute('data-category');
        const projectId = card.getAttribute('data-project-id');
        const data = projectShowcaseData[projectId];
        const liveUrl = (data?.url || card.getAttribute('data-url') || '').trim();

        if (category === 'web' && liveUrl) {
            window.open(liveUrl, '_blank', 'noopener,noreferrer');
            return;
        }
        openProjectModal(card);
    };

    projectsGrid?.addEventListener('click', (e) => {
        const card = e.target.closest('.project-card');
        if (card) handleProjectCardActivate(card);
    });
    projectsGrid?.addEventListener('keydown', (e) => {
        const card = e.target.closest('.project-card');
        if (card && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleProjectCardActivate(card);
        }
    });

    projectModalClose?.addEventListener('click', closeProjectModal);
    projectModal?.addEventListener('click', (e) => {
        if (e.target === projectModal) closeProjectModal();
    });
    window.addEventListener('keydown', (e) => {
        if (!projectModal?.classList.contains('active')) return;
        if (e.key === 'Escape') closeProjectModal();
        if (e.key === 'ArrowRight' && currentProjectScreenshots.length > 1) {
            updateProjectGallerySlide(currentProjectSlideIndex + 1);
        }
        if (e.key === 'ArrowLeft' && currentProjectScreenshots.length > 1) {
            updateProjectGallerySlide(currentProjectSlideIndex - 1);
        }
    });

    // ==========================================
    // 7. Lanyard ID Badge Profile Interactions
    // ==========================================
    const creativeIdCard = document.getElementById('creativeIdCard');
    const idPhotoImg = document.getElementById('idPhotoImg');
    const idAngleBtn = document.getElementById('idAngleBtn');
    const idAngleCurrent = document.getElementById('idAngleCurrent');
    const idNudgeBtn = document.getElementById('idNudgeBtn');

    // Angle switcher (supports dynamic ID photos from Owner Studio)
    const idAngleTotal = document.getElementById('idAngleTotal');
    let anglePhotos = ['images/me/1.jpg', 'images/me/2.jpg'];
    let currentAngle = 1;

    const setIdPhotos = (photos) => {
        if (!Array.isArray(photos) || !photos.length) return;
        anglePhotos = [...photos];
        currentAngle = 1;
        if (idPhotoImg) idPhotoImg.src = anglePhotos[0];
        if (idAngleCurrent) idAngleCurrent.textContent = '1';
        if (idAngleTotal) idAngleTotal.textContent = String(anglePhotos.length);
    };

    if (idAngleBtn && idPhotoImg) {
        idAngleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!anglePhotos.length) return;
            currentAngle = (currentAngle % anglePhotos.length) + 1;
            idPhotoImg.style.opacity = '0';
            setTimeout(() => {
                idPhotoImg.src = anglePhotos[currentAngle - 1];
                idPhotoImg.style.opacity = '1';
                if (idAngleCurrent) idAngleCurrent.textContent = String(currentAngle);
                if (idAngleTotal) idAngleTotal.textContent = String(anglePhotos.length);
            }, 180);
            showToast(`📷 Portrait Angle ${currentAngle}/${anglePhotos.length} Active`);
        });
    }

    // Pendulum Nudge Physics
    const triggerBadgeNudge = () => {
        if (!creativeIdCard) return;
        creativeIdCard.classList.remove('is-nudged');
        void creativeIdCard.offsetWidth; // force DOM reflow
        creativeIdCard.classList.add('is-nudged');
        showToast('👋 ID Badge Nudged!');
    };

    if (idNudgeBtn) {
        idNudgeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            triggerBadgeNudge();
        });
    }

    if (creativeIdCard) {
        creativeIdCard.addEventListener('click', (e) => {
            if (!e.target.closest('#idAngleBtn')) {
                triggerBadgeNudge();
            }
        });

        // 3D Parallax Hover Tilt
        creativeIdCard.addEventListener('mousemove', (e) => {
            if (creativeIdCard.classList.contains('is-nudged')) return;
            const rect = creativeIdCard.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            const rotateX = (-y / rect.height) * 14;
            const rotateY = (x / rect.width) * 14;
            creativeIdCard.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });

        creativeIdCard.addEventListener('mouseleave', () => {
            if (!creativeIdCard.classList.contains('is-nudged')) {
                creativeIdCard.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)';
            }
        });
    }

    // ==========================================
    // 8. Catalog Exhibition & Center Focus Stage Engine
    // ==========================================
    const stageTrack = document.getElementById('stageTrack');
    const getAllStageCards = () => Array.from(document.querySelectorAll('#stageTrack .stage-card'));
    const stageFrameBox = document.getElementById('stageFrameBox');
    const catalogIndexGrid = document.getElementById('catalogIndexGrid');
    const catalogHeadingTitle = document.getElementById('catalogHeadingTitle');
    const catalogCountBadge = document.getElementById('catalogCountBadge');
    const stageCounter = document.getElementById('stageCounter');
    const stagePrevBtn = document.getElementById('stagePrevBtn');
    const stageNextBtn = document.getElementById('stageNextBtn');
    const stageFlowToggle = document.getElementById('stageFlowToggle');
    const stageViewport = document.getElementById('stageViewport');
    const exhibitViewBtns = document.querySelectorAll('.exhibit-view-btn');
    const catalogCatBtns = document.querySelectorAll('.catalog-cat-btn');

    // Dynamic Laser Motion Flow Controls
    const stageMotionProgressBar = document.getElementById('stageMotionProgressBar');
    const stageMotionStatusPill = document.getElementById('stageMotionStatusPill');
    const stageMotionStatusText = document.getElementById('stageMotionStatusText');
    const stageMotionBtnIcon = document.getElementById('stageMotionBtnIcon');
    const stageMotionBtnText = document.getElementById('stageMotionBtnText');
    const stageSpeedBtns = document.querySelectorAll('.stage-speed-btn');
    const stageReticleOverlay = document.querySelector('.stage-reticle-overlay');

    let currentCategory = 'digital-art';
    let currentSlideIndex = 2; // Default to #03 ($tyl3.webp) matching Picture 2!
    let isAutoPlaying = true;
    let isHoverPaused = false;
    let motionDuration = 4000;
    let motionElapsed = 0;
    let lastTimestamp = null;
    let motionRafId = null;
    let isStageDragging = false;

    // Filter cards by category
    const getCategoryCards = () => {
        return getAllStageCards().filter(card => card.getAttribute('data-category') === currentCategory);
    };

    const padZero = (num) => (num < 10 ? `0${num}` : `${num}`);

    // Update 3D Positions of all cards in the active category
    const renderStage = () => {
        const categoryCards = getCategoryCards();
        if (!categoryCards.length) return;

        // Ensure index is within bounds
        if (currentSlideIndex >= categoryCards.length) currentSlideIndex = 0;
        if (currentSlideIndex < 0) currentSlideIndex = categoryCards.length - 1;

        // Determine spacing based on viewport width
        const isMobile = window.innerWidth <= 768;
        const xStep = isMobile ? 220 : 320;
        const farStep = isMobile ? 390 : 580;

        categoryCards.forEach((card, idx) => {
            card.classList.add('is-in-category');
            card.classList.remove('active-focused');

            const offset = idx - currentSlideIndex;

            if (offset === 0) {
                // Sharp Focused Center Card
                card.classList.add('active-focused');
                card.style.transform = 'translateX(0px) translateZ(80px) scale(1.05)';
                card.style.filter = 'none';
                card.style.opacity = '1';
                card.style.zIndex = '12';
                card.style.pointerEvents = 'auto';
            } else if (offset === -1) {
                // Immediate Left
                card.style.transform = `translateX(-${xStep}px) translateZ(-30px) scale(0.86) rotateY(12deg)`;
                card.style.filter = 'blur(4.5px) brightness(0.42)';
                card.style.opacity = '0.65';
                card.style.zIndex = '6';
                card.style.pointerEvents = 'auto';
            } else if (offset === 1) {
                // Immediate Right
                card.style.transform = `translateX(${xStep}px) translateZ(-30px) scale(0.86) rotateY(-12deg)`;
                card.style.filter = 'blur(4.5px) brightness(0.42)';
                card.style.opacity = '0.65';
                card.style.zIndex = '6';
                card.style.pointerEvents = 'auto';
            } else if (offset === -2) {
                // Far Left
                card.style.transform = `translateX(-${farStep}px) translateZ(-90px) scale(0.72) rotateY(20deg)`;
                card.style.filter = 'blur(8px) brightness(0.25)';
                card.style.opacity = isMobile ? '0' : '0.3';
                card.style.zIndex = '3';
                card.style.pointerEvents = isMobile ? 'none' : 'auto';
            } else if (offset === 2) {
                // Far Right
                card.style.transform = `translateX(${farStep}px) translateZ(-90px) scale(0.72) rotateY(-20deg)`;
                card.style.filter = 'blur(8px) brightness(0.25)';
                card.style.opacity = isMobile ? '0' : '0.3';
                card.style.zIndex = '3';
                card.style.pointerEvents = isMobile ? 'none' : 'auto';
            } else {
                // Hidden beyond view
                const dir = offset < 0 ? -800 : 800;
                card.style.transform = `translateX(${dir}px) scale(0.5)`;
                card.style.filter = 'blur(10px)';
                card.style.opacity = '0';
                card.style.zIndex = '1';
                card.style.pointerEvents = 'none';
            }
        });

        // Hide cards not in active category
        getAllStageCards().forEach(card => {
            if (card.getAttribute('data-category') !== currentCategory) {
                card.classList.remove('is-in-category', 'active-focused');
                card.style.opacity = '0';
                card.style.pointerEvents = 'none';
            }
        });

        // Update counter e.g. "03 / 17"
        if (stageCounter) {
            stageCounter.textContent = `${padZero(currentSlideIndex + 1)} / ${padZero(categoryCards.length)}`;
        }
    };

    const triggerReticleScanner = () => {
        if (stageReticleOverlay) {
            stageReticleOverlay.classList.remove('scanner-active');
            void stageReticleOverlay.offsetWidth;
            stageReticleOverlay.classList.add('scanner-active');
        }
    };

    const nextStageSlide = () => {
        const categoryCards = getCategoryCards();
        currentSlideIndex = (currentSlideIndex + 1) % categoryCards.length;
        renderStage();
        triggerReticleScanner();
        motionElapsed = 0;
        if (stageMotionProgressBar) stageMotionProgressBar.style.width = '0%';
    };

    const prevStageSlide = () => {
        const categoryCards = getCategoryCards();
        currentSlideIndex = (currentSlideIndex - 1 + categoryCards.length) % categoryCards.length;
        renderStage();
        triggerReticleScanner();
        motionElapsed = 0;
        if (stageMotionProgressBar) stageMotionProgressBar.style.width = '0%';
    };

    if (stageNextBtn) stageNextBtn.addEventListener('click', nextStageSlide);
    if (stagePrevBtn) stagePrevBtn.addEventListener('click', prevStageSlide);

    // Clicking any card on stage (delegated so dynamically added cards work)
    stageTrack?.addEventListener('click', (e) => {
        if (isStageDragging) return;
        const card = e.target.closest('.stage-card');
        if (!card || card.getAttribute('data-category') !== currentCategory) return;

        const categoryCards = getCategoryCards();
        const cardIdx = categoryCards.indexOf(card);

        if (e.target.closest('.card-zoom-btn')) {
            openLightboxByCard(card);
            return;
        }

        if (cardIdx !== currentSlideIndex) {
            currentSlideIndex = cardIdx;
            renderStage();
            triggerReticleScanner();
            motionElapsed = 0;
            if (stageMotionProgressBar) stageMotionProgressBar.style.width = '0%';
        } else {
            openLightboxByCard(card);
        }
    });

    // Smooth Kinetic Auto-Glide Progress Loop using requestAnimationFrame
    const motionTick = (timestamp) => {
        if (!lastTimestamp) lastTimestamp = timestamp;
        const delta = timestamp - lastTimestamp;
        lastTimestamp = timestamp;

        if (isAutoPlaying && !isHoverPaused) {
            motionElapsed += delta;
            const progress = Math.min((motionElapsed / motionDuration) * 100, 100);
            if (stageMotionProgressBar) {
                stageMotionProgressBar.style.width = `${progress}%`;
                stageMotionProgressBar.classList.remove('is-paused');
            }

            if (motionElapsed >= motionDuration) {
                nextStageSlide();
            }
        }

        motionRafId = requestAnimationFrame(motionTick);
    };

    // Explicit Pause and Resume Controller Functions
    const pauseMotion = (isManual = true) => {
        isAutoPlaying = false;
        if (stageMotionProgressBar) stageMotionProgressBar.classList.add('is-paused');
        if (stageFlowToggle) {
            stageFlowToggle.classList.remove('btn-motion-active');
            stageFlowToggle.classList.add('btn-motion-paused');
            stageFlowToggle.setAttribute('title', 'Resume Kinetic Auto-Glide [Space]');
            if (stageMotionBtnIcon) stageMotionBtnIcon.textContent = '▶';
            if (stageMotionBtnText) stageMotionBtnText.textContent = 'RESUME MOTION';
        }
        if (stageMotionStatusPill) {
            stageMotionStatusPill.classList.add('is-paused');
            if (stageMotionStatusText) stageMotionStatusText.textContent = 'MOTION PAUSED';
        }
        if (isManual) showToast('⏸ Auto-Motion Paused');
    };

    const resumeMotion = (isManual = true) => {
        isAutoPlaying = true;
        isHoverPaused = false;
        lastTimestamp = performance.now();
        if (stageMotionProgressBar) stageMotionProgressBar.classList.remove('is-paused');
        if (stageFlowToggle) {
            stageFlowToggle.classList.remove('btn-motion-paused');
            stageFlowToggle.classList.add('btn-motion-active');
            stageFlowToggle.setAttribute('title', 'Pause Kinetic Auto-Glide [Space]');
            if (stageMotionBtnIcon) stageMotionBtnIcon.textContent = '❚❚';
            if (stageMotionBtnText) stageMotionBtnText.textContent = 'PAUSE MOTION';
        }
        if (stageMotionStatusPill) {
            stageMotionStatusPill.classList.remove('is-paused');
            if (stageMotionStatusText) stageMotionStatusText.textContent = 'AUTO-FLOWING';
        }
        if (isManual) showToast('▶ Auto-Motion Resumed');
    };

    if (stageFlowToggle) {
        stageFlowToggle.addEventListener('click', () => {
            if (isAutoPlaying) {
                pauseMotion(true);
            } else {
                resumeMotion(true);
            }
        });
    }

    // Speed Selector Buttons
    stageSpeedBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            stageSpeedBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const newSpeed = parseInt(btn.getAttribute('data-speed'), 10);
            if (!isNaN(newSpeed)) {
                motionDuration = newSpeed;
                motionElapsed = 0;
                if (stageMotionProgressBar) stageMotionProgressBar.style.width = '0%';
                lastTimestamp = performance.now();
                showToast(`⚡ Motion Glide Speed: ${(newSpeed / 1000).toFixed(1)}s`);
            }
        });
    });

    // Start Kinetic Timeline RAF Loop
    motionRafId = requestAnimationFrame(motionTick);

    // Pause autoplay when hovering stage, resume when leaving
    if (stageViewport) {
        stageViewport.addEventListener('mouseenter', () => {
            if (isAutoPlaying) {
                isHoverPaused = true;
                if (stageMotionProgressBar) stageMotionProgressBar.classList.add('is-paused');
                if (stageMotionStatusText) stageMotionStatusText.textContent = 'HOVER PAUSED';
            }
        });
        stageViewport.addEventListener('mouseleave', () => {
            if (isAutoPlaying) {
                isHoverPaused = false;
                lastTimestamp = performance.now();
                if (stageMotionProgressBar) stageMotionProgressBar.classList.remove('is-paused');
                if (stageMotionStatusText) stageMotionStatusText.textContent = 'AUTO-FLOWING';
            }
        });
    }

    // Global keyboard shortcut: Spacebar toggles motion pause/resume when portfolio stage is visible
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
            const rect = stageViewport ? stageViewport.getBoundingClientRect() : null;
            if (rect && rect.top < window.innerHeight && rect.bottom > 0) {
                e.preventDefault();
                if (isAutoPlaying) {
                    pauseMotion(true);
                } else {
                    resumeMotion(true);
                }
            }
        }
    });

    // Touch & Mouse Drag on Stage
    if (stageViewport) {
        let dragStartX = 0;
        let dragDist = 0;
        let isPointerDown = false;

        const onPointerStart = (clientX) => {
            isPointerDown = true;
            dragStartX = clientX;
            dragDist = 0;
            isStageDragging = false;
            stageViewport.classList.add('grabbing');
        };

        const onPointerMove = (clientX) => {
            if (!isPointerDown) return;
            dragDist = clientX - dragStartX;
            if (Math.abs(dragDist) > 10) {
                isStageDragging = true;
            }
        };

        const onPointerEnd = () => {
            if (!isPointerDown) return;
            isPointerDown = false;
            stageViewport.classList.remove('grabbing');
            if (dragDist < -50) {
                nextStageSlide();
            } else if (dragDist > 50) {
                prevStageSlide();
            }
            setTimeout(() => {
                isStageDragging = false;
            }, 60);
        };

        stageViewport.addEventListener('mousedown', (e) => onPointerStart(e.pageX));
        window.addEventListener('mousemove', (e) => onPointerMove(e.pageX));
        window.addEventListener('mouseup', onPointerEnd);

        stageViewport.addEventListener('touchstart', (e) => onPointerStart(e.touches[0].clientX), { passive: true });
        stageViewport.addEventListener('touchmove', (e) => onPointerMove(e.touches[0].clientX), { passive: true });
        stageViewport.addEventListener('touchend', onPointerEnd);
    }

    // Category Tabs Switching (Digital Art vs Graphic Design)
    catalogCatBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            catalogCatBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            currentCategory = btn.getAttribute('data-category');

            if (currentCategory === 'digital-art') {
                if (catalogHeadingTitle) catalogHeadingTitle.textContent = 'DIGITAL ART & ILLUSTRATION';
                if (catalogCountBadge) catalogCountBadge.textContent = '17';
                currentSlideIndex = 2; // Default to $tyl3.webp (#03)
            } else {
                if (catalogHeadingTitle) catalogHeadingTitle.textContent = 'GRAPHIC DESIGN & PUBMATS';
                if (catalogCountBadge) catalogCountBadge.textContent = '16';
                currentSlideIndex = 0;
            }

            renderStage();
            populateAllIndexGrid();
        });
    });

    // View Mode Switcher (Moving Cinema vs All Index)
    const populateAllIndexGrid = () => {
        if (!catalogIndexGrid) return;
        catalogIndexGrid.innerHTML = '';
        const categoryCards = getCategoryCards();

        categoryCards.forEach((card, idx) => {
            const img = card.getAttribute('data-img');
            const title = card.getAttribute('data-title');
            const tag = card.getAttribute('data-tag');
            const num = padZero(idx + 1);

            const gridCard = document.createElement('div');
            gridCard.className = 'index-grid-card';
            gridCard.innerHTML = `
                <div class="index-card-media">
                    <div class="card-badge-num">#${num}</div>
                    <button type="button" class="card-zoom-btn" title="Zoom Full">
                        <span>⤢</span> ZOOM FULL
                    </button>
                    <img src="${img}" alt="${title}" class="index-card-img" loading="lazy">
                </div>
                <div class="index-card-info">
                    <h3 class="index-card-title">${title}</h3>
                    <div class="index-card-tag">${tag}</div>
                </div>
            `;

            gridCard.addEventListener('click', (e) => {
                if (e.target.closest('.card-zoom-btn')) {
                    openLightboxByCard(card);
                    return;
                }
                // Switch back to cinema and focus this card
                currentSlideIndex = idx;
                exhibitViewBtns.forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-view') === 'cinema');
                });
                if (stageFrameBox) stageFrameBox.style.display = 'block';
                catalogIndexGrid.style.display = 'none';
                renderStage();
            });

            catalogIndexGrid.appendChild(gridCard);
        });
    };

    exhibitViewBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            exhibitViewBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const view = btn.getAttribute('data-view');

            if (view === 'index') {
                if (stageFrameBox) stageFrameBox.style.display = 'none';
                if (catalogIndexGrid) {
                    catalogIndexGrid.style.display = 'grid';
                    populateAllIndexGrid();
                }
            } else {
                if (stageFrameBox) stageFrameBox.style.display = 'block';
                if (catalogIndexGrid) catalogIndexGrid.style.display = 'none';
                renderStage();
            }
        });
    });

    // Window resize handler for stage
    window.addEventListener('resize', () => {
        renderStage();
    });

    // Lightbox Modal
    const lightbox = document.querySelector('.lightbox-modal');
    const lightboxImg = document.querySelector('.lightbox-img');
    const lightboxTitle = document.querySelector('.lightbox-title');
    const lightboxDesc = document.querySelector('.lightbox-desc');
    const lightboxTools = document.querySelector('.lightbox-tools');
    const lightboxClose = document.querySelector('.lightbox-close');
    let currentLightboxCard = null;

    const openLightboxByCard = (card) => {
        if (!card) return;
        currentLightboxCard = card;
        const src = card.getAttribute('data-img');
        const title = card.getAttribute('data-title');
        const desc = card.getAttribute('data-desc');
        const tools = card.getAttribute('data-tools');

        if (lightboxImg) lightboxImg.src = src;
        if (lightboxTitle) lightboxTitle.textContent = title;
        if (lightboxDesc) lightboxDesc.textContent = desc;
        if (lightboxTools) lightboxTools.textContent = `Tools: ${tools}`;

        lightbox?.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    const closeLightbox = () => {
        lightbox?.classList.remove('active');
        document.body.style.overflow = '';
    };

    if (lightboxClose) {
        lightboxClose.addEventListener('click', closeLightbox);
    }
    if (lightbox) {
        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox) closeLightbox();
        });
    }

    // Lightbox keyboard navigation
    window.addEventListener('keydown', (e) => {
        if (!lightbox?.classList.contains('active')) return;
        if (e.key === 'Escape') closeLightbox();

        const categoryCards = getCategoryCards();
        if (!categoryCards.length || !currentLightboxCard) return;

        let currentIdx = categoryCards.indexOf(currentLightboxCard);
        if (currentIdx === -1) currentIdx = 0;

        if (e.key === 'ArrowRight') {
            const nextIdx = (currentIdx + 1) % categoryCards.length;
            openLightboxByCard(categoryCards[nextIdx]);
        }
        if (e.key === 'ArrowLeft') {
            const prevIdx = (currentIdx - 1 + categoryCards.length) % categoryCards.length;
            openLightboxByCard(categoryCards[prevIdx]);
        }
    });

    // Initialize Stage
    const refreshGallery = () => {
        const allCards = getAllStageCards();
        const daCount = allCards.filter(c => c.getAttribute('data-category') === 'digital-art').length;
        const gdCount = allCards.filter(c => c.getAttribute('data-category') === 'graphic-design').length;

        const daBtn = document.querySelector('.catalog-cat-btn[data-category="digital-art"]');
        const gdBtn = document.querySelector('.catalog-cat-btn[data-category="graphic-design"]');
        if (daBtn) daBtn.innerHTML = `🎨 Digital Art (${daCount})`;
        if (gdBtn) gdBtn.innerHTML = `📐 Graphic Design (${gdCount})`;

        const activeCount = currentCategory === 'digital-art' ? daCount : gdCount;
        if (catalogCountBadge) catalogCountBadge.textContent = activeCount;

        renderStage();
        populateAllIndexGrid();
    };

    window.PortfolioCMS = {
        showToast,
        refreshGallery,
        refreshProjectCounts,
        projectShowcaseData,
        setSpotifyPlaylistUrl,
        setIdPhotos
    };

    refreshGallery();

    // ==========================================
    // 8. Schedule Day Filter Tabs
    // ==========================================
    const scheduleTabs = document.querySelectorAll('.schedule-tab-btn');
    const scheduleCards = document.querySelectorAll('.schedule-day-card');

    scheduleTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            scheduleTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const day = tab.getAttribute('data-day');

            scheduleCards.forEach(card => {
                const cardDay = card.getAttribute('data-day');
                if (day === 'all' || cardDay === day) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });

    // ==========================================
    // 9. Interactive Resume Modal
    // ==========================================
    const resumeModal = document.querySelector('.resume-modal');
    const resumeOpenBtns = document.querySelectorAll('.open-resume-btn');
    const resumeCloseBtn = document.querySelector('.resume-modal-close');
    const printResumeBtn = document.querySelector('.print-resume-btn');

    const openResume = () => {
        resumeModal?.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    const closeResume = () => {
        resumeModal?.classList.remove('active');
        document.body.style.overflow = '';
    };

    resumeOpenBtns.forEach(btn => btn.addEventListener('click', openResume));
    if (resumeCloseBtn) resumeCloseBtn.addEventListener('click', closeResume);
    if (resumeModal) {
        resumeModal.addEventListener('click', (e) => {
            if (e.target === resumeModal) closeResume();
        });
    }
    if (printResumeBtn) {
        printResumeBtn.addEventListener('click', () => {
            window.print();
        });
    }

    // ==========================================
    // ==========================================
    // ==========================================
    // 10. Video & Multimedia 3D Cinema Exhibition Engine
    // ==========================================
    const videoStageTrack = document.getElementById('videoStageTrack');
    const videoCounter = document.getElementById('videoCounter');
    const videoPrevBtn = document.getElementById('videoPrevBtn');
    const videoNextBtn = document.getElementById('videoNextBtn');
    const videoFlowStatus = document.getElementById('videoFlowStatus');
    const videoViewBtns = document.querySelectorAll('.video-view-btn');
    const videoStageFrameBox = document.getElementById('videoStageFrameBox');
    const videoIndexGrid = document.getElementById('videoIndexGrid');
    const videoReticleOverlay = document.querySelector('.video-reticle-overlay');

    const getVideoCards = () => Array.from(document.querySelectorAll('#videoStageTrack .video-stage-card'));
    const getVideoElements = () => Array.from(document.querySelectorAll('#videoStageTrack video'));
    const getVideoCatBtns = () => Array.from(document.querySelectorAll('.video-cat-btn'));

    let currentVideoIndex = 0;

    const triggerVideoReticleScanner = () => {
        if (videoReticleOverlay) {
            videoReticleOverlay.classList.remove('scanner-active');
            void videoReticleOverlay.offsetWidth;
            videoReticleOverlay.classList.add('scanner-active');
        }
    };

    const renderVideoStage = (userInitiated = true, shouldPlay = false) => {
        const videoCards = getVideoCards();
        const videoElements = getVideoElements();
        if (!videoCards.length) return;
        if (currentVideoIndex >= videoCards.length) currentVideoIndex = 0;
        if (currentVideoIndex < 0) currentVideoIndex = videoCards.length - 1;

        const activeCard = videoCards[currentVideoIndex];
        const activeTitle = activeCard?.querySelector('.stage-card-title')?.textContent?.trim() || `Reel ${currentVideoIndex + 1}`;

        // Pause all video elements so audio doesn't conflict
        videoElements.forEach(v => {
            if (v && !v.paused) v.pause();
        });

        // 3D positioning for video cards
        videoCards.forEach((card, idx) => {
            card.classList.remove('active-focused', 'preview-card', 'preview-left');
            if (idx === currentVideoIndex) {
                card.classList.add('active-focused');
            } else if (idx > currentVideoIndex) {
                card.classList.add('preview-card');
            } else {
                card.classList.add('preview-card', 'preview-left');
            }
        });

        // Update counter & status text
        const totalPad = videoCards.length < 10 ? `0${videoCards.length}` : `${videoCards.length}`;
        const curPad = currentVideoIndex + 1 < 10 ? `0${currentVideoIndex + 1}` : `${currentVideoIndex + 1}`;
        if (videoCounter) {
            videoCounter.textContent = `REEL ${curPad} / ${totalPad}`;
        }
        if (videoFlowStatus) {
            videoFlowStatus.textContent = `Reel ${curPad} Active`;
        }

        // Update Category/Playlist tabs
        getVideoCatBtns().forEach(btn => {
            const idx = parseInt(btn.getAttribute('data-video-index'), 10);
            btn.classList.toggle('active', idx === currentVideoIndex);
        });

        triggerVideoReticleScanner();

        // Autoplay if initiated by user click
        if (shouldPlay) {
            const activeVid = videoElements[currentVideoIndex];
            if (activeVid) {
                activeVid.play().catch(() => {});
            }
        }

        if (userInitiated) {
            showToast(`🎬 Cinema Stage: ${activeTitle}`);
        }
    };

    // Prev / Next Controls
    if (videoNextBtn) {
        videoNextBtn.addEventListener('click', () => {
            const len = getVideoCards().length;
            if (!len) return;
            currentVideoIndex = (currentVideoIndex + 1) % len;
            renderVideoStage(true, false);
        });
    }

    if (videoPrevBtn) {
        videoPrevBtn.addEventListener('click', () => {
            const len = getVideoCards().length;
            if (!len) return;
            currentVideoIndex = (currentVideoIndex - 1 + len) % len;
            renderVideoStage(true, false);
        });
    }

    // Delegated Category button click
    document.addEventListener('click', (e) => {
        const catBtn = e.target.closest('.video-cat-btn');
        if (catBtn) {
            const idx = parseInt(catBtn.getAttribute('data-video-index'), 10);
            if (!isNaN(idx) && idx !== currentVideoIndex) {
                currentVideoIndex = idx;
                renderVideoStage(true, false);
            }
        }
    });

    // Delegated clicking preview card directly on 3D stage swaps video
    videoStageTrack?.addEventListener('click', (e) => {
        const card = e.target.closest('.video-stage-card');
        if (!card) return;
        const videoCards = getVideoCards();
        const idx = videoCards.indexOf(card);
        if (idx === -1) return;
        if (e.target.closest('video') && card.classList.contains('active-focused')) return;
        if (idx !== currentVideoIndex) {
            currentVideoIndex = idx;
            renderVideoStage(true, true);
        }
    });

    // View Mode Switcher (Cinema Stage vs Video Archive)
    videoViewBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            videoViewBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const view = btn.getAttribute('data-view');

            if (view === 'cinema') {
                if (videoStageFrameBox) videoStageFrameBox.style.display = 'block';
                if (videoIndexGrid) videoIndexGrid.style.display = 'none';
            } else {
                if (videoStageFrameBox) videoStageFrameBox.style.display = 'none';
                if (videoIndexGrid) videoIndexGrid.style.display = 'grid';
                // Pause all videos when leaving cinema stage
                getVideoElements().forEach(v => {
                    if (v && !v.paused) v.pause();
                });
            }
        });
    });

    // Grid item "Play on Cinema Stage" buttons (delegated)
    videoIndexGrid?.addEventListener('click', (e) => {
        const btn = e.target.closest('.switch-grid-video-btn');
        if (!btn) return;
        const idx = parseInt(btn.getAttribute('data-video-index'), 10);
        if (!isNaN(idx)) {
            currentVideoIndex = idx;
            videoViewBtns.forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-view') === 'cinema');
            });
            if (videoStageFrameBox) videoStageFrameBox.style.display = 'block';
            if (videoIndexGrid) videoIndexGrid.style.display = 'none';
            renderVideoStage(true, true);
            const section = document.getElementById('multimedia');
            if (section) section.scrollIntoView({ behavior: 'smooth' });
        }
    });

    if (window.PortfolioCMS) {
        window.PortfolioCMS.refreshVideos = () => renderVideoStage(false, false);
    }

    // Initialize Video Stage layout
    renderVideoStage(false, false);

    // ==========================================
    // 11. Contact Form & Clipboard Copy
    // ==========================================
    const copyEmailBtn = document.querySelector('.copy-email-btn');
    if (copyEmailBtn) {
        copyEmailBtn.addEventListener('click', () => {
            const email = 'mickojamesamolo@gmail.com';
            navigator.clipboard.writeText(email).then(() => {
                showToast('📋 Email copied to clipboard!');
                copyEmailBtn.textContent = '✓ Copied!';
                setTimeout(() => {
                    copyEmailBtn.textContent = '📋 Copy Email';
                }, 2500);
            }).catch(() => {
                showToast('Email: mickojamesamolo@gmail.com');
            });
        });
    }

    const contactForm = document.querySelector('.contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = contactForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;

            submitBtn.disabled = true;
            submitBtn.innerHTML = '⏳ Sending Message...';

            const formData = new FormData(contactForm);

            try {
                const response = await fetch(contactForm.action, {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'Accept': 'application/json'
                    }
                });

                if (response.ok) {
                    submitBtn.innerHTML = '✓ Message Sent!';
                    showToast('🚀 Message received! Thanks for reaching out to Micko.');
                    contactForm.reset();
                } else {
                    const data = await response.json();
                    if (data && data.errors && data.errors.length > 0) {
                        showToast(`⚠️ ${data.errors.map(err => err.message).join(', ')}`);
                    } else {
                        showToast('⚠️ Oops! Problem sending message. Please try again.');
                    }
                    submitBtn.innerHTML = '❌ Failed to Send';
                }
            } catch (err) {
                console.error('Form submission error:', err);
                showToast('⚠️ Network error. Please try again or email directly.');
                submitBtn.innerHTML = '❌ Failed to Send';
            } finally {
                setTimeout(() => {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalText;
                }, 3500);
            }
        });
    }

    // ==========================================
    // 11. Toast System
    // ==========================================
    function showToast(message) {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 50);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 400);
        }, 3500);
    }
});