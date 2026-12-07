/* ==========================================================================
   OWNER STUDIO CMS — Local Auth, Supabase Cloud Persistence & Live DOM Sync
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const PASS_HASH_KEY = 'portfolio_owner_passhash_v1';
    const SESSION_KEY = 'portfolio_owner_unlocked_v1';
    const DEFAULT_PASSCODE = 'micko2026';

    const DB_NAME = 'PortfolioOwnerCMS_v1';
    const DB_VERSION = 1;
    const STORE_NAME = 'cms_store';
    const STATE_KEY = 'cms_state';
    const SUPABASE_TABLE = 'portfolio_cms';
    const SUPABASE_BUCKET = 'portfolio-media';

    const authModal = document.getElementById('ownerAuthModal');
    const authForm = document.getElementById('ownerAuthForm');
    const authPassInput = document.getElementById('ownerPasscodeInput');
    const authError = document.getElementById('ownerAuthError');
    const authClose = document.getElementById('ownerAuthClose');

    const studioModal = document.getElementById('ownerStudioModal');
    const studioBody = document.getElementById('ownerStudioBody');
    const studioClose = document.getElementById('ownerStudioClose');
    const studioTabs = document.querySelectorAll('.owner-tab-btn');
    const logoutBtn = document.getElementById('ownerLogoutBtn');

    const navTrigger = document.getElementById('ownerLoginTrigger');
    const footerTrigger = document.getElementById('ownerFooterTrigger');
    const floatingPill = document.getElementById('ownerFloatingPill');

    let activeTab = 'artworks';
    let editingArtworkId = null;
    let editingProjectId = null;
    let editingVideoId = null;
    let editingIdPhotoIndex = null;
    let editingContactId = null;
    let draftProjectScreenshots = [];

    let cmsState = {
        artworks: null,
        projects: null,
        videos: null,
        profile: null,
        idPhotos: null,
        contacts: null
    };

    const escapeHtml = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const notify = (msg) => {
        if (window.PortfolioCMS?.showToast) {
            window.PortfolioCMS.showToast(msg);
        }
    };

    // ----------------------------------------------------------------------
    // Crypto / Passcode Helpers
    // ----------------------------------------------------------------------
    const sha256 = async (text) => {
        if (window.crypto?.subtle) {
            const data = new TextEncoder().encode(text);
            const buf = await window.crypto.subtle.digest('SHA-256', data);
            return Array.from(new Uint8Array(buf))
                .map(b => b.toString(16).padStart(2, '0'))
                .join('');
        }
        let hash = 2166136261;
        for (let i = 0; i < text.length; i++) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return `fnv_${(hash >>> 0).toString(16)}`;
    };

    const getStoredPassHash = async () => {
        const saved = localStorage.getItem(PASS_HASH_KEY);
        if (saved) return { hash: saved, isDefault: false };
        return { hash: await sha256(DEFAULT_PASSCODE), isDefault: true };
    };

    const isUnlocked = () => sessionStorage.getItem(SESSION_KEY) === '1';

    const updateAuthUI = () => {
        const unlocked = isUnlocked();
        if (navTrigger) {
            navTrigger.textContent = unlocked ? '🔓' : '🔒';
            navTrigger.classList.toggle('is-unlocked', unlocked);
            navTrigger.title = unlocked ? 'Open Owner Studio (Ctrl+Shift+M)' : 'Owner Studio Login (Ctrl+Shift+M)';
        }
        if (footerTrigger) {
            footerTrigger.textContent = unlocked ? '⚡ Open Owner Studio' : '🔒 Owner Login';
        }
        if (floatingPill) {
            floatingPill.hidden = !unlocked;
        }
    };

    // ----------------------------------------------------------------------
    // Supabase Cloud Storage + Database (with IndexedDB fallback cache)
    // ----------------------------------------------------------------------
    const getSupabase = () => window.supabaseClient || null;

    const uploadMediaToCloud = async (file, folder = 'uploads') => {
        const sb = getSupabase();
        if (!sb) return await readFileAsDataURL(file);

        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `${folder}/${Date.now()}-${cleanName}`;

        const { error } = await sb.storage
            .from(SUPABASE_BUCKET)
            .upload(filePath, file, { upsert: true });

        if (error) {
            console.error('Supabase upload error:', error);
            notify('⚠️ Cloud upload failed, using local fallback.');
            return await readFileAsDataURL(file);
        }

        const { data } = sb.storage
            .from(SUPABASE_BUCKET)
            .getPublicUrl(filePath);

        return data.publicUrl;
    };

    const openDB = () => new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });

    const loadStateFromDB = async () => {
        // 1. Try loading latest live data from Supabase first
        const sb = getSupabase();
        if (sb) {
            try {
                const { data, error } = await sb
                    .from(SUPABASE_TABLE)
                    .select('data')
                    .eq('id', STATE_KEY)
                    .maybeSingle();

                if (!error && data?.data) {
                    return data.data;
                }
            } catch (err) {
                console.warn('Supabase fetch fallback to IndexedDB:', err);
            }
        }

        // 2. Fallback to local IndexedDB cache
        try {
            const db = await openDB();
            return await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
                req.onsuccess = () => resolve(req.result?.data || null);
                req.onerror = () => reject(req.error);
            });
        } catch {
            return null;
        }
    };

    const saveStateToDB = async () => {
        // 1. Save to Supabase so all website visitors see changes
        const sb = getSupabase();
        if (sb) {
            const { error } = await sb
                .from(SUPABASE_TABLE)
                .upsert({
                    id: STATE_KEY,
                    data: cmsState,
                    updated_at: new Date().toISOString()
                });

            if (error) {
                console.error('Supabase save error:', error);
                notify('⚠️ Cloud sync failed: ' + error.message);
            }
        }

        // 2. Also mirror to IndexedDB
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const req = tx.objectStore(STORE_NAME).put({ id: STATE_KEY, data: cmsState });
                req.onsuccess = () => resolve(true);
                req.onerror = () => reject(req.error);
            });
        } catch {
            // Ignore IndexedDB quota errors when cloud save succeeds
        }
    };

    const clearStateInDB = async () => {
        const sb = getSupabase();
        if (sb) {
            await sb.from(SUPABASE_TABLE).delete().eq('id', STATE_KEY);
        }
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const req = tx.objectStore(STORE_NAME).delete(STATE_KEY);
                req.onsuccess = () => resolve(true);
                req.onerror = () => reject(req.error);
            });
        } catch {
            // Ignore
        }
    };

    // ----------------------------------------------------------------------
    // Snapshot Defaults from Initial HTML DOM
    // ----------------------------------------------------------------------
    const snapshotArtworksFromDOM = () => {
        return Array.from(document.querySelectorAll('#stageTrack .stage-card')).map((card, idx) => ({
            id: `art_${idx + 1}_${Date.now()}`,
            category: card.getAttribute('data-category') || 'digital-art',
            img: card.getAttribute('data-img') || '',
            title: card.getAttribute('data-title') || 'Untitled Artwork',
            tag: card.getAttribute('data-tag') || 'Illustration',
            tools: card.getAttribute('data-tools') || '',
            desc: card.getAttribute('data-desc') || ''
        }));
    };

    const snapshotProjectsFromDOM = () => {
        const showcaseMap = window.PortfolioCMS?.projectShowcaseData || {};
        return Array.from(document.querySelectorAll('.projects-grid .project-card')).map((card, idx) => {
            const pid = card.getAttribute('data-project-id') || `proj_${idx + 1}`;
            const showcase = showcaseMap[pid] || {};
            return {
                id: pid,
                category: card.getAttribute('data-category') || 'desktop',
                badge: card.querySelector('.proj-badge-top')?.textContent?.trim() || `SYSTEM #0${idx + 1}`,
                icon: card.querySelector('.project-icon')?.textContent?.trim() || '💻',
                typeTag: card.querySelector('.project-type-tag')?.textContent?.trim() || 'Application',
                title: card.querySelector('.project-title')?.textContent?.trim() || 'Untitled System',
                description: card.querySelector('.project-description')?.textContent?.trim() || '',
                highlights: Array.from(card.querySelectorAll('.project-highlights li')).map(li => li.textContent.trim()),
                tech: Array.from(card.querySelectorAll('.project-tech-stack .tech-tag')).map(t => t.textContent.trim()),
                url: (showcase.url || card.getAttribute('data-url') || '').trim(),
                subtitle: showcase.subtitle || '',
                fullDescription: showcase.description || '',
                screenshots: Array.isArray(showcase.screenshots) ? showcase.screenshots : []
            };
        });
    };

    const snapshotProfileFromDOM = () => ({
        heroBadge: document.querySelector('.hero-badge.punk-pill')?.textContent?.replace('⚡', '').trim() || '',
        heroBio: document.querySelector('.hero-bio')?.textContent?.trim() || '',
        email: document.querySelector('a[href^="mailto:"]')?.textContent?.trim() || 'mickojamesamolo@gmail.com',
        spotifyUrl: document.getElementById('spotifyAudioWidget')?.getAttribute('data-spotify-url') || ''
    });

    const snapshotIdPhotosFromDOM = () => ['images/me/1.jpg', 'images/me/2.jpg'];

    const snapshotVideosFromDOM = () => {
        return Array.from(document.querySelectorAll('#videoStageTrack .video-stage-card')).map((card, idx) => {
            const vid = card.querySelector('video');
            const src = vid?.querySelector('source')?.getAttribute('src') || vid?.getAttribute('src') || '';
            return {
                id: `vid_${idx + 1}_${Date.now()}`,
                title: card.querySelector('.stage-card-title')?.textContent?.trim() || `Video Reel ${idx + 1}`,
                spec: card.querySelector('.video-badge-spec')?.textContent?.trim() || '1080P MP4',
                chip: card.querySelector('.skill-chip')?.textContent?.trim() || '🎬 Video Reel',
                duration: card.querySelector('.video-timestamp-badge')?.textContent?.trim() || '01:00',
                desc: card.querySelector('.video-card-desc')?.textContent?.trim() || '',
                tools: Array.from(card.querySelectorAll('.video-tool-tag')).map(t => t.textContent.trim()),
                src,
                poster: vid?.getAttribute('poster') || 'images/digital-art/DEADSHOT.png'
            };
        });
    };

    const snapshotContactsFromDOM = () => {
        const items = Array.from(document.querySelectorAll('.social-links-grid .social-link-item')).map((a, idx) => ({
            id: `contact_${idx + 1}`,
            icon: a.querySelector('.social-icon')?.textContent?.trim() || '🔗',
            handle: a.querySelector('.social-handle')?.textContent?.trim() || '',
            platform: a.querySelector('.social-platform')?.textContent?.trim() || 'Link',
            url: a.getAttribute('href') || '#'
        }));
        return {
            email: document.querySelector('a[href^="mailto:"]')?.textContent?.trim() || 'mickojamesamolo@gmail.com',
            links: items
        };
    };

    // ----------------------------------------------------------------------
    // Apply CMS State to Live DOM
    // ----------------------------------------------------------------------
    const renderArtworksToDOM = (artworks) => {
        const stageTrack = document.getElementById('stageTrack');
        if (!stageTrack || !Array.isArray(artworks)) return;

        const categoryCounters = { 'digital-art': 0, 'graphic-design': 0 };
        stageTrack.innerHTML = artworks.map((art) => {
            const cat = art.category === 'graphic-design' ? 'graphic-design' : 'digital-art';
            categoryCounters[cat] += 1;
            const num = categoryCounters[cat] < 10 ? `0${categoryCounters[cat]}` : `${categoryCounters[cat]}`;

            return `
                <div class="stage-card" data-category="${escapeHtml(cat)}" data-index="${categoryCounters[cat]}"
                    data-img="${escapeHtml(art.img)}"
                    data-title="${escapeHtml(art.title)}"
                    data-tag="${escapeHtml(art.tag)}"
                    data-tools="${escapeHtml(art.tools)}"
                    data-desc="${escapeHtml(art.desc)}">
                    <div class="stage-card-inner">
                        <div class="card-badge-num">#${num}</div>
                        <button type="button" class="card-zoom-btn" title="Zoom Full Lightbox">
                            <span>⤢</span> ZOOM FULL
                        </button>
                        <img src="${escapeHtml(art.img)}" alt="${escapeHtml(art.title)}" class="stage-card-img" loading="lazy">
                        <div class="stage-card-scrim">
                            <h3 class="stage-card-title">${escapeHtml(art.title)}</h3>
                            <div class="stage-card-tag">${escapeHtml(art.tag)}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        window.PortfolioCMS?.refreshGallery?.();
    };

    const renderProjectsToDOM = (projects) => {
        const grid = document.querySelector('.projects-grid');
        if (!grid || !Array.isArray(projects)) return;

        const showcaseMap = window.PortfolioCMS?.projectShowcaseData;
        if (showcaseMap) {
            Object.keys(showcaseMap).forEach(k => delete showcaseMap[k]);
        }

        grid.innerHTML = projects.map((proj, idx) => {
            const cardTiltClass = `proj-card-${(idx % 3) + 1}`;
            const isWeb = proj.category === 'web';
            const hasUrl = Boolean((proj.url || '').trim());
            const hasShots = Array.isArray(proj.screenshots) && proj.screenshots.length > 0;

            if (showcaseMap && (hasShots || hasUrl || proj.fullDescription || proj.subtitle)) {
                showcaseMap[proj.id] = {
                    badge: `${proj.badge} // ${proj.typeTag.toUpperCase()}`,
                    title: proj.title,
                    subtitle: proj.subtitle || `${proj.typeTag} • ${(proj.tech || []).join(' • ')}`,
                    description: proj.fullDescription || proj.description,
                    features: proj.highlights || [],
                    tech: proj.tech || [],
                    url: proj.url || '',
                    screenshots: proj.screenshots || []
                };
            }

            let hint = '👁️ Click to view system info →';
            if (isWeb && hasUrl) hint = '🌐 Click to visit live website →';
            else if (hasShots) hint = '🖼️ Click to view screenshots & info →';

            return `
                <article class="project-card ${cardTiltClass} is-clickable" data-category="${escapeHtml(proj.category)}" data-project-id="${escapeHtml(proj.id)}" data-url="${escapeHtml(proj.url || '')}" tabindex="0" role="button" aria-label="View ${escapeHtml(proj.title)}">
                    <div class="tape-strip tape-corner-tl ${isWeb ? 'hazard-tape' : ''}" aria-hidden="true"></div>
                    <div class="proj-badge-top">${escapeHtml(proj.badge)}</div>
                    <div>
                        <div class="project-header">
                            <div class="project-icon">${escapeHtml(proj.icon || '💻')}</div>
                            <span class="project-type-tag">${escapeHtml(proj.typeTag)}</span>
                        </div>
                        <h3 class="project-title">${escapeHtml(proj.title)}</h3>
                        <p class="project-description">${escapeHtml(proj.description)}</p>
                        ${(proj.highlights || []).length ? `
                            <ul class="project-highlights">
                                ${proj.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}
                            </ul>
                        ` : ''}
                    </div>
                    <div class="project-card-footer">
                        <div class="project-tech-stack">
                            ${(proj.tech || []).map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}
                        </div>
                        <div class="project-click-hint">${hint}</div>
                    </div>
                </article>
            `;
        }).join('');

        window.PortfolioCMS?.refreshProjectCounts?.();
    };

    const renderProfileToDOM = (profile) => {
        if (!profile) return;
        const badgeEl = document.querySelector('.hero-badge.punk-pill');
        if (badgeEl && profile.heroBadge) {
            badgeEl.innerHTML = `<span class="icon-pulse">⚡</span> ${escapeHtml(profile.heroBadge)}`;
        }
        const bioEl = document.querySelector('.hero-bio');
        if (bioEl && profile.heroBio) {
            bioEl.textContent = profile.heroBio;
        }
        if (profile.email) {
            document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
                a.href = `mailto:${profile.email}`;
                if (a.textContent.includes('@')) a.textContent = profile.email;
            });
        }
        if (typeof profile.spotifyUrl === 'string') {
            window.PortfolioCMS?.setSpotifyPlaylistUrl?.(profile.spotifyUrl);
        }
    };

    const renderIdPhotosToDOM = (idPhotos) => {
        if (Array.isArray(idPhotos) && idPhotos.length) {
            window.PortfolioCMS?.setIdPhotos?.(idPhotos);
        }
    };

    const renderVideosToDOM = (videos) => {
        if (!Array.isArray(videos)) return;
        const stageTrack = document.getElementById('videoStageTrack');
        const indexGrid = document.getElementById('videoIndexGrid');
        const catTabs = document.querySelector('#multimedia .catalog-category-tabs');
        const allVidBtn = document.querySelector('.video-view-btn[data-view="index"]');

        if (stageTrack) {
            stageTrack.innerHTML = videos.map((v, idx) => {
                const num = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
                const chipClass = idx % 2 === 0 ? 'chip-pink' : 'chip-cyan';
                return `
                    <div class="video-stage-card ${idx === 0 ? 'active-focused' : 'preview-card'}" data-video-index="${idx}" id="videoCard${idx}">
                        <div class="video-card-inner">
                            <div class="card-badge-num">#${num}</div>
                            <div class="video-badge-spec">${escapeHtml(v.spec)}</div>
                            <div class="video-player-embed">
                                <video id="multimediaVideo${idx}" controls preload="metadata" class="video-element-main" playsinline poster="${escapeHtml(v.poster)}">
                                    <source src="${escapeHtml(v.src)}" type="video/mp4">
                                    Your browser does not support the video tag.
                                </video>
                                <div class="video-preview-overlay">
                                    <div class="video-poster-scrim"></div>
                                    <div class="video-play-hint">
                                        <span class="play-hint-circle">▶</span>
                                        <span class="play-hint-label">CLICK TO SWITCH REEL</span>
                                    </div>
                                </div>
                            </div>
                            <div class="video-card-scrim">
                                <div class="video-scrim-header">
                                    <span class="skill-chip ${chipClass}">${escapeHtml(v.chip)}</span>
                                    <span class="video-timestamp-badge">${escapeHtml(v.duration)}</span>
                                </div>
                                <h3 class="stage-card-title">${escapeHtml(v.title)}</h3>
                                <p class="video-card-desc">${escapeHtml(v.desc)}</p>
                                <div class="video-tools-row">
                                    ${(v.tools || []).map(t => `<span class="video-tool-tag">${escapeHtml(t)}</span>`).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        if (indexGrid) {
            indexGrid.innerHTML = videos.map((v, idx) => {
                const num = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
                const chipClass = idx % 2 === 0 ? 'chip-pink' : 'chip-cyan';
                const btnClass = idx % 2 === 0 ? 'btn-outline-cyan' : 'btn-outline-yellow';
                return `
                    <div class="video-grid-card" data-video-index="${idx}">
                        <div class="video-grid-thumb-box">
                            <span class="grid-badge">#${num}</span>
                            <span class="grid-play-icon">▶</span>
                            <img src="${escapeHtml(v.poster)}" alt="${escapeHtml(v.title)}" class="video-grid-thumb">
                        </div>
                        <div class="video-grid-body">
                            <span class="skill-chip ${chipClass}">${escapeHtml(v.chip)}</span>
                            <h3 class="video-grid-title">${escapeHtml(v.title)}</h3>
                            <p class="video-grid-desc">${escapeHtml(v.desc)}</p>
                            <button type="button" class="btn btn-sm ${btnClass} switch-grid-video-btn" data-video-index="${idx}">▶ Play on Cinema Stage</button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        if (catTabs) {
            catTabs.innerHTML = videos.map((v, idx) => `
                <button type="button" class="catalog-cat-btn video-cat-btn ${idx === 0 ? 'active' : ''}" data-video-index="${idx}">
                    ${escapeHtml(v.title)}
                </button>
            `).join('');
        }

        if (allVidBtn) {
            allVidBtn.innerHTML = `<span class="view-btn-icon">⊞</span> All Videos (${videos.length})`;
        }

        window.PortfolioCMS?.refreshVideos?.();
    };

    const renderContactsToDOM = (contacts) => {
        if (!contacts) return;
        if (contacts.email) {
            document.querySelectorAll('a[href^="mailto:"]').forEach(a => {
                a.href = `mailto:${contacts.email}`;
                if (a.textContent.includes('@')) a.textContent = contacts.email;
            });
        }
        if (Array.isArray(contacts.links)) {
            const contactGrid = document.querySelector('.social-links-grid');
            if (contactGrid) {
                contactGrid.innerHTML = contacts.links.map(item => `
                    <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="social-link-item" aria-label="${escapeHtml(item.platform)}: ${escapeHtml(item.handle)}">
                        <div class="social-icon">${escapeHtml(item.icon)}</div>
                        <div class="social-info">
                            <span class="social-handle">${escapeHtml(item.handle)}</span>
                            <span class="social-platform">${escapeHtml(item.platform)}</span>
                        </div>
                    </a>
                `).join('');
            }
            const footerLinks = document.querySelector('.footer-social-links');
            if (footerLinks) {
                footerLinks.innerHTML = contacts.links.map(item => `
                    <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="footer-social-item" aria-label="${escapeHtml(item.platform)} ${escapeHtml(item.handle)}">
                        <span class="footer-social-icon">${escapeHtml(item.icon)}</span> ${escapeHtml(item.handle)}
                    </a>
                `).join('');
            }
        }
    };

    // ----------------------------------------------------------------------
    // File -> Data URL Reader
    // ----------------------------------------------------------------------
    const readFileAsDataURL = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });

    // ----------------------------------------------------------------------
    // Modals Open / Close
    // ----------------------------------------------------------------------
    const openAuthModal = async () => {
        if (!authModal) return;
        if (isUnlocked()) {
            openStudioModal();
            return;
        }
        if (authError) authError.hidden = true;
        if (authPassInput) authPassInput.value = '';
        authModal.classList.add('active');
        authModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        setTimeout(() => authPassInput?.focus(), 60);
    };

    const closeAuthModal = () => {
        authModal?.classList.remove('active');
        authModal?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    };

    const openStudioModal = () => {
        if (!studioModal) return;
        if (!cmsState.artworks) cmsState.artworks = snapshotArtworksFromDOM();
        if (!cmsState.projects) cmsState.projects = snapshotProjectsFromDOM();
        if (!cmsState.videos) cmsState.videos = snapshotVideosFromDOM();
        if (!cmsState.profile) cmsState.profile = snapshotProfileFromDOM();
        if (!cmsState.idPhotos) cmsState.idPhotos = snapshotIdPhotosFromDOM();
        if (!cmsState.contacts) cmsState.contacts = snapshotContactsFromDOM();

        studioModal.classList.add('active');
        studioModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        renderStudioTab();
    };

    const closeStudioModal = () => {
        studioModal?.classList.remove('active');
        studioModal?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    };

    const lockAndCloseStudio = () => {
        sessionStorage.removeItem(SESSION_KEY);
        updateAuthUI();
        closeStudioModal();
        notify('🔒 Logged out of Owner Studio.');
    };

    // ----------------------------------------------------------------------
    // Render Owner Studio Tabs
    // ----------------------------------------------------------------------
    const renderStudioTab = () => {
        if (!studioBody) return;
        studioTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === activeTab));

        if (activeTab === 'artworks') renderArtworksTab();
        else if (activeTab === 'projects') renderProjectsTab();
        else if (activeTab === 'videos') renderVideosTab();
        else if (activeTab === 'profile') renderProfileTab();
        else if (activeTab === 'contacts') renderContactsTab();
        else if (activeTab === 'backup') renderBackupTab();
    };

    const renderArtworksTab = () => {
        const list = cmsState.artworks || [];
        const editing = editingArtworkId ? list.find(a => a.id === editingArtworkId) : null;

        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <form class="owner-panel" id="ownerArtworkForm">
                    <h4 class="owner-panel-title">${editing ? '✏️ Edit Picture' : '➕ Add New Picture'}</h4>
                    <div class="owner-form-group">
                        <label class="owner-label">Upload Image File</label>
                        <input type="file" id="artFileInput" accept="image/*" class="owner-input">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Or Image Path / URL</label>
                        <input type="text" id="artImgUrlInput" class="owner-input" placeholder="images/digital-art/example.png" value="${escapeHtml(editing?.img || '')}">
                    </div>
                    <img id="artPreviewImg" class="owner-upload-preview" src="${escapeHtml(editing?.img || '')}" alt="Preview" ${editing?.img ? '' : 'hidden'}>
                    <div class="owner-form-group">
                        <label class="owner-label">Title</label>
                        <input type="text" id="artTitleInput" class="owner-input" required placeholder="e.g. CYBER SAMURAI" value="${escapeHtml(editing?.title || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Category</label>
                        <select id="artCategoryInput" class="owner-select">
                            <option value="digital-art" ${editing?.category !== 'graphic-design' ? 'selected' : ''}>🎨 Digital Art</option>
                            <option value="graphic-design" ${editing?.category === 'graphic-design' ? 'selected' : ''}>📐 Graphic Design</option>
                        </select>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Tag / Subtitle</label>
                        <input type="text" id="artTagInput" class="owner-input" placeholder="e.g. Character Illustration" value="${escapeHtml(editing?.tag || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Tools Used</label>
                        <input type="text" id="artToolsInput" class="owner-input" placeholder="e.g. IbisPaint X" value="${escapeHtml(editing?.tools || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Description</label>
                        <textarea id="artDescInput" class="owner-textarea" placeholder="Short story or details...">${escapeHtml(editing?.desc || '')}</textarea>
                    </div>
                    <div class="owner-btn-row">
                        <button type="submit" id="artSubmitBtn" class="owner-btn owner-btn-primary">${editing ? '💾 Save Changes' : '➕ Add Picture'}</button>
                        ${editing ? '<button type="button" id="artCancelEditBtn" class="owner-btn owner-btn-ghost">Cancel</button>' : ''}
                    </div>
                </form>

                <div class="owner-panel">
                    <h4 class="owner-panel-title">🖼️ All Portfolio Pictures (${list.length})</h4>
                    <div class="owner-items-list">
                        ${list.map(art => `
                            <div class="owner-item-card">
                                <img src="${escapeHtml(art.img)}" alt="${escapeHtml(art.title)}" class="owner-item-thumb">
                                <div class="owner-item-title">${escapeHtml(art.title)}</div>
                                <div class="owner-item-meta">${art.category === 'graphic-design' ? '📐 Graphic Design' : '🎨 Digital Art'} • ${escapeHtml(art.tag)}</div>
                                <div class="owner-item-actions">
                                    <button type="button" class="owner-btn owner-btn-cyan art-edit-btn" data-id="${escapeHtml(art.id)}">✏️ Edit</button>
                                    <button type="button" class="owner-btn owner-btn-danger art-del-btn" data-id="${escapeHtml(art.id)}">🗑️ Delete</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        const fileInput = document.getElementById('artFileInput');
        const urlInput = document.getElementById('artImgUrlInput');
        const previewImg = document.getElementById('artPreviewImg');

        fileInput?.addEventListener('change', async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            notify('⏳ Uploading picture to Supabase...');
            const uploadedUrl = await uploadMediaToCloud(file, 'artworks');
            urlInput.value = uploadedUrl;
            previewImg.src = uploadedUrl;
            previewImg.hidden = false;
            notify('✅ Image ready! Fill in details and click Add Picture.');
        });

        urlInput?.addEventListener('input', () => {
            if (urlInput.value.trim()) {
                previewImg.src = urlInput.value.trim();
                previewImg.hidden = false;
            } else {
                previewImg.hidden = true;
            }
        });

        document.getElementById('artCancelEditBtn')?.addEventListener('click', () => {
            editingArtworkId = null;
            renderArtworksTab();
        });

        document.getElementById('ownerArtworkForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const img = urlInput.value.trim();
            if (!img) {
                notify('⚠️ Please upload an image or enter an image path.');
                return;
            }
            const submitBtn = document.getElementById('artSubmitBtn');
            if (submitBtn) submitBtn.disabled = true;

            const item = {
                id: editing ? editing.id : `art_${Date.now()}`,
                category: document.getElementById('artCategoryInput').value,
                img,
                title: document.getElementById('artTitleInput').value.trim(),
                tag: document.getElementById('artTagInput').value.trim() || 'Artwork',
                tools: document.getElementById('artToolsInput').value.trim(),
                desc: document.getElementById('artDescInput').value.trim()
            };

            if (editing) {
                cmsState.artworks = cmsState.artworks.map(a => a.id === editing.id ? item : a);
                editingArtworkId = null;
                notify('✅ Picture saved to cloud!');
            } else {
                cmsState.artworks = [item, ...cmsState.artworks];
                notify('✅ New picture published live!');
            }

            await saveStateToDB();
            renderArtworksToDOM(cmsState.artworks);
            renderArtworksTab();
        });

        studioBody.querySelectorAll('.art-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingArtworkId = btn.getAttribute('data-id');
                renderArtworksTab();
            });
        });

        studioBody.querySelectorAll('.art-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                cmsState.artworks = cmsState.artworks.filter(a => a.id !== id);
                if (editingArtworkId === id) editingArtworkId = null;
                await saveStateToDB();
                renderArtworksToDOM(cmsState.artworks);
                renderArtworksTab();
                notify('🗑️ Picture deleted.');
            });
        });
    };

    const renderProjectsTab = () => {
        const list = cmsState.projects || [];
        const editing = editingProjectId ? list.find(p => p.id === editingProjectId) : null;
        if (editing && draftProjectScreenshots.length === 0 && editing.screenshots?.length) {
            draftProjectScreenshots = [...editing.screenshots];
        }

        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <form class="owner-panel" id="ownerProjectForm">
                    <h4 class="owner-panel-title">${editing ? '✏️ Edit System Project' : '➕ Add New System'}</h4>
                    <div class="owner-form-group">
                        <label class="owner-label">System Name</label>
                        <input type="text" id="projTitleInput" class="owner-input" required placeholder="e.g. PulsoDSPH" value="${escapeHtml(editing?.title || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Category</label>
                        <select id="projCategoryInput" class="owner-select">
                            <option value="desktop" ${editing?.category !== 'web' ? 'selected' : ''}>💻 Desktop Application</option>
                            <option value="web" ${editing?.category === 'web' ? 'selected' : ''}>🌐 Web Platform</option>
                        </select>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Top Badge</label>
                        <input type="text" id="projBadgeInput" class="owner-input" placeholder="SYSTEM #04 // CATEGORY" value="${escapeHtml(editing?.badge || `SYSTEM #0${list.length + 1} // PROJECT`)}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Icon &amp; Type Label</label>
                        <div class="owner-btn-row">
                            <input type="text" id="projIconInput" class="owner-input" style="max-width:75px;" placeholder="🏥" value="${escapeHtml(editing?.icon || '💻')}">
                            <input type="text" id="projTypeInput" class="owner-input" style="flex:1;" placeholder="Desktop App / Web Platform" value="${escapeHtml(editing?.typeTag || 'Desktop App')}">
                        </div>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Live Website URL (for Web Platforms)</label>
                        <input type="url" id="projUrlInput" class="owner-input" placeholder="https://example.com" value="${escapeHtml(editing?.url || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Description</label>
                        <textarea id="projDescInput" class="owner-textarea" required placeholder="What does this system do?">${escapeHtml(editing?.description || '')}</textarea>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Highlights (one per line)</label>
                        <textarea id="projHighlightsInput" class="owner-textarea" placeholder="Role-based access&#10;Real-time analytics">${escapeHtml((editing?.highlights || []).join('\n'))}</textarea>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Tech Stack (comma separated)</label>
                        <input type="text" id="projTechInput" class="owner-input" placeholder="C#, MySQL, .NET 8" value="${escapeHtml((editing?.tech || []).join(', '))}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">System Screenshots (${draftProjectScreenshots.length})</label>
                        <input type="file" id="projShotsInput" accept="image/*" multiple class="owner-input">
                        <div id="projShotsPreview" class="owner-btn-row" style="margin-top:6px;">
                            ${draftProjectScreenshots.map((s, i) => `
                                <div style="position:relative;">
                                    <img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.label)}" style="width:74px;height:52px;object-fit:cover;border:2px solid #000;">
                                    <button type="button" class="proj-shot-remove" data-shot-idx="${i}" style="position:absolute;top:-6px;right:-6px;background:#e03131;color:#fff;border:1px solid #000;width:18px;height:18px;font-size:10px;cursor:pointer;">✕</button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="owner-btn-row">
                        <button type="submit" class="owner-btn owner-btn-primary">${editing ? '💾 Save System' : '➕ Add System'}</button>
                        ${editing ? '<button type="button" id="projCancelEditBtn" class="owner-btn owner-btn-ghost">Cancel</button>' : ''}
                    </div>
                </form>

                <div class="owner-panel">
                    <h4 class="owner-panel-title">💻 Development Projects (${list.length})</h4>
                    <div class="owner-items-list">
                        ${list.map(proj => `
                            <div class="owner-item-card">
                                ${proj.screenshots?.[0]?.src ? `<img src="${escapeHtml(proj.screenshots[0].src)}" alt="${escapeHtml(proj.title)}" class="owner-item-thumb">` : ''}
                                <div class="owner-item-title">${escapeHtml(proj.icon)} ${escapeHtml(proj.title)}</div>
                                <div class="owner-item-meta">${escapeHtml(proj.typeTag)} • ${(proj.screenshots || []).length} screenshot(s)${proj.url ? ' • Has Live URL' : ''}</div>
                                <div class="owner-item-actions">
                                    <button type="button" class="owner-btn owner-btn-cyan proj-edit-btn" data-id="${escapeHtml(proj.id)}">✏️ Edit</button>
                                    <button type="button" class="owner-btn owner-btn-danger proj-del-btn" data-id="${escapeHtml(proj.id)}">🗑️ Delete</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.getElementById('projShotsInput')?.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files || []);
            if (!files.length) return;
            notify('⏳ Uploading screenshots...');
            for (const f of files) {
                const src = await uploadMediaToCloud(f, 'projects');
                draftProjectScreenshots.push({
                    src,
                    label: f.name.replace(/\.[^.]+$/, ''),
                    caption: f.name.replace(/\.[^.]+$/, '')
                });
            }
            renderProjectsTab();
        });

        studioBody.querySelectorAll('.proj-shot-remove').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-shot-idx'));
                draftProjectScreenshots.splice(idx, 1);
                renderProjectsTab();
            });
        });

        document.getElementById('projCancelEditBtn')?.addEventListener('click', () => {
            editingProjectId = null;
            draftProjectScreenshots = [];
            renderProjectsTab();
        });

        document.getElementById('ownerProjectForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = document.getElementById('projTitleInput').value.trim();
            const proj = {
                id: editing ? editing.id : `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
                category: document.getElementById('projCategoryInput').value,
                badge: document.getElementById('projBadgeInput').value.trim() || 'SYSTEM',
                icon: document.getElementById('projIconInput').value.trim() || '💻',
                typeTag: document.getElementById('projTypeInput').value.trim() || 'Application',
                url: document.getElementById('projUrlInput').value.trim(),
                title,
                description: document.getElementById('projDescInput').value.trim(),
                highlights: document.getElementById('projHighlightsInput').value
                    .split('\n').map(s => s.trim()).filter(Boolean),
                tech: document.getElementById('projTechInput').value
                    .split(',').map(s => s.trim()).filter(Boolean),
                screenshots: [...draftProjectScreenshots]
            };

            if (editing) {
                cmsState.projects = cmsState.projects.map(p => p.id === editing.id ? proj : p);
                editingProjectId = null;
                notify('✅ System saved to cloud!');
            } else {
                cmsState.projects = [...cmsState.projects, proj];
                notify('✅ New system published live!');
            }

            draftProjectScreenshots = [];
            await saveStateToDB();
            renderProjectsToDOM(cmsState.projects);
            renderProjectsTab();
        });

        studioBody.querySelectorAll('.proj-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingProjectId = btn.getAttribute('data-id');
                const target = cmsState.projects.find(p => p.id === editingProjectId);
                draftProjectScreenshots = target?.screenshots ? [...target.screenshots] : [];
                renderProjectsTab();
            });
        });

        studioBody.querySelectorAll('.proj-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                cmsState.projects = cmsState.projects.filter(p => p.id !== id);
                if (editingProjectId === id) {
                    editingProjectId = null;
                    draftProjectScreenshots = [];
                }
                await saveStateToDB();
                renderProjectsToDOM(cmsState.projects);
                renderProjectsTab();
                notify('🗑️ System deleted.');
            });
        });
    };

    const renderVideosTab = () => {
        const list = cmsState.videos || snapshotVideosFromDOM();
        const editing = editingVideoId ? list.find(v => v.id === editingVideoId) : null;

        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <form class="owner-panel" id="ownerVideoForm">
                    <h4 class="owner-panel-title">${editing ? '✏️ Edit Video Reel' : '➕ Add Video Reel'}</h4>
                    <div class="owner-form-group">
                        <label class="owner-label">Upload Video File (.mp4 / .webm)</label>
                        <input type="file" id="vidFileInput" accept="video/*" class="owner-input">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Or Video Path / URL</label>
                        <input type="text" id="vidSrcInput" class="owner-input" required placeholder="media/my-video.mp4" value="${escapeHtml(editing?.src || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Upload Poster Thumbnail</label>
                        <input type="file" id="vidPosterFileInput" accept="image/*" class="owner-input">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Or Poster Path / URL</label>
                        <input type="text" id="vidPosterInput" class="owner-input" placeholder="images/digital-art/DEADSHOT.png" value="${escapeHtml(editing?.poster || '')}">
                    </div>
                    <img id="vidPosterPreview" class="owner-upload-preview" src="${escapeHtml(editing?.poster || '')}" alt="Poster Preview" ${editing?.poster ? '' : 'hidden'}>
                    <div class="owner-form-group">
                        <label class="owner-label">Title</label>
                        <input type="text" id="vidTitleInput" class="owner-input" required placeholder="e.g. Creative Process Reel" value="${escapeHtml(editing?.title || '')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Spec Badge &amp; Duration</label>
                        <div class="owner-btn-row">
                            <input type="text" id="vidSpecInput" class="owner-input" style="flex:1;" placeholder="1080P PROMO" value="${escapeHtml(editing?.spec || '1080P MP4')}">
                            <input type="text" id="vidDurationInput" class="owner-input" style="max-width:95px;" placeholder="01:30" value="${escapeHtml(editing?.duration || '01:00')}">
                        </div>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Category Chip</label>
                        <input type="text" id="vidChipInput" class="owner-input" placeholder="🎬 MP4 Video Reel" value="${escapeHtml(editing?.chip || '🎬 MP4 Video Reel')}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Description</label>
                        <textarea id="vidDescInput" class="owner-textarea" placeholder="Short description...">${escapeHtml(editing?.desc || '')}</textarea>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Tools Used (comma separated)</label>
                        <input type="text" id="vidToolsInput" class="owner-input" placeholder="CapCut, Premiere Pro" value="${escapeHtml((editing?.tools || []).join(', '))}">
                    </div>
                    <div class="owner-btn-row">
                        <button type="submit" class="owner-btn owner-btn-primary">${editing ? '💾 Save Video' : '➕ Add Video'}</button>
                        ${editing ? '<button type="button" id="vidCancelEditBtn" class="owner-btn owner-btn-ghost">Cancel</button>' : ''}
                    </div>
                </form>

                <div class="owner-panel">
                    <h4 class="owner-panel-title">🎬 Video &amp; Multimedia Reels (${list.length})</h4>
                    <div class="owner-items-list">
                        ${list.map(v => `
                            <div class="owner-item-card">
                                ${v.poster ? `<img src="${escapeHtml(v.poster)}" alt="${escapeHtml(v.title)}" class="owner-item-thumb">` : ''}
                                <div class="owner-item-title">${escapeHtml(v.title)}</div>
                                <div class="owner-item-meta">${escapeHtml(v.spec)} • ${escapeHtml(v.duration)}</div>
                                <div class="owner-item-actions">
                                    <button type="button" class="owner-btn owner-btn-cyan vid-edit-btn" data-id="${escapeHtml(v.id)}">✏️ Edit</button>
                                    <button type="button" class="owner-btn owner-btn-danger vid-del-btn" data-id="${escapeHtml(v.id)}">🗑️ Delete</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        const vidFileInput = document.getElementById('vidFileInput');
        const vidSrcInput = document.getElementById('vidSrcInput');
        const posterFileInput = document.getElementById('vidPosterFileInput');
        const posterInput = document.getElementById('vidPosterInput');
        const posterPreview = document.getElementById('vidPosterPreview');

        vidFileInput?.addEventListener('change', async () => {
            const file = vidFileInput.files?.[0];
            if (!file) return;
            notify('⏳ Uploading video to Supabase...');
            vidSrcInput.value = await uploadMediaToCloud(file, 'videos');
            notify('🎬 Video uploaded!');
        });

        posterFileInput?.addEventListener('change', async () => {
            const file = posterFileInput.files?.[0];
            if (!file) return;
            notify('⏳ Uploading poster...');
            const uploadedUrl = await uploadMediaToCloud(file, 'posters');
            posterInput.value = uploadedUrl;
            posterPreview.src = uploadedUrl;
            posterPreview.hidden = false;
        });

        posterInput?.addEventListener('input', () => {
            if (posterInput.value.trim()) {
                posterPreview.src = posterInput.value.trim();
                posterPreview.hidden = false;
            } else {
                posterPreview.hidden = true;
            }
        });

        document.getElementById('vidCancelEditBtn')?.addEventListener('click', () => {
            editingVideoId = null;
            renderVideosTab();
        });

        document.getElementById('ownerVideoForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const item = {
                id: editing ? editing.id : `vid_${Date.now()}`,
                src: vidSrcInput.value.trim(),
                poster: posterInput.value.trim() || 'images/digital-art/DEADSHOT.png',
                title: document.getElementById('vidTitleInput').value.trim(),
                spec: document.getElementById('vidSpecInput').value.trim() || '1080P MP4',
                duration: document.getElementById('vidDurationInput').value.trim() || '01:00',
                chip: document.getElementById('vidChipInput').value.trim() || '🎬 MP4 Video Reel',
                desc: document.getElementById('vidDescInput').value.trim(),
                tools: document.getElementById('vidToolsInput').value.split(',').map(s => s.trim()).filter(Boolean)
            };

            if (editing) {
                cmsState.videos = list.map(v => v.id === editing.id ? item : v);
                editingVideoId = null;
                notify('✅ Video reel saved to cloud!');
            } else {
                cmsState.videos = [...list, item];
                notify('✅ New video reel published live!');
            }

            await saveStateToDB();
            renderVideosToDOM(cmsState.videos);
            renderVideosTab();
        });

        studioBody.querySelectorAll('.vid-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingVideoId = btn.getAttribute('data-id');
                renderVideosTab();
            });
        });

        studioBody.querySelectorAll('.vid-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                cmsState.videos = list.filter(v => v.id !== id);
                if (editingVideoId === id) editingVideoId = null;
                await saveStateToDB();
                renderVideosToDOM(cmsState.videos);
                renderVideosTab();
                notify('🗑️ Video reel deleted.');
            });
        });
    };

    const renderProfileTab = () => {
        const prof = cmsState.profile || snapshotProfileFromDOM();
        const idPhotos = cmsState.idPhotos || snapshotIdPhotosFromDOM();
        const editingPhoto = editingIdPhotoIndex !== null ? idPhotos[editingIdPhotoIndex] : '';

        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <form class="owner-panel" id="ownerProfileForm">
                    <h4 class="owner-panel-title">👤 Edit Hero &amp; Contact Text</h4>
                    <div class="owner-form-group">
                        <label class="owner-label">Hero Top Badge</label>
                        <input type="text" id="profHeroBadge" class="owner-input" value="${escapeHtml(prof.heroBadge)}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Hero Bio Paragraph</label>
                        <textarea id="profHeroBio" class="owner-textarea" rows="4">${escapeHtml(prof.heroBio)}</textarea>
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Contact Email</label>
                        <input type="email" id="profEmail" class="owner-input" value="${escapeHtml(prof.email)}">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Spotify Playlist URL</label>
                        <input type="url" id="profSpotifyUrl" class="owner-input" placeholder="https://open.spotify.com/playlist/..." value="${escapeHtml(prof.spotifyUrl || '')}">
                    </div>
                    <div class="owner-btn-row">
                        <button type="submit" class="owner-btn owner-btn-primary">💾 Save Profile Changes</button>
                    </div>
                </form>

                <div class="owner-panel">
                    <h4 class="owner-panel-title">🪪 ID Badge Profile Pictures (${idPhotos.length})</h4>
                    <form id="ownerIdPhotoForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="owner-form-group">
                            <label class="owner-label">${editingIdPhotoIndex !== null ? `Replace Angle ${editingIdPhotoIndex + 1}` : 'Add New ID Picture'}</label>
                            <input type="file" id="idPhotoFileInput" accept="image/*" class="owner-input">
                        </div>
                        <div class="owner-form-group">
                            <label class="owner-label">Or Image Path / URL</label>
                            <input type="text" id="idPhotoUrlInput" class="owner-input" placeholder="images/me/3.jpg" value="${escapeHtml(editingPhoto)}">
                        </div>
                        <img id="idPhotoPreview" class="owner-upload-preview" src="${escapeHtml(editingPhoto)}" alt="ID Preview" ${editingPhoto ? '' : 'hidden'}>
                        <div class="owner-btn-row">
                            <button type="submit" class="owner-btn owner-btn-primary">${editingIdPhotoIndex !== null ? '💾 Save Replacement' : '➕ Add ID Picture'}</button>
                            ${editingIdPhotoIndex !== null ? '<button type="button" id="idPhotoCancelBtn" class="owner-btn owner-btn-ghost">Cancel</button>' : ''}
                        </div>
                    </form>

                    <div class="owner-items-list" style="margin-top:8px;">
                        ${idPhotos.map((src, idx) => `
                            <div class="owner-item-card">
                                <img src="${escapeHtml(src)}" alt="ID Angle ${idx + 1}" class="owner-item-thumb">
                                <div class="owner-item-title">Angle ${idx + 1}${idx === 0 ? ' (Main)' : ''}</div>
                                <div class="owner-item-actions">
                                    ${idx > 0 ? `<button type="button" class="owner-btn owner-btn-primary id-main-btn" data-idx="${idx}" title="Set as Main Photo">⭐</button>` : ''}
                                    <button type="button" class="owner-btn owner-btn-cyan id-edit-btn" data-idx="${idx}">✏️</button>
                                    <button type="button" class="owner-btn owner-btn-danger id-del-btn" data-idx="${idx}">🗑️</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.getElementById('ownerProfileForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            cmsState.profile = {
                heroBadge: document.getElementById('profHeroBadge').value.trim(),
                heroBio: document.getElementById('profHeroBio').value.trim(),
                email: document.getElementById('profEmail').value.trim(),
                spotifyUrl: document.getElementById('profSpotifyUrl').value.trim()
            };
            await saveStateToDB();
            renderProfileToDOM(cmsState.profile);
            notify('✅ Profile & Spotify playlist saved to cloud!');
        });

        const idFileInput = document.getElementById('idPhotoFileInput');
        const idUrlInput = document.getElementById('idPhotoUrlInput');
        const idPreview = document.getElementById('idPhotoPreview');

        idFileInput?.addEventListener('change', async () => {
            const file = idFileInput.files?.[0];
            if (!file) return;
            notify('⏳ Uploading ID photo...');
            const uploadedUrl = await uploadMediaToCloud(file, 'id-photos');
            idUrlInput.value = uploadedUrl;
            idPreview.src = uploadedUrl;
            idPreview.hidden = false;
        });

        idUrlInput?.addEventListener('input', () => {
            if (idUrlInput.value.trim()) {
                idPreview.src = idUrlInput.value.trim();
                idPreview.hidden = false;
            } else {
                idPreview.hidden = true;
            }
        });

        document.getElementById('idPhotoCancelBtn')?.addEventListener('click', () => {
            editingIdPhotoIndex = null;
            renderProfileTab();
        });

        document.getElementById('ownerIdPhotoForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const src = idUrlInput.value.trim();
            if (!src) {
                notify('⚠️ Please choose an image or enter a path.');
                return;
            }
            const nextPhotos = [...idPhotos];
            if (editingIdPhotoIndex !== null) {
                nextPhotos[editingIdPhotoIndex] = src;
                editingIdPhotoIndex = null;
                notify('✅ ID picture saved to cloud!');
            } else {
                nextPhotos.push(src);
                notify('✅ New ID picture published live!');
            }
            cmsState.idPhotos = nextPhotos;
            await saveStateToDB();
            renderIdPhotosToDOM(cmsState.idPhotos);
            renderProfileTab();
        });

        studioBody.querySelectorAll('.id-main-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const idx = Number(btn.getAttribute('data-idx'));
                const nextPhotos = [...idPhotos];
                const [picked] = nextPhotos.splice(idx, 1);
                nextPhotos.unshift(picked);
                editingIdPhotoIndex = null;
                cmsState.idPhotos = nextPhotos;
                await saveStateToDB();
                renderIdPhotosToDOM(cmsState.idPhotos);
                renderProfileTab();
                notify('⭐ Main ID picture updated!');
            });
        });

        studioBody.querySelectorAll('.id-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingIdPhotoIndex = Number(btn.getAttribute('data-idx'));
                renderProfileTab();
            });
        });

        studioBody.querySelectorAll('.id-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (idPhotos.length <= 1) {
                    notify('⚠️ At least 1 ID picture is required.');
                    return;
                }
                const idx = Number(btn.getAttribute('data-idx'));
                cmsState.idPhotos = idPhotos.filter((_, i) => i !== idx);
                if (editingIdPhotoIndex === idx) editingIdPhotoIndex = null;
                await saveStateToDB();
                renderIdPhotosToDOM(cmsState.idPhotos);
                renderProfileTab();
                notify('🗑️ ID picture deleted.');
            });
        });
    };

    const renderContactsTab = () => {
        const contacts = cmsState.contacts || snapshotContactsFromDOM();
        const links = contacts.links || [];
        const editing = editingContactId ? links.find(l => l.id === editingContactId) : null;

        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <div style="display:flex;flex-direction:column;gap:16px;">
                    <form class="owner-panel" id="ownerContactEmailForm">
                        <h4 class="owner-panel-title">✉️ Contact Email</h4>
                        <div class="owner-form-group">
                            <label class="owner-label">Email Address</label>
                            <input type="email" id="contactEmailInput" class="owner-input" required value="${escapeHtml(contacts.email)}">
                        </div>
                        <button type="submit" class="owner-btn owner-btn-primary">💾 Update Email</button>
                    </form>

                    <form class="owner-panel" id="ownerSocialForm">
                        <h4 class="owner-panel-title">${editing ? '✏️ Edit Contact Link' : '➕ Add Contact / Social Link'}</h4>
                        <div class="owner-form-group">
                            <label class="owner-label">Icon &amp; Platform</label>
                            <div class="owner-btn-row">
                                <input type="text" id="socialIconInput" class="owner-input" style="max-width:75px;" placeholder="📸" value="${escapeHtml(editing?.icon || '🔗')}">
                                <input type="text" id="socialPlatformInput" class="owner-input" style="flex:1;" required placeholder="Instagram / Facebook / Phone" value="${escapeHtml(editing?.platform || '')}">
                            </div>
                        </div>
                        <div class="owner-form-group">
                            <label class="owner-label">Handle / Display Text</label>
                            <input type="text" id="socialHandleInput" class="owner-input" required placeholder="e.g. @whs.micc or +63 993..." value="${escapeHtml(editing?.handle || '')}">
                        </div>
                        <div class="owner-form-group">
                            <label class="owner-label">Link URL (or tel: / mailto:)</label>
                            <input type="text" id="socialUrlInput" class="owner-input" required placeholder="https://instagram.com/..." value="${escapeHtml(editing?.url || '')}">
                        </div>
                        <div class="owner-btn-row">
                            <button type="submit" class="owner-btn owner-btn-primary">${editing ? '💾 Save Link' : '➕ Add Link'}</button>
                            ${editing ? '<button type="button" id="socialCancelBtn" class="owner-btn owner-btn-ghost">Cancel</button>' : ''}
                        </div>
                    </form>
                </div>

                <div class="owner-panel">
                    <h4 class="owner-panel-title">📬 Connect With Me Links (${links.length})</h4>
                    <div class="owner-items-list">
                        ${links.map(item => `
                            <div class="owner-item-card">
                                <div class="owner-item-title">${escapeHtml(item.icon)} ${escapeHtml(item.handle)}</div>
                                <div class="owner-item-meta">${escapeHtml(item.platform)}</div>
                                <div style="font-size:0.75rem;color:var(--text-muted);word-break:break-all;">${escapeHtml(item.url)}</div>
                                <div class="owner-item-actions">
                                    <button type="button" class="owner-btn owner-btn-cyan social-edit-btn" data-id="${escapeHtml(item.id)}">✏️ Edit</button>
                                    <button type="button" class="owner-btn owner-btn-danger social-del-btn" data-id="${escapeHtml(item.id)}">🗑️ Delete</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.getElementById('ownerContactEmailForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const newEmail = document.getElementById('contactEmailInput').value.trim();
            cmsState.contacts = { ...contacts, email: newEmail };
            if (cmsState.profile) cmsState.profile.email = newEmail;
            await saveStateToDB();
            renderContactsToDOM(cmsState.contacts);
            notify('✅ Contact email saved to cloud!');
        });

        document.getElementById('socialCancelBtn')?.addEventListener('click', () => {
            editingContactId = null;
            renderContactsTab();
        });

        document.getElementById('ownerSocialForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const item = {
                id: editing ? editing.id : `contact_${Date.now()}`,
                icon: document.getElementById('socialIconInput').value.trim() || '🔗',
                platform: document.getElementById('socialPlatformInput').value.trim(),
                handle: document.getElementById('socialHandleInput').value.trim(),
                url: document.getElementById('socialUrlInput').value.trim()
            };
            const nextLinks = editing
                ? links.map(l => l.id === editing.id ? item : l)
                : [...links, item];
            editingContactId = null;
            cmsState.contacts = { ...contacts, links: nextLinks };
            await saveStateToDB();
            renderContactsToDOM(cmsState.contacts);
            renderContactsTab();
            notify(editing ? '✅ Contact link updated!' : '✅ Contact link added!');
        });

        studioBody.querySelectorAll('.social-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingContactId = btn.getAttribute('data-id');
                renderContactsTab();
            });
        });

        studioBody.querySelectorAll('.social-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                cmsState.contacts = { ...contacts, links: links.filter(l => l.id !== id) };
                if (editingContactId === id) editingContactId = null;
                await saveStateToDB();
                renderContactsToDOM(cmsState.contacts);
                renderContactsTab();
                notify('🗑️ Contact link deleted.');
            });
        });
    };

    const renderBackupTab = () => {
        studioBody.innerHTML = `
            <div class="owner-studio-grid">
                <div class="owner-panel">
                    <h4 class="owner-panel-title">☁️ Cloud Sync &amp; Backup</h4>
                    <p style="font-size:0.9rem;color:var(--text-secondary);line-height:1.5;">
                        Your pictures and edits are automatically saved to your Supabase database so every visitor sees your live updates. You can also export a JSON backup anytime.
                    </p>
                    <div class="owner-btn-row">
                        <button type="button" id="ownerExportBtn" class="owner-btn owner-btn-cyan">⬇️ Export Portfolio JSON</button>
                    </div>
                    <div class="owner-form-group" style="margin-top:8px;">
                        <label class="owner-label">Import Backup JSON</label>
                        <input type="file" id="ownerImportInput" accept=".json,application/json" class="owner-input">
                    </div>
                    <div class="owner-btn-row" style="margin-top:10px;">
                        <button type="button" id="ownerResetBtn" class="owner-btn owner-btn-danger">♻️ Reset All Edits to Original</button>
                    </div>
                </div>

                <form class="owner-panel" id="ownerPasscodeForm">
                    <h4 class="owner-panel-title">🔐 Change Owner Passcode</h4>
                    <div class="owner-form-group">
                        <label class="owner-label">New Passcode</label>
                        <input type="password" id="newPasscodeInput" class="owner-input" minlength="4" required placeholder="At least 4 characters">
                    </div>
                    <div class="owner-form-group">
                        <label class="owner-label">Confirm New Passcode</label>
                        <input type="password" id="confirmPasscodeInput" class="owner-input" minlength="4" required placeholder="Re-enter passcode">
                    </div>
                    <button type="submit" class="owner-btn owner-btn-primary">🔑 Update Passcode</button>
                </form>
            </div>
        `;

        document.getElementById('ownerExportBtn')?.addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(cmsState, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            notify('⬇️ Backup JSON downloaded!');
        });

        document.getElementById('ownerImportInput')?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const parsed = JSON.parse(await file.text());
                cmsState = {
                    artworks: parsed.artworks || null,
                    projects: parsed.projects || null,
                    videos: parsed.videos || null,
                    profile: parsed.profile || null,
                    idPhotos: parsed.idPhotos || null,
                    contacts: parsed.contacts || null
                };
                await saveStateToDB();
                if (cmsState.artworks) renderArtworksToDOM(cmsState.artworks);
                if (cmsState.projects) renderProjectsToDOM(cmsState.projects);
                if (cmsState.videos) renderVideosToDOM(cmsState.videos);
                if (cmsState.profile) renderProfileToDOM(cmsState.profile);
                if (cmsState.idPhotos) renderIdPhotosToDOM(cmsState.idPhotos);
                if (cmsState.contacts) renderContactsToDOM(cmsState.contacts);
                notify('✅ Backup restored & synced to cloud!');
                renderBackupTab();
            } catch {
                notify('⚠️ Invalid backup JSON file.');
            }
        });

        document.getElementById('ownerResetBtn')?.addEventListener('click', async () => {
            if (!window.confirm('Reset all Owner Studio changes back to the original portfolio?')) return;
            await clearStateInDB();
            window.location.reload();
        });

        document.getElementById('ownerPasscodeForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const p1 = document.getElementById('newPasscodeInput').value;
            const p2 = document.getElementById('confirmPasscodeInput').value;
            if (p1 !== p2) {
                notify('⚠️ Passcodes do not match.');
                return;
            }
            localStorage.setItem(PASS_HASH_KEY, await sha256(p1));
            notify('🔐 Owner passcode updated!');
            e.target.reset();
        });
    };

    // ----------------------------------------------------------------------
    // Event Listeners
    // ----------------------------------------------------------------------
    navTrigger?.addEventListener('click', openAuthModal);
    footerTrigger?.addEventListener('click', openAuthModal);
    floatingPill?.addEventListener('click', openStudioModal);
    authClose?.addEventListener('click', closeAuthModal);
    studioClose?.addEventListener('click', lockAndCloseStudio);

    authModal?.addEventListener('click', (e) => {
        if (e.target === authModal) closeAuthModal();
    });
    studioModal?.addEventListener('click', (e) => {
        if (e.target === studioModal) lockAndCloseStudio();
    });

    authForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const entered = authPassInput?.value || '';
        const { hash } = await getStoredPassHash();
        const enteredHash = await sha256(entered);

        if (enteredHash === hash) {
            sessionStorage.setItem(SESSION_KEY, '1');
            updateAuthUI();
            closeAuthModal();
            openStudioModal();
            notify('🔓 Owner Studio Unlocked!');
        } else if (authError) {
            authError.textContent = 'Incorrect passcode. Please try again.';
            authError.hidden = false;
        }
    });

    logoutBtn?.addEventListener('click', lockAndCloseStudio);

    studioTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            activeTab = tab.getAttribute('data-tab') || 'artworks';
            editingArtworkId = null;
            editingProjectId = null;
            editingVideoId = null;
            editingIdPhotoIndex = null;
            editingContactId = null;
            draftProjectScreenshots = [];
            renderStudioTab();
        });
    });

    window.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'm') {
            e.preventDefault();
            if (studioModal?.classList.contains('active')) closeStudioModal();
            else openAuthModal();
        }
        if (e.key === 'Escape') {
            if (authModal?.classList.contains('active')) closeAuthModal();
            if (studioModal?.classList.contains('active')) lockAndCloseStudio();
        }
    });

    // ----------------------------------------------------------------------
    // Boot: Restore Saved Supabase Cloud / IndexedDB Overrides
    // ----------------------------------------------------------------------
    (async () => {
        updateAuthUI();
        const saved = await loadStateFromDB();
        if (!saved) return;
        cmsState = saved;
        if (cmsState.artworks) renderArtworksToDOM(cmsState.artworks);
        if (cmsState.projects) renderProjectsToDOM(cmsState.projects);
        if (cmsState.videos) renderVideosToDOM(cmsState.videos);
        if (cmsState.profile) renderProfileToDOM(cmsState.profile);
        if (cmsState.idPhotos) renderIdPhotosToDOM(cmsState.idPhotos);
        if (cmsState.contacts) renderContactsToDOM(cmsState.contacts);
    })();
});