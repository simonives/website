(function () {
    'use strict';

    var buttons = Array.prototype.slice.call(document.querySelectorAll('.filter-btn[data-filter]'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('[data-matrix-section]'));
    var searchInput = document.getElementById('skills-search');
    var statusEl = document.getElementById('skills-filter-status');

    if (!buttons.length || !sections.length) {
        return;
    }

    var activeFilter = 'all';

    var FILTER_LABELS = {
        all: 'all sections',
        sfia9: 'SFIA 9',
        'ahrcf-behaviours': 'AHRCF Behaviours',
        'ahrcf-skills': 'AHRCF Skills',
        ontology: 'Ontology Index'
    };

    function getRows(section) {
        return Array.prototype.slice.call(section.querySelectorAll('tbody tr'));
    }

    var initialStatusText = statusEl ? statusEl.textContent : '';
    var hasInteracted = false;

    function applyFilter() {
        var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
        var visibleRows = 0;
        var totalEligibleRows = 0;
        var visibleSections = 0;

        sections.forEach(function (section) {
            var key = section.getAttribute('data-matrix-section');
            var sectionAllowed = activeFilter === 'all' || key === activeFilter;
            var rows = getRows(section);

            if (!sectionAllowed) {
                section.hidden = true;
                rows.forEach(function (row) {
                    row.hidden = false;
                });
                return;
            }

            totalEligibleRows += rows.length;
            var sectionMatches = 0;

            rows.forEach(function (row) {
                if (!query) {
                    row.hidden = false;
                    sectionMatches += 1;
                    return;
                }
                var hay = (row.textContent || '').toLowerCase();
                var matched = hay.indexOf(query) !== -1;
                row.hidden = !matched;
                if (matched) {
                    sectionMatches += 1;
                }
            });

            section.hidden = query.length > 0 && sectionMatches === 0;
            if (!section.hidden) {
                visibleSections += 1;
            }
            visibleRows += sectionMatches;
        });

        updateStatus(query, visibleRows, totalEligibleRows, visibleSections);
    }

    function updateStatus(query, visibleRows, totalEligibleRows, visibleSections) {
        if (!statusEl) {
            return;
        }
        var label = FILTER_LABELS[activeFilter] || activeFilter;
        if (query) {
            if (visibleRows === 0) {
                statusEl.textContent = 'No rows match "' + query + '" in ' + label + '.';
            } else {
                var rowWord = visibleRows === 1 ? 'row' : 'rows';
                var secWord = visibleSections === 1 ? 'section' : 'sections';
                statusEl.textContent = 'Showing ' + visibleRows + ' of ' + totalEligibleRows + ' ' + rowWord + ' across ' + visibleSections + ' ' + secWord + ' matching "' + query + '" in ' + label + '.';
            }
            return;
        }
        if (!hasInteracted && activeFilter === 'all' && !query && initialStatusText) {
            statusEl.textContent = initialStatusText;
            return;
        }
        statusEl.textContent = 'Showing ' + visibleRows + ' rows in ' + label + '.';
    }

    buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            hasInteracted = true;
            var nextFilter = btn.getAttribute('data-filter') || 'all';
            activeFilter = nextFilter;
            buttons.forEach(function (b) {
                b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
            });
            applyFilter();
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', function () {
            hasInteracted = true;
            applyFilter();
        });
        searchInput.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && searchInput.value) {
                searchInput.value = '';
                applyFilter();
            }
        });
    }

    // Show all sections and rows when printing, then restore interactive filter state
    window.addEventListener('beforeprint', function () {
        sections.forEach(function (section) {
            section.hidden = false;
            getRows(section).forEach(function (row) {
                row.hidden = false;
            });
        });
    });

    window.addEventListener('afterprint', applyFilter);

    applyFilter();
})();
