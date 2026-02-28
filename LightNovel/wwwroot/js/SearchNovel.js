// Global variables
const searchForm = document.getElementById('searchForm');
const genreForm = document.getElementById('genreForm');
const novelListContainer = document.getElementById('novel-list');
const paginationContainer = document.getElementById('pagination');
const paginationInfoContainer = document.getElementById('pagination-info');
const genreFilterContainer = document.getElementById('genre-filter-container');
const noResultsMessage = document.getElementById('no-results-message');
const totalResultsCounter = document.getElementById('total-results');

// Initial state
let currentState = {
    page: 1,
    sortOrder: 'title_asc',
    searchString: '',
    searchType: 'Title',
    genres: [],
    totalItems: 0
};

// Initialization
document.addEventListener('DOMContentLoaded', function () {
    //Read URL parameters and sync state
    syncStateFromUrl();
    // Initialize search type input behavior
    initSearchTypeHandler();

    // Load initial genres for filter
    loadGenres();

    // Handle search form submission
    if (searchForm) {
        searchForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const formData = new FormData(searchForm);

            currentState.searchString = formData.get('searchString') || '';
            currentState.searchType = formData.get('searchType') || 'Title';
            currentState.sortOrder = formData.get('sortOrder') || 'title_asc';
            currentState.page = 1; // Reset to first page on new search

            performSearch();
        });
    }

    // Handle clear search button
    const clearButton = document.getElementById('clear-search');
    if (clearButton) {
        clearButton.addEventListener('click', function () {
            // Reset form
            searchForm.reset();

            // Reset state
            currentState = {
                page: 1,
                sortOrder: 'title_asc',
                searchString: '',
                searchType: 'Title',
                genres: [],
                totalItems: 0
            };

            // Clear genre checkboxes
            const genreCheckboxes = document.querySelectorAll('input[name="genres"]');
            genreCheckboxes.forEach(checkbox => checkbox.checked = false);

            // Perform search with cleared parameters
            performSearch();
        });
    }

    // Handle sort options clicks
    document.querySelectorAll('.sort-link').forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const sortOrder = this.getAttribute('data-sort');
            currentState.sortOrder = sortOrder;
            currentState.page = 1; // Reset to first page on sort change
            performSearch();
        });
    });

    // Perform initial search with default values
    performSearch();
});

// Initialize search type handler
function initSearchTypeHandler() {
    const searchTypeSelect = document.querySelector('select[name="searchType"]');
    const searchInput = document.getElementById('searchInput');

    if (searchTypeSelect && searchInput) {
        function updateInputType() {
            const isDateSearch = ['ReleaseDateExact', 'ReleaseDateAfter', 'ReleaseDateBefore']
                .includes(searchTypeSelect.value);

            searchInput.type = isDateSearch ? 'date' : 'text';
            searchInput.placeholder = isDateSearch ? 'Select date' : 'Search...';
        }

        updateInputType();
        searchTypeSelect.addEventListener('change', updateInputType);
    }
}

// Load all genres for the filter
function loadGenres() {
    fetch('/api/HomeAPI/search')
        .then(response => response.json())
        .then(data => {
            if (genreFilterContainer && data.genres) {
                renderGenreFilters(data.genres);
            }
        })
        .catch(error => console.error('Error loading genres:', error));
}

// Render genre filters
function renderGenreFilters(genres) {
    if (!genreFilterContainer) return;

    let html = '';
    genres.forEach(genre => {
        const isChecked = currentState.genres.includes(genre.id) ? 'checked' : '';
        html += `
            <input type="checkbox" class="btn-check" name="genres" id="genre-${genre.id}" 
                value="${genre.id}" ${isChecked}>
            <label class="btn btn-outline-light genre-btn" for="genre-${genre.id}">${genre.name}</label>
        `;
    });

    html += '<button type="submit" class="btn btn-primary btn-sm">Apply Genres</button>';
    genreFilterContainer.innerHTML = html;

    // Set up genre form submission handler
    if (genreForm) {
        genreForm.removeEventListener('submit', handleGenreFormSubmit); // Remove existing listener
        genreForm.addEventListener('submit', handleGenreFormSubmit);
    }
}

// Handle genre form submission
function handleGenreFormSubmit(e) {
    e.preventDefault();
    const formData = new FormData(genreForm);
    currentState.genres = formData.getAll('genres').map(Number);
    currentState.page = 1; // Reset to first page on genre change
    performSearch();
}

