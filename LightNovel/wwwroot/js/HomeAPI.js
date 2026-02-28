// Wait for DOM to be fully loaded before executing any code
document.addEventListener('DOMContentLoaded', () => {
    // Load all homepage components
    loadMostReadStory();
    loadTopRatedStory();
    loadOngoingNovels();

    // Only try to load recently updated novels if we're on that page
    if (document.getElementById('novel-list')) {
        loadRecentlyUpdatedNovels(1);
    }

    // Only try to load ranking novels if we're on that page
    if (document.getElementById('ranking-novels-container')) {
        loadRankingNovels('views', 1);
        setupRankingSortButtons();
    }
});

// Global pagination state
let currentPaginationState = {
    functionName: null,
    sortBy: null,
    totalPages: 0
};

// Load Most Read stories section
function loadMostReadStory() {
    const mostRate = document.getElementById('mostRate');
    if (!mostRate) return;

    fetch('/api/HomeAPI/getIndexDefault')
        .then(response => response.json())
        .then(data => {
            mostRate.innerHTML = "";
            data.mostRead.forEach(novel => {
                mostRate.innerHTML += renderRankingCard(novel);
            });
        })
        .catch(error => console.error('Error loading Most Read stories:', error));
}

// Load Top Rated stories section
function loadTopRatedStory() {
    const topRated = document.getElementById('topRated');
    if (!topRated) return;

    fetch('/api/HomeAPI/getIndexDefault')
        .then(response => response.json())
        .then(data => {
            topRated.innerHTML = "";
            data.topRated.forEach(novel => {
                topRated.innerHTML += renderRankingCard(novel);
            });
        })
        .catch(error => console.error('Error loading Top Rated stories:', error));
}

// Load Ongoing Novels section
function loadOngoingNovels() {
    const container = document.getElementById('ongoing-novels-container');
    if (!container) return;

    fetch('/api/HomeAPI/getIndexDefault')
        .then(response => response.json())
        .then(data => {
            const novels = data.ongoingNovels;

            if (!novels || novels.length === 0) {
                container.innerHTML = '<p class="text-white">No ongoing novels available.</p>';
                return;
            }

            const firstRow = novels.slice(0, 5).map(renderCard).join('');
            const secondRow = novels.slice(5, 10).map(renderCard).join('');

            container.innerHTML = `
                <div class="row row-cols-1 row-cols-md-2 row-cols-lg-5 g-4 mb-4">${firstRow}</div>
                <div class="row row-cols-1 row-cols-md-2 row-cols-lg-5 g-4">${secondRow}</div>
            `;
        })
        .catch(error => {
            console.error('API error:', error);
            if (container) {
                container.innerHTML = '<p class="text-danger">Error loading data.</p>';
            }
        });
}

// Function to load recently updated novels
function loadRecentlyUpdatedNovels(page = 1) {
    const novelList = document.getElementById('novel-list');
    if (!novelList) return;

    // Show loading state
    novelList.innerHTML = '<div class="text-center p-4"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div></div>';

    fetch(`/api/HomeAPI/recently-updated?page=${page}`)
        .then(response => response.json())
        .then(data => {
            renderRecentlyUpdatedNovels(data, novelList);
            renderPagination(data, 'loadRecentlyUpdatedNovels');

            const paginationNav = document.getElementById('pagination-nav');
            if (paginationNav && Math.ceil(data.totalItems / data.pageSize) > 1) {
                paginationNav.classList.remove('d-none');
            }
        })
        .catch(error => {
            console.error('Error loading recently updated novels:', error);
            if (novelList) {
                novelList.innerHTML = '<div class="alert alert-danger">Failed to load novels. Please try again later.</div>';
            }
        });
}

// Function to load ranking novels with pagination
function loadRankingNovels(sortBy = 'views', page = 1) {
    const rankingNovelContainer = document.getElementById('ranking-novels-container');
    if (!rankingNovelContainer) return;

    // Update active sort button
    updateActiveSortButton(sortBy);

    // Show loading state
    rankingNovelContainer.innerHTML = '<div class="text-center p-4"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div></div>';

    fetch(`/api/HomeAPI/ranking?sortBy=${sortBy}&page=${page}`)
        .then(response => response.json())
        .then(data => {
            renderRankingNovels(data, rankingNovelContainer);
            renderPagination(data, 'loadRankingNovels', sortBy);
        })
        .catch(error => {
            console.error('Error loading ranking novels:', error);
            if (rankingNovelContainer) {
                rankingNovelContainer.innerHTML = '<div class="alert alert-danger">Failed to load novels. Please try again later.</div>';
            }
        });
}

