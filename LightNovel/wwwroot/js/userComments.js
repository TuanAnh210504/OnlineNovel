$(document).ready(function () {
    let novelPage = 1;
    let chapterPage = 1;

    // Khởi tạo dữ liệu từ API
    loadCommentsFromAPI();

    // Xử lý tab active ban đầu
    const activeTab = getUrlParameter('activeTab');
    if (activeTab === 'chapter') {
        $('#chapter-comments-tab').tab('show');
    }

    // Cập nhật URL khi chuyển tab
    $('#commentsTabs .nav-link').on('shown.bs.tab', function (e) {
        const activeTabId = $(e.target).attr('id');
        const novelPage = getUrlParameter('novelPage') || 1;
        const chapterPage = getUrlParameter('chapterPage') || 1;
        
        if (activeTabId === 'chapter-comments-tab') {
            const newUrl = updateQueryStringParameter(window.location.href, 'activeTab', 'chapter');
            history.replaceState(null, '', newUrl);
        } else {
            const newUrl = updateQueryStringParameter(window.location.href, 'activeTab', 'novel');
            history.replaceState(null, '', newUrl);
        }
    });

    // Xử lý phân trang cho bình luận tiểu thuyết
    $(document).on('click', '.novel-page-link', function (e) {
        e.preventDefault();
        novelPage = $(this).data('page');
        loadCommentsFromAPI();
    });

    // Xử lý phân trang cho bình luận chương
    $(document).on('click', '.chapter-page-link', function (e) {
        e.preventDefault();
        chapterPage = $(this).data('page');
        loadCommentsFromAPI();
    });

    // Lấy dữ liệu bình luận từ API
    function loadCommentsFromAPI() {
        $.ajax({
            url: `/api/UserAPI/comments?novelPage=${novelPage}&chapterPage=${chapterPage}`,
            method: 'GET',
            success: function (data) {
                // Cập nhật số lượng bình luận trên tab
                updateTabCounts(data.novelComments.totalItems, data.chapterComments.totalItems);
                
                // Hiển thị dữ liệu bình luận tiểu thuyết
                renderNovelComments(data.novelComments);
                
                // Hiển thị dữ liệu bình luận chương
                renderChapterComments(data.chapterComments);
            },
            error: function (error) {
                console.error('Lỗi khi tải bình luận:', error);
                $('#novel-comments').html('<div class="alert alert-danger">Không thể tải bình luận. Vui lòng thử lại sau.</div>');
                $('#chapter-comments').html('<div class="alert alert-danger">Không thể tải bình luận. Vui lòng thử lại sau.</div>');
            }
        });
    }

    // Cập nhật số liệu trên tab
    function updateTabCounts(novelCount, chapterCount) {
        $('#novel-comments-tab').html(`Novel Comments (${novelCount})`);
        $('#chapter-comments-tab').html(`Chapter Comments (${chapterCount})`);
    }

    // Hiển thị bình luận tiểu thuyết
    function renderNovelComments(data) {
        const container = $('#novel-comments');
        container.empty();
        
        if (!data.items || data.items.length === 0) {
            container.html('<div class="alert alert-dark text-dark border-secondary"><i class="fas fa-info-circle me-2"></i> You haven\'t commented on any novels yet.</div>');
            return;
        }
        
        let html = '';
        
        data.items.forEach(comment => {
            const date = new Date(comment.createdAt).toLocaleString();
            html += `
                <div class="card bg-dark text-white mb-3 comment-card">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <h5 class="card-title">
                                <a href="/Novel/Detail/${comment.novelId}" class="text-info">
                                    ${comment.novelTitle}
                                </a>
                            </h5>
                            <small class="text-secondary">${date}</small>
                        </div>
                        <div class="mt-3 p-3 bg-dark border border-secondary rounded">
                            <p class="mb-0">${comment.content}</p>
                        </div>
                    </div>
                </div>
            `;
        });
        
        // Thêm phân trang
        html += renderPagination(data.currentPage, data.totalItems, data.pageSize, 'novel');
        
        container.html(html);
    }

    // Hiển thị bình luận chương
    function renderChapterComments(data) {
        const container = $('#chapter-comments');
        container.empty();
        
        if (!data.items || data.items.length === 0) {
            container.html('<div class="alert alert-dark text-dark border-secondary"><i class="fas fa-info-circle me-2"></i> You haven\'t commented on any chapters yet.</div>');
            return;
        }
        
        let html = '';
        
        data.items.forEach(comment => {
            const date = new Date(comment.createdAt).toLocaleString();
            html += `
                <div class="card bg-dark text-white mb-3 comment-card">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <h5 class="card-title">
                                <a href="/Novel/Index/${comment.novelId}" class="text-info">
                                    ${comment.novelTitle}
                                </a> - 
                                <a href="/Chapter/Index/${comment.chapterId}" class="text-info">
                                    Ch. ${comment.chapterTitle}
                                </a>
                            </h5>
                            <small class="text-secondary">${date}</small>
                        </div>
                        <div class="mt-3 p-3 bg-dark border border-secondary rounded">
                            <p class="mb-0">${comment.content}</p>
                        </div>
                    </div>
                </div>
            `;
        });
        
        // Thêm phân trang
        html += renderPagination(data.currentPage, data.totalItems, data.pageSize, 'chapter');
        
        container.html(html);
    }

    // Tạo phân trang
    function renderPagination(currentPage, totalItems, pageSize, type) {
        const totalPages = Math.ceil(totalItems / pageSize);
        if (totalPages <= 1) return '';
        
        let html = `<div class="pagination-container"><ul class="pagination justify-content-center">`;
        
        // Nút Previous
        if (currentPage > 1) {
            html += `<li class="page-item"><a class="page-link ${type}-page-link" href="#" data-page="${currentPage - 1}">Previous</a></li>`;
        } else {
            html += `<li class="page-item disabled"><span class="page-link">Previous</span></li>`;
        }
        
        // Các trang
        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + 4);
        
        if (endPage - startPage < 4) {
            startPage = Math.max(1, endPage - 4);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            if (i === currentPage) {
                html += `<li class="page-item active"><span class="page-link">${i}</span></li>`;
            } else {
                html += `<li class="page-item"><a class="page-link ${type}-page-link" href="#" data-page="${i}">${i}</a></li>`;
            }
        }
        
        // Nút Next
        if (currentPage < totalPages) {
            html += `<li class="page-item"><a class="page-link ${type}-page-link" href="#" data-page="${currentPage + 1}">Next</a></li>`;
        } else {
            html += `<li class="page-item disabled"><span class="page-link">Next</span></li>`;
        }
        
        html += `</ul></div>`;
        return html;
    }

    // Helper function lấy tham số từ URL
    function getUrlParameter(name) {
        name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
        var regex = new RegExp('[\\?&]' + name + '=([^&#]*)');
        var results = regex.exec(location.search);
        return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
    }
    
    // Helper function cập nhật tham số URL
    function updateQueryStringParameter(uri, key, value) {
        const re = new RegExp("([?&])" + key + "=.*?(&|$)", "i");
        const separator = uri.indexOf('?') !== -1 ? "&" : "?";
        if (uri.match(re)) {
            return uri.replace(re, '$1' + key + "=" + value + '$2');
        } else {
            return uri + separator + key + "=" + value;
        }
    }
}); 