// Perform search with current state
function performSearch() {
    // Construct query parameters
    const params = new URLSearchParams();
    params.append('page', currentState.page);
    params.append('sortOrder', currentState.sortOrder);

    if (currentState.searchString) {
        params.append('searchString', currentState.searchString);
    }

    if (currentState.searchType) {
        params.append('searchType', currentState.searchType);
    }

    currentState.genres.forEach(genreId => {
        params.append('genres', genreId);
    });

    // Update URL with current search parameters (without page reload)
    const url = new URL(window.location);
    url.search = params.toString();
    window.history.pushState({}, '', url);

    // Show loading state
    if (novelListContainer) {
        novelListContainer.innerHTML = '<div class="text-center"><div class="spinner-border text-light" role="status"><span class="visually-hidden">Loading...</span></div></div>';
    }

    // Call the API
    fetch(`/api/HomeAPI/search?${params.toString()}`)
        .then(response => response.json())
        .then(data => {
            // Update state with response data
            currentState.totalItems = data.totalItems;

            // Render the results
            renderNovels(data.novels);
            renderPagination(data.currentPage, Math.ceil(data.totalItems / data.pageSize));
            updateSortIndicators();

            // Update total results counter
            if (totalResultsCounter) {
                totalResultsCounter.textContent = data.totalItems;
            }
        })
        .catch(error => {
            console.error('Error searching novels:', error);
            if (novelListContainer) {
                novelListContainer.innerHTML = '<div class="alert alert-danger">Error loading search results. Please try again later.</div>';
            }
        });
}

