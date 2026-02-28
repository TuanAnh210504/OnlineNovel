$(document).ready(function () {
    let currentPage = 1;
    
    // Tải reviews từ API khi trang được load
    loadReviewsFromAPI();

    // Xử lý sự kiện click phân trang
    $(document).on('click', '.review-page-link', function (e) {
        e.preventDefault();
        currentPage = $(this).data('page');
        loadReviewsFromAPI();
        // Cuộn lên đầu phần reviews
        $('html, body').animate({
            scrollTop: $("#reviews-list").offset().top - 100
        }, 200);
    });

    // Hàm tải dữ liệu từ API
    function loadReviewsFromAPI() {
        showLoading();
        
        $.ajax({
            url: `/api/UserAPI/reviews?page=${currentPage}`,
            method: 'GET',
            success: function (data) {
                updateReviewsData(data);
            },
            error: function (error) {
                console.error('Error loading reviews:', error);
                $('#loading-spinner').hide();
                $('#reviews-list').html(
                    '<div class="alert alert-danger">' +
                    '<i class="fas fa-exclamation-circle me-2"></i>' +
                    'Failed to load reviews. Please try again later.' +
                    '</div>'
                ).show();
            }
        });
    }

    // Hiển thị loading spinner
    function showLoading() {
        $('#reviews-list').hide();
        $('#no-reviews').hide();
        $('#pagination-container').hide();
        $('#loading-spinner').show();
    }

    // Cập nhật dữ liệu reviews từ API
    function updateReviewsData(data) {
        // Ẩn loading spinner
        $('#loading-spinner').hide();
        
        // Kiểm tra nếu không có dữ liệu
        if (!data.items || data.items.length === 0) {
            $('#no-reviews').show();
            return;
        }
        
        // Xóa tất cả review cũ (trừ template)
        $('#reviews-list > div:not(.review-template)').remove();
        
        // Lấy template để nhân bản
        const template = $('.review-template');
        
        // Thêm từng review vào danh sách
        data.items.forEach(review => {
            // Tạo bản sao của template
            const reviewCard = template.clone();
            reviewCard.removeClass('review-template').show();
            
            // Cập nhật thông tin review
            reviewCard.find('.review-title-link')
                .text(review.novelTitle)
                .attr('href', `/Novel/Index/${review.novelId}`);
                
            reviewCard.find('.review-content').text(review.content);
            reviewCard.find('.review-date').text(new Date(review.createdAt).toLocaleString());
            reviewCard.find('.edit-review-btn').attr('href', `/Novel/Reviews/${review.novelId}`);
            
            // Cập nhật đánh giá sao
            updateRatingStars(reviewCard.find('.rating-stars'), review.rating);
            
            // Thêm vào danh sách
            $('#reviews-list').append(reviewCard);
        });
        
        // Hiển thị danh sách reviews
        $('#reviews-list').show();
        
        // Cập nhật phân trang
        updatePagination(data.currentPage, data.totalItems, data.pageSize);
    }
    
    // Cập nhật hiển thị đánh giá sao
    function updateRatingStars(container, rating) {
        container.empty();
        for (let i = 1; i <= 5; i++) {
            const starClass = i <= rating ? 'fas fa-star text-warning' : 'far fa-star text-secondary';
            container.append(`<i class="${starClass}"></i> `);
        }
    }

    // Cập nhật phân trang
    function updatePagination(currentPage, totalItems, pageSize) {
        const totalPages = Math.ceil(totalItems / pageSize);
        const paginationContainer = $('#pagination-container');
        
        // Nếu chỉ có 1 trang, không hiện phân trang
        if (totalPages <= 1) {
            paginationContainer.hide();
            return;
        }
        
        // Xóa phân trang cũ
        paginationContainer.find('ul').empty();
        
        // Thêm nút Previous
        const prevButton = currentPage > 1 
            ? `<li class="page-item"><a class="page-link review-page-link" href="#" data-page="${currentPage - 1}">Previous</a></li>`
            : `<li class="page-item disabled"><span class="page-link">Previous</span></li>`;
        paginationContainer.find('ul').append(prevButton);
        
        // Thêm các trang
        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + 4);
        
        if (endPage - startPage < 4) {
            startPage = Math.max(1, endPage - 4);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            if (i === parseInt(currentPage)) {
                paginationContainer.find('ul').append(`
                    <li class="page-item active">
                        <span class="page-link">${i}</span>
                    </li>
                `);
            } else {
                paginationContainer.find('ul').append(`
                    <li class="page-item">
                        <a class="page-link review-page-link" href="#" data-page="${i}">${i}</a>
                    </li>
                `);
            }
        }
        
        // Thêm nút Next
        const nextButton = currentPage < totalPages 
            ? `<li class="page-item"><a class="page-link review-page-link" href="#" data-page="${currentPage + 1}">Next</a></li>`
            : `<li class="page-item disabled"><span class="page-link">Next</span></li>`;
        paginationContainer.find('ul').append(nextButton);
        
        // Hiển thị phân trang
        paginationContainer.show();
    }
}); 