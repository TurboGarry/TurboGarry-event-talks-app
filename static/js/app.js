document.addEventListener('DOMContentLoaded', () => {
    // State management
    let releases = [];
    let filteredReleases = [];
    let selectedReleaseId = null;

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    const themeToggle = document.getElementById('theme-toggle');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const typeFilter = document.getElementById('type-filter');
    const sortFilter = document.getElementById('sort-filter');
    
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const emptyState = document.getElementById('empty-state');
    const retryBtn = document.getElementById('retry-btn');
    const releasesGrid = document.getElementById('releases-grid');

    // Stats Elements
    const statFeatures = document.getElementById('stat-features');
    const statIssues = document.getElementById('stat-issues');
    const statTotal = document.getElementById('stat-total');

    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    const postTweetBtn = document.getElementById('post-tweet-btn');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const charProgressCircle = document.getElementById('char-progress-circle');
    const charCounterWrapper = charCounter.parentElement;
    
    const modalNoteBadge = document.getElementById('modal-note-badge');
    const modalNoteDate = document.getElementById('modal-note-date');
    const modalNoteText = document.getElementById('modal-note-text');

    // Initialize the circular progress ring
    const radius = charProgressCircle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    charProgressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    charProgressCircle.style.strokeDashoffset = circumference;

    // Event Listeners
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    searchInput.addEventListener('input', handleSearchInput);
    clearSearchBtn.addEventListener('click', clearSearch);
    typeFilter.addEventListener('change', applyFiltersAndSort);
    sortFilter.addEventListener('change', applyFiltersAndSort);

    // Theme Switch logic
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        themeToggle.checked = true;
        document.body.classList.add('light-theme');
    } else {
        themeToggle.checked = false;
        document.body.classList.remove('light-theme');
    }

    themeToggle.addEventListener('change', () => {
        if (themeToggle.checked) {
            document.body.classList.add('light-theme');
            localStorage.setItem('theme', 'light');
        } else {
            document.body.classList.remove('light-theme');
            localStorage.setItem('theme', 'dark');
        }
    });

    // Modal actions
    closeModalBtn.addEventListener('click', closeComposer);
    modalCancelBtn.addEventListener('click', closeComposer);
    tweetTextarea.addEventListener('input', updateCharCounter);
    postTweetBtn.addEventListener('click', publishTweet);

    // Close modal on clicking overlay
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeComposer();
        }
    });

    // Fetch initial release notes
    fetchReleases(false);

    // Fetch data from Flask API
    async function fetchReleases(forceRefresh = false) {
        showState('loading');
        if (forceRefresh) {
            refreshIcon.classList.add('spinning');
            refreshBtn.disabled = true;
        }

        try {
            const response = await fetch(`/api/releases${forceRefresh ? '?refresh=true' : ''}`);
            const data = await response.json();

            if (data.success) {
                releases = data.releases;
                populateTypeFilter(releases);
                updateStats(releases);
                applyFiltersAndSort();
            } else {
                showError(data.error || 'Failed to retrieve release notes.');
            }
        } catch (error) {
            showError(error.message || 'Network error occurred.');
        } finally {
            if (forceRefresh) {
                refreshIcon.classList.remove('spinning');
                refreshBtn.disabled = false;
            }
        }
    }

    // Populate release type dropdown dynamically
    function populateTypeFilter(data) {
        // Keep the current selection if any
        const currentVal = typeFilter.value;
        
        // Extract unique types
        const types = [...new Set(data.map(item => item.type))].filter(Boolean);
        
        // Reset and rebuild options
        typeFilter.innerHTML = '<option value="all">All Types</option>';
        
        types.forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = type;
            typeFilter.appendChild(option);
        });

        // Restore selection if it still exists
        if (types.includes(currentVal)) {
            typeFilter.value = currentVal;
        } else {
            typeFilter.value = 'all';
        }
    }

    // Update the Stats Dashboard numbers
    function updateStats(data) {
        const total = data.length;
        const features = data.filter(item => item.type && item.type.toLowerCase() === 'feature').length;
        // Include Issue, Fix, Bug, Security, Deprecation in issues & fixes count
        const issuesAndFixes = data.filter(item => {
            if (!item.type) return false;
            const t = item.type.toLowerCase();
            return t === 'issue' || t === 'fixed' || t === 'bug' || t === 'deprecation';
        }).length;

        animateValue(statTotal, 0, total, 800);
        animateValue(statFeatures, 0, features, 800);
        animateValue(statIssues, 0, issuesAndFixes, 800);
    }

    // Smooth counter animation
    function animateValue(obj, start, end, duration) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            obj.innerHTML = Math.floor(progress * (end - start) + start);
            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                obj.innerHTML = end;
            }
        };
        window.requestAnimationFrame(step);
    }

    // Handle search input events
    function handleSearchInput() {
        const val = searchInput.value.trim();
        if (val) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        applyFiltersAndSort();
    }

    // Clear search bar
    function clearSearch() {
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        applyFiltersAndSort();
        searchInput.focus();
    }

    // Filter and Sort in-memory
    function applyFiltersAndSort() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        const selectedType = typeFilter.value;
        const sortOrder = sortFilter.value;

        // Apply filters
        filteredReleases = releases.filter(item => {
            const matchesSearch = !searchTerm || 
                (item.text && item.text.toLowerCase().includes(searchTerm)) ||
                (item.type && item.type.toLowerCase().includes(searchTerm)) ||
                (item.date && item.date.toLowerCase().includes(searchTerm));
                
            const matchesType = selectedType === 'all' || item.type === selectedType;
            
            return matchesSearch && matchesType;
        });

        // Apply sort (date format is ISO in updated, but title works too. 'updated' is a standard ISO string)
        filteredReleases.sort((a, b) => {
            const dateA = new Date(a.updated || a.date);
            const dateB = new Date(b.updated || b.date);
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });

        renderReleases();
    }

    // Render cards to grid
    function renderReleases() {
        if (filteredReleases.length === 0) {
            showState('empty');
            return;
        }

        showState('grid');
        releasesGrid.innerHTML = '';

        filteredReleases.forEach((release) => {
            const card = document.createElement('div');
            card.className = `release-card animate-fade-in ${selectedReleaseId === release.id ? 'selected' : ''}`;
            card.setAttribute('data-id', release.id);
            card.setAttribute('data-type', release.type || 'General');

            // Handle Card Selection click (toggle select)
            card.addEventListener('click', (e) => {
                // Avoid selection toggling when clicking a link or button
                if (e.target.closest('a') || e.target.closest('button') || e.target.closest('.card-select-checkbox')) {
                    return;
                }
                toggleCardSelection(release.id);
            });

            // Card HTML content
            const badgeClass = getBadgeClass(release.type);
            const fontAwesomeIcon = getBadgeIcon(release.type);
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta">
                        <span class="badge ${badgeClass}">
                            <i class="${fontAwesomeIcon}"></i>
                            ${release.type || 'General'}
                        </span>
                        <span class="card-date">
                            <i class="fa-regular fa-calendar"></i>
                            ${release.date}
                        </span>
                    </div>
                    
                    <div class="card-actions-top">
                        <div class="card-select-checkbox" title="Select update">
                            <i class="fa-solid fa-check"></i>
                        </div>
                    </div>
                </div>
                
                <div class="card-content">
                    ${release.html}
                </div>
                
                <div class="card-footer">
                    <a href="${release.link}" target="_blank" class="card-source-link" title="Open official release notes page">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> docs.cloud.google.com
                    </a>
                    
                    <div class="card-footer-actions">
                        <button class="btn btn-secondary btn-copy-trigger" title="Copy update text to clipboard">
                            <i class="fa-regular fa-copy"></i> Copy
                        </button>
                        <button class="btn btn-secondary btn-tweet-trigger" title="Tweet this update">
                            <i class="fa-brands fa-x-twitter"></i> Tweet
                        </button>
                    </div>
                </div>
            `;

            // Setup select checkbox click handler
            const checkbox = card.querySelector('.card-select-checkbox');
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleCardSelection(release.id);
            });

            // Setup Copy Button click handler
            const copyBtn = card.querySelector('.btn-copy-trigger');
            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                copyTextToClipboard(release.text, copyBtn);
            });

            // Setup Tweet Button click handler
            const tweetBtn = card.querySelector('.btn-tweet-trigger');
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                selectAndOpenComposer(release);
            });

            releasesGrid.appendChild(card);
        });
    }

    // Toggle card selected state UI
    function toggleCardSelection(id) {
        // Deselect if already selected
        if (selectedReleaseId === id) {
            selectedReleaseId = null;
        } else {
            selectedReleaseId = id;
        }

        // Re-render to update classes
        const cards = releasesGrid.querySelectorAll('.release-card');
        cards.forEach(card => {
            const cardId = card.getAttribute('data-id');
            if (cardId === selectedReleaseId) {
                card.classList.add('selected');
            } else {
                card.classList.remove('selected');
            }
        });
    }

    // Select the card, generate draft and open the Tweet composer
    function selectAndOpenComposer(release) {
        // Formally select the card
        if (selectedReleaseId !== release.id) {
            toggleCardSelection(release.id);
        }

        // Prepare the Modal details
        modalNoteBadge.className = `preview-badge badge ${getBadgeClass(release.type)}`;
        modalNoteBadge.textContent = release.type || 'General';
        modalNoteDate.textContent = release.date;
        modalNoteText.textContent = release.text;

        // Generate prefilled tweet
        const prefilledText = generateTweetTemplate(release);
        tweetTextarea.value = prefilledText;
        
        // Show modal and update limit visual
        updateCharCounter();
        tweetModal.classList.add('active');
        tweetModal.style.display = 'flex';
        tweetTextarea.focus();
    }

    // Close the Composer Modal
    function closeComposer() {
        tweetModal.classList.remove('active');
        setTimeout(() => {
            tweetModal.style.display = 'none';
        }, 200);
    }

    // Generate pre-filled Twitter text matching X character limits
    function generateTweetTemplate(release) {
        const typeTag = release.type ? `[${release.type}] ` : '';
        const link = release.link || 'https://cloud.google.com/bigquery/docs/release-notes';
        
        const intro = `BigQuery ${typeTag}Update (${release.date}):\n\n`;
        const linkText = `\n\nSource: ${link}`;
        
        // Max space for description text (280 - intro - linkText)
        const availableSpace = 280 - intro.length - linkText.length;
        
        let desc = release.text;
        if (desc.length > availableSpace) {
            desc = desc.substring(0, availableSpace - 3) + '...';
        }
        
        return `${intro}${desc}${linkText}`;
    }

    // Update live character counter and progress ring
    function updateCharCounter() {
        const text = tweetTextarea.value;
        const charCount = text.length;
        const maxChars = 280;
        const remaining = maxChars - charCount;
        
        charCounter.textContent = remaining;

        // Calculate progress percentage
        let progress = charCount / maxChars;
        if (progress > 1) progress = 1;
        
        // Update circle animation
        const offset = circumference - (progress * circumference);
        charProgressCircle.style.strokeDashoffset = offset;

        // Style based on boundaries
        if (remaining < 0) {
            charCounterWrapper.className = 'char-counter-wrapper error';
            charProgressCircle.style.stroke = '#ef4444'; // Red
            postTweetBtn.disabled = true; // Disable posting if over limit
        } else if (remaining <= 20) {
            charCounterWrapper.className = 'char-counter-wrapper warning';
            charProgressCircle.style.stroke = '#f59e0b'; // Amber
            postTweetBtn.disabled = false;
        } else {
            charCounterWrapper.className = 'char-counter-wrapper';
            charProgressCircle.style.stroke = '#3b82f6'; // Google Blue
            postTweetBtn.disabled = false;
        }
    }

    // Launch Twitter Web Intent
    function publishTweet() {
        const text = tweetTextarea.value;
        if (text.length > 280) {
            alert('Your tweet exceeds the 280 character limit!');
            return;
        }

        const encodedText = encodeURIComponent(text);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        // Open X Web Intent
        window.open(twitterUrl, '_blank', 'width=600,height=400,resizable=yes');
        closeComposer();
    }

    // Helper: Map badge colors
    function getBadgeClass(type) {
        if (!type) return 'badge-general';
        switch (type.toLowerCase()) {
            case 'feature': return 'badge-feature';
            case 'issue':
            case 'bug':
            case 'fixed':
                return 'badge-issue';
            case 'deprecation':
            case 'deprecated':
                return 'badge-deprecation';
            case 'changed':
                return 'badge-changed';
            case 'announcement':
                return 'badge-announcement';
            default:
                return 'badge-general';
        }
    }

    // Helper: Map icons
    function getBadgeIcon(type) {
        if (!type) return 'fa-solid fa-circle-info';
        switch (type.toLowerCase()) {
            case 'feature': return 'fa-solid fa-wand-magic-sparkles';
            case 'issue':
            case 'bug':
                return 'fa-solid fa-circle-exclamation';
            case 'fixed':
                return 'fa-solid fa-circle-check';
            case 'deprecation':
            case 'deprecated':
                return 'fa-solid fa-ban';
            case 'changed':
                return 'fa-solid fa-clock-rotate-left';
            case 'announcement':
                return 'fa-solid fa-bullhorn';
            default:
                return 'fa-solid fa-circle-info';
        }
    }

    // Helper: Manage view states
    function showState(state) {
        loadingState.style.display = state === 'loading' ? 'flex' : 'none';
        errorState.style.display = state === 'error' ? 'flex' : 'none';
        emptyState.style.display = state === 'empty' ? 'flex' : 'none';
        releasesGrid.style.display = state === 'grid' ? 'grid' : 'none';
    }

    // Display error message
    function showError(msg) {
        errorMessage.textContent = msg;
        showState('error');
    }

    // Copy text to clipboard with micro-interaction feedback
    async function copyTextToClipboard(text, button) {
        try {
            await navigator.clipboard.writeText(text);
            
            // Temporary visual feedback
            const originalHTML = button.innerHTML;
            button.innerHTML = '<i class="fa-solid fa-check" style="color: var(--color-feature);"></i> Copied!';
            button.classList.add('copied');
            
            setTimeout(() => {
                button.innerHTML = originalHTML;
                button.classList.remove('copied');
            }, 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
            alert('Failed to copy to clipboard.');
        }
    }

    // Export current filtered & sorted list of release notes to CSV
    function exportToCSV() {
        if (!filteredReleases || filteredReleases.length === 0) {
            alert('There are no release notes available to export.');
            return;
        }

        const headers = ['Date', 'Type', 'Description', 'Link'];
        const rows = [headers];

        filteredReleases.forEach(item => {
            rows.push([
                item.date,
                item.type || 'General',
                item.text,
                item.link
            ]);
        });

        // Generate CSV string content
        const csvContent = rows.map(row => 
            row.map(val => {
                // Escape double quotes and surround in quotes
                const escaped = (val || '').toString().replace(/"/g, '""');
                return `"${escaped}"`;
            }).join(',')
        ).join('\n');

        // Create blob and trigger download
        try {
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', `bigquery_release_notes_export_${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('CSV Export Error: ', error);
            alert('An error occurred during CSV export.');
        }
    }
});