// Render novel cards
function renderNovels(novels) {
    if (!novelListContainer) return;

    if (!novels || novels.length === 0) {
        novelListContainer.innerHTML = '';
        if (noResultsMessage) {
            noResultsMessage.classList.remove('d-none');
        }
        return;
    }

    if (noResultsMessage) {
        noResultsMessage.classList.add('d-none');
    }

    let html = '<div class="row row-cols-1 row-cols-md-2 row-cols-lg-5 g-4">';

    novels.forEach(novel => {
        const genreBadges = novel.genres.slice(0, 3)
            .map(genre => `<span class="badge bg-secondary me-1 mb-1">${genre}</span>`)
            .join('');

        const extraGenresBadge = novel.genres.length > 3
            ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3} more</span>`
            : '';

        html += `
            <div class="col">
                <div class="card h-100 bg-dark">
                    <span class="card-rating">⭐ ${novel.averageRating.toFixed(1)}</span>
                    ${novel.coverImage
                ? `<img src="${novel.coverImage}" class="card-img-top" alt="${novel.title}" style="height: 240px; object-fit: cover;">`
                : `<div class="card-img-placeholder bg-secondary d-flex align-items-center justify-content-center" style="height: 240px;">
                              <span class="text-white">No Cover</span>
                           </div>`
            }
                    <div class="card-body text-white">
                        <h5 class="card-title">${novel.title}</h5>
                        <p class="card-text mb-1">By: ${novel.authorName}</p>
                        <div class="card-info">
                            <div class="d-flex align-items-center mb-1">
                                <i class="fas fa-book text-white me-1"></i>
                                <span class="text-white">${novel.chapterCount} Chapters</span>
                            </div>
                            <div class="d-flex align-items-center mb-1">
                                <i class="fas fa-calendar text-white me-1"></i>
                                <span class="text-white">${formatDate(novel.releaseDate)}</span>
                            </div>
                            <div class="d-flex align-items-center mb-1">
                                <i class="fas fa-eye text-white me-1"></i>
                                <span class="text-white">${novel.views} Views</span>
                            </div>
                            <div class="genre-badges mt-2">
                                ${genreBadges}
                                ${extraGenresBadge}
                            </div>
                        </div>
                        <a href="/Novel/Index/${novel.id}" class="btn btn-primary btn-sm mt-2 w-100">View Details</a>
                    </div>
                </div>
            </div>
        `;
    });

    html += '</div>';
    novelListContainer.innerHTML = html;
}

// Render pagination controls
function renderPagination(currentPage, totalPages) {
    const paginationNav = document.querySelector('nav[aria-label="Page navigation"]');

    if (!paginationContainer || !paginationNav) return;

    // Show/hide pagination based on whether there are multiple pages
    if (totalPages <= 1) {
        paginationNav.classList.add('d-none');
        return;
    } else {
        paginationNav.classList.remove('d-none');
    }

    let html = '';

    // Previous button
    html += `
        <li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage - 1}">Previous</a>
        </li>
    `;

    // Calculate page range to show
    const maxPagesToShow = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
    let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

    // Adjust start page if we're near the end
    if (endPage - startPage < maxPagesToShow - 1) {
        startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }

    // Add first page and ellipsis if needed
    if (startPage > 1) {
        html += `
            <li class="page-item">
                <a class="page-link" href="#" data-page="1">1</a>
            </li>
        `;
        if (startPage > 2) {
            html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        }
    }

    // Page numbers
    for (let i = startPage; i <= endPage; i++) {
        html += `
            <li class="page-item ${i === currentPage ? 'active' : ''}">
                <a class="page-link" href="#" data-page="${i}">${i}</a>
            </li>
        `;
    }

    // Add last page and ellipsis if needed
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            html += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
        }
        html += `
            <li class="page-item">
                <a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a>
            </li>
        `;
    }

    // Next button
    html += `
        <li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
            <a class="page-link" href="#" data-page="${currentPage + 1}">Next</a>
        </li>
    `;

    paginationContainer.innerHTML = html;

    // Update pagination info text
    if (paginationInfoContainer) {
        paginationInfoContainer.textContent = `${currentPage} of ${totalPages}`;
    }

    // Add event listeners to pagination links
    paginationContainer.querySelectorAll('.page-link').forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            const page = parseInt(this.getAttribute('data-page'));
            if (isNaN(page) || page < 1 || page > totalPages) return;

            currentState.page = page;
            performSearch();

            // Scroll to top of results
            document.querySelector('.sort-options')?.scrollIntoView({ behavior: 'smooth' });
        });
    });

    // Set up "Go to page" form
    const goToPageForm = document.getElementById('go-to-page-form');
    if (goToPageForm) {
        // Remove existing listeners
        const newForm = goToPageForm.cloneNode(true);
        goToPageForm.parentNode.replaceChild(newForm, goToPageForm);

        newForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const pageInput = this.querySelector('input[name="page"]');
            const page = parseInt(pageInput.value);

            if (page >= 1 && page <= totalPages) {
                currentState.page = page;
                performSearch();
                pageInput.value = '';

                // Scroll to top of results
                document.querySelector('.sort-options')?.scrollIntoView({ behavior: 'smooth' });
            } else {
                alert(`Please enter a page number between 1 and ${totalPages}`);
            }
        });
    }
}

// Update sort indicators in column headers
function updateSortIndicators() {
    const sortLinks = document.querySelectorAll('.sort-link');
    const currentSort = currentState.sortOrder;

    sortLinks.forEach(link => {
        const sortField = link.getAttribute('data-sort').split('_')[0];
        let sortIcon = link.querySelector('i');

        if (!sortIcon) {
            sortIcon = document.createElement('i');
            link.appendChild(document.createTextNode(' '));
            link.appendChild(sortIcon);
        }

        sortIcon.className = 'fas';

        if (currentSort.startsWith(sortField)) {
            sortIcon.className = currentSort.endsWith('_asc')
                ? 'fas fa-sort-up'
                : 'fas fa-sort-down';
        } else {
            sortIcon.className = 'fas fa-sort';
        }
    });
}

// Format date to MM-DD-YYYY
function formatDate(dateString) {
    const date = new Date(dateString);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}-${day}-${year}`;
}

// Handle "Go to page" prompt (legacy function, keeping for compatibility)
function goToPagePrompt(event) {
    event.preventDefault();
    const totalPages = Math.ceil(currentState.totalItems / 10); // Assuming pageSize is 10
    const page = prompt(`Enter page number (1-${totalPages}):`, currentState.page);

    if (page && !isNaN(page) && parseInt(page) > 0 && parseInt(page) <= totalPages) {
        currentState.page = parseInt(page);
        performSearch();
    }
}

// Function to sync the internal state with the URL parameters
function syncStateFromUrl() {
    const params = new URLSearchParams(window.location.search);

    if (params.has('page')) currentState.page = parseInt(params.get('page'));
    if (params.has('sortOrder')) currentState.sortOrder = params.get('sortOrder');
    if (params.has('searchString')) currentState.searchString = params.get('searchString');
    if (params.has('searchType')) currentState.searchType = params.get('searchType');

    // Handle multiple genre parameters
    if (params.has('genres')) {
        currentState.genres = params.getAll('genres').map(Number);
    }
}