// Setup ranking sort buttons
function setupRankingSortButtons() {
    const sortButtons = document.querySelectorAll('#sort-button-group button');

    sortButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const sortBy = btn.dataset.sort;
            loadRankingNovels(sortBy, 1);
        });
    });

    // Set initial active button
    updateActiveSortButton('views');
}

// Update active sort button
function updateActiveSortButton(sortBy) {
    const sortButtons = document.querySelectorAll('#sort-button-group button');
    sortButtons.forEach(btn => {
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-outline-light');
    });

    const activeBtn = document.querySelector(`#sort-button-group button[data-sort="${sortBy}"]`);
    if (activeBtn) {
        activeBtn.classList.remove('btn-outline-light');
        activeBtn.classList.add('btn-primary');
    }
}

// Helper function to render novel cards for ongoing novels
function renderCard(novel) {
    const genreBadges = novel.genres.slice(0, 3)
        .map(g => `<span class="badge bg-secondary me-1 mb-1">${g}</span>`)
        .join('');

    const moreBadge = novel.genres.length > 3
        ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3} more</span>`
        : '';

    return `
        <div class="col">
            <div class="card h-100 bg-dark">
                <div class="position-relative">
                    <img src="${novel.coverImage}" class="card-img-top" alt="${novel.title}">
                    <span class="card-rating">⭐ ${novel.averageRating.toFixed(1)}</span>
                </div>
                <div class="card-body text-white">
                    <h5 class="card-title text-truncate">${novel.title}</h5>
                    <div class="card-info">
                        <div class="d-flex align-items-center mb-1">
                            <i class="fas fa-book text-white me-1"></i>
                            <span class="text-white">${novel.chapterCount} Chapters</span>
                        </div>
                        <div class="genre-badges mt-2">
                            ${genreBadges}
                            ${moreBadge}
                        </div>
                    </div>
                    <a href="/Novel/Index/${novel.id}" class="btn btn-primary btn-sm mt-2 w-100">View Details</a>
                </div>
            </div>
        </div>
    `;
}

// Helper function to render ranking cards (for most read/top rated)
function renderRankingCard(novel) {
    const genresHtml = novel.genres.slice(0, 3)
        .map(genre => `<span class="badge bg-secondary me-1 mb-1">${genre}</span>`)
        .join('') + (novel.genres.length > 3 ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3}</span>` : '');

    return `
        <div class="ranking-item mb-3">
            <div class="card bg-dark text-white h-100">
                <div class="row g-0 h-100">
                    <div class="col-md-4 position-relative">
                        <img src="${novel.coverImage}" class="img-fluid rounded-start h-100 w-100" alt="${novel.title}">
                        <span class="card-rating">⭐ ${novel.averageRating.toFixed(1)}</span>
                    </div>
                    <div class="col-md-8">
                        <div class="card-body d-flex flex-column h-100">
                            <h5 class="card-title text-truncate">${novel.title}</h5>
                            <div class="d-flex align-items-center mb-1">
                                <i class="fas fa-book me-1"></i>
                                <span>${novel.chapterCount} Chapters</span>
                            </div>
                            <div class="d-flex align-items-center mb-2">
                                <i class="fas fa-eye me-1"></i>
                                <span>${novel.views} Views</span>
                            </div>
                            <div class="genre-badges mb-2">
                                ${genresHtml}
                            </div>
                            <a href="/Novel/Index/${novel.id}" class="btn btn-sm btn-primary w-100 mt-auto">View Details</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

// Helper function to render recently updated novels list
function renderRecentlyUpdatedNovels(data, novelList) {
    if (!novelList) return;

    novelList.innerHTML = "";
    if (data.items.length === 0) {
        novelList.innerHTML = `<div class="alert alert-info">No recently updated novels found.</div>`;
        return;
    }

    data.items.forEach(novel => {
        const genreHtml = novel.genres.slice(0, 5).map(g => `<span class="badge bg-secondary me-1 mb-1">${g}</span>`).join('');
        const extraGenres = novel.genres.length > 5
            ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 5} more</span>` : '';

        const novelHtml = `
        <div class="card bg-dark text-white mb-3 update-card">
            <div class="row g-0">
                <div class="col-md-2 position-relative">
                    <img src="${novel.coverImage}" class="img-fluid rounded-start h-100" style="object-fit: cover;" alt="${novel.novelTitle}">
                    <span class="card-rating bottom-left">⭐ ${novel.averageRating ?? 0}</span>
                </div>
                <div class="col-md-10">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <h4 class="card-title">${novel.novelTitle}</h4>
                            <span class="update-time badge bg-primary">${timeElapsed(novel.latestChapterDate)}</span>
                        </div>
                        <p class="card-text text-muted">by ${novel.authorName}</p>
                        <div class="d-flex gap-3 mb-2">
                            <div><i class="fas fa-book me-1"></i> ${novel.chapterCount} Chapters</div>
                            <div><i class="fas fa-eye me-1"></i> ${novel.views} Views</div>
                        </div>
                        <div class="genre-badges mb-2">
                            ${genreHtml}${extraGenres}
                        </div>
                        <div class="latest-chapter p-3 mb-3 bg-dark border border-primary rounded">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <h5 class="mb-1">Latest Chapter</h5>
                                    <p class="mb-0">
                                        <span class="chapter-number">Chapter ${novel.latestChapterNumber}:</span> ${novel.latestChapterTitle}
                                    </p>
                                </div>
                                <a href="/Novel/Read/${novel.latestChapterId}" class="btn btn-primary">Read Now</a>
                            </div>
                        </div>
                        <div>
                            <a href="/Novel/Index/${novel.novelId}" class="btn btn-outline-light">View All Chapters</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
        novelList.innerHTML += novelHtml;
    });
}

// Helper function to render ranking novels as cards
function renderRankingNovels(data, container) {
    if (!container) return;

    container.innerHTML = "";
    if (data.items.length === 0) {
        container.innerHTML = `<div class="alert alert-info">No novels found.</div>`;
        return;
    }

    const cardsHtml = data.items.map((novel, index) => {
        const rank = (data.currentPage - 1) * data.pageSize + index + 1;
        let rankBadge = '';

        if (rank === 1) {
            rankBadge = '<span class="position-absolute top-0 start-0 badge bg-warning text-dark m-2" style="z-index: 10;">🥇 #1</span>';
        } else if (rank === 2) {
            rankBadge = '<span class="position-absolute top-0 start-0 badge bg-secondary text-white m-2" style="z-index: 10;">🥈 #2</span>';
        } else if (rank === 3) {
            rankBadge = '<span class="position-absolute top-0 start-0 badge bg-warning text-dark m-2" style="z-index: 10;">🥉 #3</span>';
        } else {
            rankBadge = `<span class="position-absolute top-0 start-0 badge bg-primary m-2" style="z-index: 10;">#${rank}</span>`;
        }

        const genreBadges = novel.genres.slice(0, 3)
            .map(g => `<span class="badge bg-secondary me-1 mb-1">${g}</span>`)
            .join('');

        const moreBadge = novel.genres.length > 3
            ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3} more</span>`
            : '';

        return `
            <div class="col">
                <div class="card h-100 bg-dark position-relative">
                    ${rankBadge}
                    <div class="position-relative">
                        <img src="${novel.coverImage}" class="card-img-top" alt="${novel.novelTitle}">
                        <span class="card-rating">⭐ ${novel.averageRating?.toFixed(1) ?? "N/A"}</span>
                    </div>
                    <div class="card-body text-white">
                        <h5 class="card-title text-truncate">${novel.novelTitle}</h5>
                        <p class="card-text mb-1"><i class="fas fa-user me-1"></i>${novel.authorName}</p>
                        <p class="card-text mb-1"><i class="fas fa-eye me-1"></i>${novel.views} views</p>
                        <p class="card-text mb-1"><i class="fas fa-book me-1"></i>${novel.chapterCount} chapters</p>
                        <div class="genre-badges mt-2">
                            ${genreBadges}
                            ${moreBadge}
                        </div>
                        <a href="/Novel/Index/${novel.novelId}" class="btn btn-primary btn-sm mt-2 w-100">View Details</a>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = cardsHtml;
}

