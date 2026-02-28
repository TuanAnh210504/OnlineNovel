$(document).ready(function() {
    let currentPage = 1;
    const pageSize = 10;
    
    // Debug log
    console.log("Library page initialized");
    
    // Tải thư viện khi tài liệu đã sẵn sàng
    loadLibrary(currentPage);
    
    // Xử lý sự kiện click khi xóa bookmark
    $(document).on('click', '.remove-bookmark', function(e) {
        e.preventDefault();
        const bookmarkId = $(this).data('id');
        removeBookmark(bookmarkId);
    });
    
    // Tải dữ liệu thư viện từ API
    function loadLibrary(page) {
        showLoading();
        
        // Gọi API để lấy dữ liệu
        fetch(`/api/UserAPI/library?page=${page}&pageSize=${pageSize}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                hideLoading();
                
                // Xử lý dữ liệu từ API
                const items = data.items || data.Items || [];
                const totalItems = data.totalItems || data.TotalItems || 0;
                const currentPageNum = data.currentPage || data.CurrentPage || page;
                
                if (items.length === 0) {
                    // Hiển thị thông báo khi không có sách nào
                    $('#emptyLibraryMessage').show();
                    $('#libraryList').empty();
                    $('#paginationContainer').html('');
                    return;
                }
                
                // Ẩn thông báo trống
                $('#emptyLibraryMessage').hide();
                
                // Xóa các bookmark cũ
                $('#libraryList').empty();
                
                // Hiển thị các bookmark
                renderBookmarks(items);
                
                // Cập nhật phân trang
                updatePagination(currentPageNum, totalItems, pageSize);
            })
            .catch(error => {
                console.error("API error:", error);
                hideLoading();
                showError(`Error loading library: ${error.message}`);
            });
    }
    
    // Hiển thị loading spinner
    function showLoading() {
        // Lưu trữ nội dung hiện tại
        const currentContent = $('#libraryContent').html();
        
        // Hiển thị loading spinner
        $('#libraryContent').html(`
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2 text-light">Loading your library...</p>
            </div>
        `);
    }
    
    // Ẩn loading spinner
    function hideLoading() {
        // Khôi phục cấu trúc HTML ban đầu
        $('#libraryContent').html(`
            <div id="emptyLibraryMessage" style="display: none;">
                <div class="alert alert-dark text-dark border-secondary">
                    <i class="fas fa-info-circle me-2"></i> You haven't added any novels to your library yet.
                </div>
            </div>
            <div id="libraryList"></div>
        `);
    }
    
    // Hiển thị các bookmark dựa trên dữ liệu từ API
    function renderBookmarks(bookmarks) {
        const template = document.getElementById('bookmarkItemTemplate');
        
        if (!template) {
            showError('Template not found. Please refresh the page.');
            return;
        }
        
        const libraryList = document.getElementById('libraryList');
        if (!libraryList) {
            showError('Library list container not found. Please refresh the page.');
            return;
        }
        
        bookmarks.forEach(function(bookmark) {
            try {
                // Clone template
                const bookmarkItem = document.importNode(template.content, true);
                
                // Get data with fallbacks
                const id = bookmark.id || bookmark.Id || '';
                const novelId = bookmark.novelId || bookmark.NovelId || '';
                
                // Access novel data safely - support both camelCase and PascalCase
                const novel = bookmark.novel || bookmark.Novel || {};
                
                // Get properties with fallbacks
                const coverImage = novel.coverImage || novel.CoverImage || '/images/default-cover.jpg';
                const title = novel.title || novel.Title || 'Untitled';
                const authorName = novel.authorName || novel.AuthorName || 'Unknown Author';
                const addedDate = bookmark.addedDate || bookmark.AddedDate || new Date();
                
                // Update DOM elements
                const card = bookmarkItem.querySelector('.bookmark-card');
                if (card) card.id = 'bookmark-card-' + id;
                
                const img = bookmarkItem.querySelector('.bookmark-cover');
                if (img) {
                    img.src = coverImage;
                    img.alt = title;
                }
                
                const titleEl = bookmarkItem.querySelector('.bookmark-title');
                if (titleEl) titleEl.textContent = title;
                
                const dateEl = bookmarkItem.querySelector('.bookmark-date');
                if (dateEl) dateEl.textContent = 'Added: ' + formatDate(addedDate);
                
                const authorEl = bookmarkItem.querySelector('.bookmark-author');
                if (authorEl) authorEl.textContent = 'by ' + authorName;
                
                const linkEl = bookmarkItem.querySelector('.bookmark-link');
                if (linkEl) linkEl.href = `/Novel/Index/${novelId}`;
                
                const removeBtn = bookmarkItem.querySelector('.remove-bookmark');
                if (removeBtn) removeBtn.dataset.id = id;
                
                // Add to DOM
                libraryList.appendChild(bookmarkItem);
                
            } catch (error) {
                console.error('Error rendering bookmark:', error);
            }
        });
    }
    
    // Cập nhật phân trang
    function updatePagination(currentPage, totalItems, pageSize) {
        const paginationContainer = document.getElementById('paginationContainer');
        if (!paginationContainer) return;
        
        const totalPages = Math.ceil(totalItems / pageSize);
        
        // Nếu chỉ có 1 trang, ẩn phân trang
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        // Create pagination HTML
        let html = '<nav><ul class="pagination justify-content-center">';
        
        // Previous button
        const prevDisabled = currentPage === 1;
        html += `
            <li class="page-item ${prevDisabled ? 'disabled' : ''}">
                <a class="page-link" href="#" ${prevDisabled ? '' : `data-page="${currentPage - 1}"`}>
                    <i class="fas fa-chevron-left"></i>
                </a>
            </li>
        `;
        
        // Page numbers
        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + 4);
        
        if (endPage - startPage < 4) {
            startPage = Math.max(1, endPage - 4);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            if (i === currentPage) {
                html += `
                    <li class="page-item active">
                        <span class="page-link">${i}</span>
                    </li>
                `;
            } else {
                html += `
                    <li class="page-item">
                        <a class="page-link" href="#" data-page="${i}">${i}</a>
                    </li>
                `;
            }
        }
        
        // Next button
        const nextDisabled = currentPage === totalPages;
        html += `
            <li class="page-item ${nextDisabled ? 'disabled' : ''}">
                <a class="page-link" href="#" ${nextDisabled ? '' : `data-page="${currentPage + 1}"`}>
                    <i class="fas fa-chevron-right"></i>
                </a>
            </li>
        `;
        
        html += '</ul></nav>';
        paginationContainer.innerHTML = html;
        
        // Add click handlers for pagination
        paginationContainer.querySelectorAll('.page-link').forEach(link => {
            if (!link.parentElement.classList.contains('disabled') && link.dataset.page) {
                link.addEventListener('click', function(e) {
                    e.preventDefault();
                    const pageNum = parseInt(this.dataset.page);
                    if (!isNaN(pageNum)) {
                        loadLibrary(pageNum);
                    }
                });
            }
        });
    }
    
    // Định dạng ngày tháng
    function formatDate(dateString) {
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) {
                return "Unknown date";
            }
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (error) {
            return 'Unknown date';
        }
    }
    
    // Hiển thị lỗi
    function showError(message) {
        $('#libraryContent').html(`
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-circle me-2"></i> ${message}
                <div class="mt-3">
                    <button class="btn btn-outline-light" onclick="window.location.reload()">
                        <i class="fas fa-sync-alt me-1"></i> Reload Page
                    </button>
                </div>
            </div>
        `);
    }
    
    // Xóa bookmark
    function removeBookmark(id) {
        if (!id || !confirm('Are you sure you want to remove this novel from your library?')) {
            return;
        }
        
        const token = $('input[name="__RequestVerificationToken"]').val();
        
        // Hiển thị trạng thái đang xóa
        const card = $(`#bookmark-card-${id}`);
        const removeBtn = card.find('.remove-bookmark');
        const originalText = removeBtn.html();
        removeBtn.html('<span class="spinner-border spinner-border-sm" role="status"></span> Removing...');
        removeBtn.prop('disabled', true);
        
        fetch(`/api/UserAPI/library/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'RequestVerificationToken': token || ''
            }
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data && data.success) {
                // Xóa bookmark card khỏi DOM với animation
                card.fadeOut(300, function() {
                    $(this).remove();
                    
                    // Kiểm tra nếu không còn bookmark nào
                    if ($('#libraryList .bookmark-card').length === 0) {
                        // Reload để hiển thị thông báo trống
                        loadLibrary(currentPage);
                    }
                });
            } else {
                // Khôi phục nút xóa và hiển thị lỗi
                removeBtn.html(originalText);
                removeBtn.prop('disabled', false);
                alert('Failed to remove bookmark. Please try again.');
            }
        })
        .catch(error => {
            // Khôi phục nút xóa và hiển thị lỗi
            removeBtn.html(originalText);
            removeBtn.prop('disabled', false);
            alert('Error: ' + error.message);
        });
    }
}); 