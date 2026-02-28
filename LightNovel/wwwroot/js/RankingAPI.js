
//document.addEventListener('DOMContentLoaded', () => {
//    const container = document.getElementById('ranking-novels-container');
//    const sortSelect = document.getElementById('sortBy-select');

//    function fetchAndRender(sortBy = 'views', page = 1) {
//        fetch(`/api/HomeAPI/ranking?sortBy=${sortBy}&page=${page}`)
//            .then(res => res.json())
//            .then(data => {
//                const novels = data.items;

//                if (!novels || novels.length === 0) {
//                    container.innerHTML = '<p class="text-white">No novels found.</p>';
//                    return;
//                }

//                container.innerHTML = novels.map(renderNovelCard).join('');
//            })
//            .catch(err => {
//                console.error('API error:', err);
//                container.innerHTML = '<p class="text-danger">Failed to load novels.</p>';
//            });
//    }

//    function renderNovelCard(novel) {
//        const genreBadges = novel.genres.slice(0, 3)
//            .map(g => `<span class="badge bg-secondary me-1 mb-1">${g}</span>`)
//            .join('');

//        const moreBadge = novel.genres.length > 3
//            ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3} more</span>`
//            : '';

//        return `
//            <div class="col">
//                <div class="card h-100 bg-dark">
//                    <span class="card-rating">⭐ ${novel.averageRating.toFixed(1)}</span>
//                    <img src="${novel.coverImage}" class="card-img-top" alt="${novel.novelTitle}">
//                    <div class="card-body text-white">
//                        <h5 class="card-title text-truncate">${novel.novelTitle}</h5>
//                        <p class="card-text mb-1"><i class="fas fa-user me-1"></i>${novel.authorName}</p>
//                        <p class="card-text mb-1"><i class="fas fa-eye me-1"></i>${novel.views} views</p>
//                        <p class="card-text mb-1"><i class="fas fa-book me-1"></i>${novel.chapterCount} chapters</p>
//                        <div class="genre-badges mt-2">
//                            ${genreBadges}
//                            ${moreBadge}
//                        </div>
//                        <a href="/Novel/Index/${novel.novelId}" class="btn btn-primary btn-sm mt-2 w-100">View Details</a>
//                    </div>
//                </div>
//            </div>
//        `;
//    }

//    // Gọi lần đầu
//    fetchAndRender();

//    // Gọi lại khi người dùng chọn filter khác
//    sortSelect.addEventListener('change', () => {
//        const selectedSort = sortSelect.value;
//        fetchAndRender(selectedSort);
//    });
//});


////////////////////////////////////////////////////

document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('ranking-novels-container');
    const sortButtons = document.querySelectorAll('#sort-button-group button');

    function fetchAndRender(sortBy = 'views', page = 1) {
        fetch(`/api/HomeAPI/ranking?sortBy=${sortBy}&page=${page}`)
            .then(res => res.json())
            .then(data => {
                const novels = data.items;

                if (!novels || novels.length === 0) {
                    container.innerHTML = '<p class="text-white">No novels found.</p>';
                    return;
                }

                container.innerHTML = novels.map(renderNovelCard).join('');
            })
            .catch(err => {
                console.error('API error:', err);
                container.innerHTML = '<p class="text-danger">Failed to load novels.</p>';
            });
    }

    function renderNovelCard(novel) {
        const genreBadges = novel.genres.slice(0, 3)
            .map(g => `<span class="badge bg-secondary me-1 mb-1">${g}</span>`)
            .join('');

        const moreBadge = novel.genres.length > 3
            ? `<span class="badge bg-info me-1 mb-1">+${novel.genres.length - 3} more</span>`
            : '';

        return `
            <div class="col">
                <div class="card h-100 bg-dark">
                    <span class="card-rating">⭐ ${novel.averageRating.toFixed(1)}</span>
                    <img src="${novel.coverImage}" class="card-img-top" alt="${novel.novelTitle}">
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
    }

    // Gọi lần đầu mặc định sortBy = 'views'
    fetchAndRender();

    // Gắn sự kiện click vào từng nút sort
    sortButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const sortBy = btn.dataset.sort;

            // Bỏ highlight ở nút cũ
            sortButtons.forEach(b => {
                b.classList.remove('btn-primary');
                b.classList.add('btn-outline-light');
            });

            // Highlight nút đang chọn
            btn.classList.remove('btn-outline-light');
            btn.classList.add('btn-primary');

            fetchAndRender(sortBy);
        });
    });
});