// Helper function to render pagination
function renderPagination(data, loadFunction, sortBy = null) {
    const paginationContainer = document.getElementById('pagination');
    if (!paginationContainer) return;

    // Remove existing go-to-page form
    const existingGoToPage = document.querySelector('.go-to-page-form');
    if (existingGoToPage) {
        existingGoToPage.remove();
    }

    const totalPages = Math.ceil(data.totalItems / data.pageSize);

    // Update global pagination state
    currentPaginationState = {
        functionName: loadFunction,
        sortBy: sortBy,
        totalPages: totalPages
    };

    let paginationHTML = '';

    // Previous button
    paginationHTML += `
        <li class="page-item ${data.currentPage === 1 ? 'disabled' : ''}">
            <a class="page-link" href="javascript:void(0)" onclick="handlePageClick(${data.currentPage - 1})" aria-label="Previous">
                <span aria-hidden="true">&laquo;</span>
            </a>
        </li>`;

    // Page numbers
    const startPage = Math.max(1, data.currentPage - 2);
    const endPage = Math.min(totalPages, data.currentPage + 2);

    if (startPage > 1) {
        paginationHTML += `<li class="page-item"><a class="page-link" href="javascript:void(0)" onclick="handlePageClick(1)">1</a></li>`;
        if (startPage > 2) {
            paginationHTML += '<li class="page-item disabled"><a class="page-link" href="#">...</a></li>';
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `
            <li class="page-item ${i === data.currentPage ? 'active' : ''}">
                <a class="page-link" href="javascript:void(0)" onclick="handlePageClick(${i})">${i}</a>
            </li>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHTML += '<li class="page-item disabled"><a class="page-link" href="#">...</a></li>';
        }
        paginationHTML += `<li class="page-item"><a class="page-link" href="javascript:void(0)" onclick="handlePageClick(${totalPages})">${totalPages}</a></li>`;
    }

    // Next button
    paginationHTML += `
        <li class="page-item ${data.currentPage === totalPages ? 'disabled' : ''}">
            <a class="page-link" href="javascript:void(0)" onclick="handlePageClick(${data.currentPage + 1})" aria-label="Next">
                <span aria-hidden="true">&raquo;</span>
            </a>
        </li>`;

    paginationContainer.innerHTML = paginationHTML;

    // Add go to page form only if there are multiple pages
    if (totalPages > 1) {
        const goToPageHtml = `
            <div class="text-center mt-3 go-to-page-form">
                <div class="input-group mx-auto" style="max-width: 200px;">
                    <input type="number" min="1" max="${totalPages}" class="form-control" id="pageInput" placeholder="Page">
                    <button class="btn btn-outline-light" type="button" onclick="handleGoToPage()">Go</button>
                </div>
            </div>`;

        paginationContainer.insertAdjacentHTML('afterend', goToPageHtml);
    }
}

// Unified page click handler
function handlePageClick(page) {
    const { functionName, sortBy } = currentPaginationState;

    if (functionName === 'loadRecentlyUpdatedNovels') {
        loadRecentlyUpdatedNovels(page);
    } else if (functionName === 'loadRankingNovels') {
        loadRankingNovels(sortBy, page);
    }
}

// Unified go to page handler
function handleGoToPage() {
    const pageInput = document.getElementById('pageInput');
    if (!pageInput) return;

    let page = parseInt(pageInput.value);
    const { totalPages } = currentPaginationState;

    if (isNaN(page) || page < 1) {
        page = 1;
    } else if (page > totalPages) {
        page = totalPages;
    }

    handlePageClick(page);
    pageInput.value = ''; // Clear input after navigation
}

// Helper function to format time elapsed
function timeElapsed(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;

    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);
    const diffMonths = Math.floor(diffDays / 30);

    if (diffMonths > 0) {
        return diffMonths === 1 ? '1 month ago' : `${diffMonths} months ago`;
    } else if (diffDays > 0) {
        return diffDays === 1 ? 'Yesterday' : `${diffDays} days ago`;
    } else if (diffHours > 0) {
        return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
    } else if (diffMinutes > 0) {
        return diffMinutes === 1 ? '1 minute ago' : `${diffMinutes} minutes ago`;
    } else {
        return 'Just now';
    }
}

// Make functions globally available for onclick handlers
window.handlePageClick = handlePageClick;
window.handleGoToPage = handleGoToPage;